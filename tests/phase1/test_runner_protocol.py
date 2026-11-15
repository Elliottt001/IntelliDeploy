from pathlib import Path
from io import BytesIO
import zipfile
import httpx
import pytest


def bundle(name="app.py", content='print("safe")'):
    output = BytesIO()
    with zipfile.ZipFile(output, "w") as archive:
        archive.writestr(name, content)
    return output.getvalue()


@pytest.mark.asyncio
async def test_runner_auth_fencing_workspace_and_durable_effect_replay(tmp_path):
    from app.runner.service import RunnerService, create_app

    class Commands:
        def run(self, workspace, argv, timeout, operation_id):
            file = Path(workspace) / "effects.txt"
            file.write_text((file.read_text() if file.exists() else "") + "executed\n")
            return {"ok": True, "content": "done", "duration_ms": 1}

    service = RunnerService(tmp_path, command_executor=Commands())
    app = create_app(service, "test-rpc-token")
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="https://runner.test"
    ) as client:
        job = "12345678-1234-1234-1234-123456789abc"
        path = f"/v1/jobs/{job}"
        assert (
            await client.post(path + "/workspace", content=bundle())
        ).status_code == 401
        headers = {"Authorization": "Bearer test-rpc-token", "X-Lease-Generation": "1"}
        assert (
            await client.post(path + "/workspace", content=bundle(), headers=headers)
        ).status_code == 200
        call = {
            "id": "command-1",
            "name": "run_command",
            "arguments": {"argv": ["test-command"]},
        }
        one = await client.post(path + "/tools", json={"call": call}, headers=headers)
        two = await client.post(path + "/tools", json={"call": call}, headers=headers)
        assert one.status_code == two.status_code == 200 and one.json() == two.json()
        assert (tmp_path / job / "source/effects.txt").read_text() == "executed\n"
        restarted = create_app(
            RunnerService(tmp_path, command_executor=Commands()), "test-rpc-token"
        )
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=restarted), base_url="https://runner.test"
        ) as second:
            assert (
                await second.post(path + "/tools", json={"call": call}, headers=headers)
            ).json() == one.json()
            new = {**headers, "X-Lease-Generation": "2"}
            assert (
                await second.get(path + "/tools/command-1", headers=new)
            ).status_code == 200
            old = await second.post(
                path + "/tools",
                json={
                    "call": {
                        "id": "old",
                        "name": "write_file",
                        "arguments": {"path": "app.py", "content": "unsafe"},
                    }
                },
                headers=headers,
            )
            assert old.status_code == 409
            assert (tmp_path / job / "source/app.py").read_text() == 'print("safe")'


@pytest.mark.asyncio
async def test_runner_rejects_archive_escape_and_changed_replay(tmp_path):
    from app.runner.service import RunnerService, create_app

    app = create_app(RunnerService(tmp_path), "test-rpc-token")
    headers = {"Authorization": "Bearer test-rpc-token", "X-Lease-Generation": "1"}
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="https://runner.test"
    ) as client:
        path = "/v1/jobs/12345678-1234-1234-1234-123456789abc"
        assert (
            await client.post(
                path + "/workspace",
                content=bundle("../escape", "unsafe"),
                headers=headers,
            )
        ).status_code == 422
        assert not (tmp_path / "escape").exists()
        await client.post(path + "/workspace", content=bundle(), headers=headers)
        call = {
            "id": "write",
            "name": "write_file",
            "arguments": {"path": "app.py", "content": "one"},
        }
        assert (
            await client.post(path + "/tools", json={"call": call}, headers=headers)
        ).status_code == 200
        call["arguments"]["content"] = "two"
        assert (
            await client.post(path + "/tools", json={"call": call}, headers=headers)
        ).status_code == 409


def test_runner_configuration_requires_https_and_mutual_tls(monkeypatch):
    from app.runner.client import RunnerClient, RunnerUnavailable
    from app.config import settings

    monkeypatch.setattr(settings, "RUNNER_URL", "http://runner.test")
    with pytest.raises(RunnerUnavailable):
        RunnerClient.from_settings()


@pytest.mark.asyncio
async def test_runner_client_preserves_repairable_build_failure_code():
    from app.core.types import AppManifest, ServiceSpec
    from app.runner.client import RunnerBuildFailed, RunnerClient

    transport = httpx.MockTransport(
        lambda request: httpx.Response(
            422,
            json={
                "detail": {
                    "code": "BUILD_FAILED",
                    "message": "candidate build failed",
                }
            },
        )
    )
    client = httpx.AsyncClient(
        transport=transport,
        base_url="https://runner.test",
    )
    runner = RunnerClient(client)
    manifest = AppManifest(
        web_service="web",
        services=[ServiceSpec(name="web", image="build-locally", port=3000)],
    )

    with pytest.raises(RunnerBuildFailed, match="candidate build failed"):
        await runner.build("job", "attempt", manifest, 1)

    await client.aclose()


@pytest.mark.asyncio
async def test_runner_client_retries_readonly_snapshot_once(tmp_path):
    from app.runner.client import RunnerClient

    archive=BytesIO()
    with zipfile.ZipFile(archive,'w') as output:
        output.writestr('app.py','print("ready")')
    calls=0
    def handler(request):
        nonlocal calls
        calls+=1
        if calls==1:
            raise httpx.ConnectError('connection reset',request=request)
        return httpx.Response(200,content=archive.getvalue())
    client=httpx.AsyncClient(transport=httpx.MockTransport(handler),base_url='https://runner.test')
    root=tmp_path/'snapshot';root.mkdir()
    runner=RunnerClient(client)
    files=await runner.snapshot('job',root,1)
    assert calls==2
    assert files==['app.py']
    assert (root/'app.py').read_text()=='print("ready")'
    await client.aclose()


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ('build_output','expected_message'),
    [
        ('private build output','candidate build failed'),
        ("npm ERR! /usr/bin/git ls-remote -h -t https://github.com/paulrosen/MIDI.js.git\nnpm ERR! fatal: Authentication failed",
         'candidate build failed: public source dependency unavailable: https://github.com/paulrosen/MIDI.js.git'),
        ("private prefix\nModule not found: Can't resolve '@/components/note-editor'\nprivate suffix",
         "candidate build failed: Module not found: Can't resolve '@/components/note-editor'"),
    ],
)
async def test_runner_service_returns_sanitized_build_failure_code(
    tmp_path, monkeypatch, build_output, expected_message
):
    from app.runner.service import RunnerService, create_app

    class FailingBuilder:
        async def build(self, argv):
            del argv
            raise RuntimeError(build_output)

        async def resolve(self, image):
            del image
            raise AssertionError("resolve is not used for a local build")

    archive = BytesIO()
    with zipfile.ZipFile(archive, "w") as output:
        output.writestr("Dockerfile", "FROM scratch\n")
        output.writestr("app.py", 'print("safe")')
    monkeypatch.setenv("BUILD_REGISTRY", "registry.test/apps")
    app = create_app(
        RunnerService(tmp_path, builder=FailingBuilder()),
        "test-rpc-token",
    )
    headers = {
        "Authorization": "Bearer test-rpc-token",
        "X-Lease-Generation": "1",
    }
    job = "12345678-1234-1234-1234-123456789abc"
    path = f"/v1/jobs/{job}"
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="https://runner.test",
    ) as client:
        assert (
            await client.post(
                path + "/workspace",
                content=archive.getvalue(),
                headers=headers,
            )
        ).status_code == 200
        response = await client.post(
            path + "/build/attempt",
            headers=headers,
            json={
                "web_service": "web",
                "services": [
                    {"name": "web", "image": "build-locally", "port": 3000}
                ],
                "builds": [
                    {"service": "web", "context": ".", "dockerfile": "Dockerfile"}
                ],
            },
        )

    assert response.status_code == 422
    assert response.json()["detail"] == {
        "code": "BUILD_FAILED",
        "message": expected_message,
    }
    assert "private prefix" not in response.text
    assert "private suffix" not in response.text


@pytest.mark.asyncio
async def test_composition_policy_blocks_writes_and_survives_runner_restart(tmp_path):
    from app.agent.packaging import tree_digest
    from app.runner.service import RunnerService, create_app
    from app.runner.client import RunnerClient
    from app.core.types import ToolCall
    source = tmp_path / "input"
    (source / "components/records").mkdir(parents=True)
    (source / "components/search").mkdir()
    for role in ("records", "search"):
        (source / f"components/{role}/source.txt").write_text(role)
    policy = {"mode": "COMPOSITION", "writable_root": "app", "components": [
        {"role": role, "relative_path": f"components/{role}",
         "tree_digest": tree_digest(source / f"components/{role}")} for role in ("records", "search")]}
    job = "12345678-1234-1234-1234-123456789abc"
    app = create_app(RunnerService(tmp_path / "runner"), "test-rpc-token")
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="https://runner.test",
                                headers={"Authorization": "Bearer test-rpc-token"}) as http:
        client = RunnerClient(http)
        await client.upload(job, source, 1, policy=policy)
        for path, expected in (("components/search/source.txt", 422), ("app/output.txt", 200)):
            response = await http.post(f"/v1/jobs/{job}/tools", headers={"X-Lease-Generation": "1"},
                json={"call": ToolCall(id="write-" + str(expected), name="write_file",
                                       arguments={"path": path, "content": "new"}).model_dump(mode="json")})
            assert response.status_code == expected
    restarted = create_app(RunnerService(tmp_path / "runner"), "test-rpc-token")
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=restarted), base_url="https://runner.test") as http:
        response = await http.post(f"/v1/jobs/{job}/tools",
            headers={"X-Lease-Generation": "1", "Authorization": "Bearer test-rpc-token"},
            json={"call": {"id": "patch", "name": "apply_patch", "arguments": {
                "path": "components/search/source.txt", "old_text": "search", "new_text": "bad"}}})
        assert response.status_code == 422


@pytest.mark.asyncio
@pytest.mark.parametrize('arguments', [
    {'argv':['npm','ci'],'timeout':300000}, {'argv':[]}, {'argv':['npm'],'timeout':0},
])
async def test_runner_validates_command_before_start_record(tmp_path, arguments):
    from app.runner.service import RunnerService, create_app
    class ForbiddenCommands:
        def run(self,*args):
            raise AssertionError('invalid command was executed')
    service = RunnerService(tmp_path, command_executor=ForbiddenCommands())
    job = '12345678-1234-1234-1234-123456789abc'
    headers = {'Authorization':'Bearer test-rpc-token','X-Lease-Generation':'1'}
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=create_app(service,'test-rpc-token'), raise_app_exceptions=False),base_url='https://runner.test') as client:
        path = '/v1/jobs/'+job
        await client.post(path+'/workspace',content=bundle(),headers=headers)
        response = await client.post(path+'/tools',json={'call':{'id':'invalid','name':'run_command','arguments':arguments}},headers=headers)
    assert response.status_code == 422
    assert response.json()['detail']['code'] == 'TOOL_ARGUMENTS_INVALID'
    assert not list((tmp_path/job/'operations').glob('*.json'))


@pytest.mark.asyncio
async def test_runner_missing_executor_has_no_started_effect(tmp_path):
    from app.runner.service import RunnerService, create_app
    job = '12345678-1234-1234-1234-123456789abc'
    headers = {'Authorization':'Bearer test-rpc-token','X-Lease-Generation':'1'}
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=create_app(RunnerService(tmp_path),'test-rpc-token')),base_url='https://runner.test') as client:
        path = '/v1/jobs/'+job
        await client.post(path+'/workspace',content=bundle(),headers=headers)
        response = await client.post(path+'/tools',json={'call':{'id':'no-executor','name':'run_command','arguments':{'argv':['true']}}},headers=headers)
    assert response.status_code == 503
    assert not list((tmp_path/job/'operations').glob('*.json'))


@pytest.mark.asyncio
async def test_runner_rejects_escape_path_before_started_effect(tmp_path):
    from app.runner.service import RunnerService, create_app
    job = '12345678-1234-1234-1234-123456789abc'
    headers = {'Authorization':'Bearer test-rpc-token','X-Lease-Generation':'1'}
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=create_app(RunnerService(tmp_path),'test-rpc-token'), raise_app_exceptions=False),base_url='https://runner.test') as client:
        path = '/v1/jobs/'+job
        await client.post(path+'/workspace',content=bundle(),headers=headers)
        response = await client.post(path+'/tools',json={'call':{'id':'escape','name':'write_file','arguments':{'path':'../escape','content':'unsafe'}}},headers=headers)
    assert response.status_code == 422
    assert not list((tmp_path/job/'operations').glob('*.json'))
    assert not (tmp_path/job/'escape').exists()


@pytest.mark.asyncio
async def test_runner_client_distinguishes_rejected_arguments_from_unavailable_node():
    from app.runner.client import RunnerClient, RunnerToolRejected
    from app.core.types import ToolCall
    async with httpx.AsyncClient(transport=httpx.MockTransport(lambda r:httpx.Response(422,json={'detail':{'code':'TOOL_ARGUMENTS_INVALID','message':'relative path required'}})),base_url='https://runner.test') as client:
        with pytest.raises(RunnerToolRejected,match='relative path required'):
            await RunnerClient(client).tool('job',ToolCall(id='call',name='list_files',arguments={'path':'/workspace'}),1)


@pytest.mark.asyncio
@pytest.mark.parametrize('name,args',[
    ('read_file',{'path':'missing.config.js'}),
    ('apply_patch',{'path':'missing.config.js','old_text':'old','new_text':'new'}),
    ('read_file',{'path':'assets'}),
])
async def test_runner_missing_file_feedback_is_completed_and_replayable(tmp_path,name,args):
    from app.runner.service import RunnerService,create_app
    service=RunnerService(tmp_path)
    headers={'Authorization':'Bearer test-rpc-token','X-Lease-Generation':'1'}
    path='/v1/jobs/12345678-1234-1234-1234-123456789abc'
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=create_app(service,'test-rpc-token'),raise_app_exceptions=False),base_url='https://runner.test') as c:
        assert (await c.post(path+'/workspace',content=bundle('assets/readme.txt','text'),headers=headers)).status_code==200
        call={'id':'missing','name':name,'arguments':args}
        result=await c.post(path+'/tools',json={'call':call},headers=headers)
        assert result.status_code==200
        assert result.json()['result']['ok'] is False
        assert (await c.get(path+'/tools/missing',headers=headers)).json()['state']=='COMPLETED'
        assert (await c.post(path+'/tools',json={'call':call},headers=headers)).json()==result.json()


@pytest.mark.asyncio
async def test_build_response_loss_reads_completed_result_without_rebuilding(tmp_path,monkeypatch):
    from app.runner.service import RunnerService,create_app
    from app.runner.client import RunnerClient
    from app.core.types import AppManifest,ServiceSpec
    monkeypatch.setenv('BUILD_REGISTRY','registry.test')
    service=RunnerService(tmp_path,builder=object())
    app=create_app(service,'test-rpc-token')
    headers={'Authorization':'Bearer test-rpc-token','X-Lease-Generation':'1'}
    path='/v1/jobs/12345678-1234-1234-1234-123456789abc'
    manifest=AppManifest(web_service='web',services=[ServiceSpec(name='web',image='upstream/web@sha256:'+'a'*64,port=8080)])
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url='https://runner.test',headers=headers) as direct:
        await direct.post(path+'/workspace',content=bundle(),headers=headers)
        posts=[]
        async def transport(request):
            result=await direct.request(request.method,request.url.path,content=request.content,headers=request.headers)
            if request.method=='POST':
                posts.append(request.url.path)
                raise httpx.ReadTimeout('response lost after completed build',request=request)
            return httpx.Response(result.status_code,json=result.json())
        async with httpx.AsyncClient(transport=httpx.MockTransport(transport),base_url='https://runner.test',headers=headers) as http:
            result=await RunnerClient(http).build('12345678-1234-1234-1234-123456789abc','build-response-loss',manifest,1)
        assert result['manifest']==manifest.model_dump(mode='json')
        assert result['duration_ms']>=1
        assert posts==[path+'/build/build-response-loss']
        assert (await direct.get(path+'/build/build-response-loss',headers=headers)).json()['state']=='COMPLETED'


@pytest.mark.asyncio
async def test_inflight_build_status_is_fenced_without_waiting_for_or_replaying_build(tmp_path,monkeypatch):
    import asyncio
    from app.runner.service import RunnerService,create_app
    from app.core.types import AppManifest,ServiceSpec
    started,finish=asyncio.Event(),asyncio.Event()
    class Builder:
        async def resolve(self,image):
            started.set();await finish.wait();return 'sha256:'+'a'*64
    monkeypatch.setenv('BUILD_REGISTRY','registry.test')
    app=create_app(RunnerService(tmp_path,builder=Builder()),'test-rpc-token')
    headers={'Authorization':'Bearer test-rpc-token','X-Lease-Generation':'1'}
    path='/v1/jobs/12345678-1234-1234-1234-123456789abc'
    manifest=AppManifest(web_service='web',services=[ServiceSpec(name='web',image='upstream/web:1',port=8080)])
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url='https://runner.test',headers=headers) as c:
        await c.post(path+'/workspace',content=bundle())
        task=asyncio.create_task(c.post(path+'/build/inflight',json=manifest.model_dump(mode='json')))
        await started.wait()
        try:
            status=await asyncio.wait_for(c.get(path+'/build/inflight'),timeout=1)
            assert status.json()['state']=='STARTED'
            assert (await c.get(path+'/build/inflight',headers={'X-Lease-Generation':'0'})).status_code==422
        finally:
            finish.set();await task
        changed=manifest.model_copy(deep=True);changed.services[0].port=9090
        assert (await c.post(path+'/build/inflight',json=changed.model_dump(mode='json'))).status_code==409
        assert (await c.get(path+'/build/inflight')).json()['state']=='COMPLETED'
