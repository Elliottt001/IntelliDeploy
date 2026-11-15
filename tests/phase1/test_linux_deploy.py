from __future__ import annotations

import json

import pytest

from app.core.types import (
    AppManifest,
    CheckResult,
    Requirement,
    ServiceSpec,
    ValidationReport,
)
from app.runtime.linux import (
    DeploymentFailed,
    TargetUnavailable,
    deploy_linux,
    preflight_linux_target,
    render_compose,
)


def manifest_fixture() -> AppManifest:
    return AppManifest(
        web_service="web",
        services=[
            ServiceSpec(
                name="web",
                image="registry.test/web@sha256:" + "a" * 64,
                port=3000,
                volumes={"data": "/data"},
                env_refs={"DATABASE_PASSWORD": "database-password"},
                depends_on=["db"],
                health_path="/health",
                memory_mb=512,
                cpu_millis=500,
            ),
            ServiceSpec(
                name="db",
                image="registry.test/postgres@sha256:" + "b" * 64,
                port=5432,
                volumes={"postgres": "/var/lib/postgresql/data"},
                memory_mb=1024,
                cpu_millis=1000,
            ),
        ],
    )


def target() -> dict:
    return {
        "id": "linux-test",
        "kind": "LINUX",
        "enabled": True,
        "health": "HEALTHY",
        "architecture": "amd64",
        "domain_suffix": "apps.test.invalid",
        "secret_ref": "ssh-key-1",
        "capacity": {
            "ssh_host": "192.0.2.10",
            "ssh_user": "deploy",
            "deployment_root": "/srv/intellideploy",
            "registry": "registry.test",
            "memory_mb": 8192,
            "cpu_millis": 8000,
            "storage_mb": 100000,
        },
    }


class Targets:
    def __init__(self, value=None):
        self.value = value

    def get(self, target_id):
        assert target_id == "linux-test"
        return self.value


class Secrets:
    def resolve(self, reference):
        assert reference == "ssh-key-1"
        return "/controlled/keys/linux-test"


class SSH:
    def __init__(self, *, fail_action: str | None = None):
        self.fail_action = fail_action
        self.calls: list[tuple[list[str], dict]] = []

    async def run(self, argv, stdin, timeout):
        payload = json.loads(stdin)
        self.calls.append((argv, payload))
        if payload["action"] == self.fail_action:
            raise RuntimeError(f"{self.fail_action} failed")
        if payload["action"] == "prepare":
            return {
                "candidate_url": "https://candidate-instance.apps.test.invalid",
                "previous_version": "old-version",
            }
        if payload["action"] == "activate":
            return {"url": "https://instance.apps.test.invalid"}
        return {"ok": True}


def passing_report() -> ValidationReport:
    return ValidationReport(
        checks=[CheckResult(id="save", status="PASS", evidence="evidence/save")],
        required_ids=["save"],
        requirement_revision=1,
        attempt_id="attempt-1",
        manifest_hash="manifest-1",
    )


def requirement() -> Requirement:
    return Requirement(prompt="保存笔记", acceptance=[])


def test_compose_namespaces_data_by_instance_and_keeps_databases_private():
    one = render_compose(
        manifest_fixture(),
        "instance-a",
        {"database-password": "/controlled/secrets/database-password"},
    )
    two = render_compose(
        manifest_fixture(),
        "instance-b",
        {"database-password": "/controlled/secrets/database-password"},
    )

    assert one["volumes"] != two["volumes"]
    assert one["services"]["web"]["restart"] == "unless-stopped"
    assert one["services"]["web"]["ports"] == ["127.0.0.1::3000"]
    assert "ports" not in one["services"]["db"]
    assert one["services"]["web"]["environment"] == {
        "DATABASE_PASSWORD_FILE": "/run/secrets/database-password"
    }
    assert "/controlled/secrets/database-password" not in json.dumps(
        one["services"]["web"]
    )
    assert one["volumes"]["instance-a-data"]["name"] == "instance-a-data"
    assert two["volumes"]["instance-b-data"]["name"] == "instance-b-data"


@pytest.mark.asyncio
async def test_linux_deploy_uses_argv_and_json_stdin_without_interpolating_values():
    ssh = SSH()
    reports = []

    async def validate(url, requirement, checks, **kwargs):
        reports.append(url)
        return passing_report()

    result = await deploy_linux(
        "linux-test",
        "instance-1",
        "version-1",
        manifest_fixture(),
        "operation-1",
        requirement(),
        target_provider=Targets(target()),
        secret_resolver=Secrets(),
        ssh_executor=ssh,
        validator=validate,
        browser_checks=[],
        secret_files={"database-password": "/controlled/secrets/database-password"},
    )

    assert result.url == "https://instance.apps.test.invalid"
    assert reports == [
        "https://candidate-instance.apps.test.invalid",
        "https://instance.apps.test.invalid",
    ]
    assert [payload["action"] for _, payload in ssh.calls] == [
        "preflight",
        "prepare",
        "activate",
    ]
    argv = ssh.calls[0][0]
    assert argv[0] == 'ssh'
    assert 'BatchMode=yes' in argv and 'IdentitiesOnly=yes' in argv
    assert 'StrictHostKeyChecking=yes' in argv
    assert argv[argv.index('-i')+1] == '/controlled/keys/linux-test'
    assert 'deploy@192.0.2.10' in argv
    import shlex
    command=shlex.split(' '.join(argv[argv.index('python3'):]))
    assert len(command)==3 and command[:2]==['python3','-c']
    assert "192.0.2.10" not in command[2]
    assert "instance-1" not in command[2]
    payload_text = json.dumps(ssh.calls[1][1])
    assert "/controlled/keys/linux-test" not in payload_text
    assert "python3 -" not in payload_text


@pytest.mark.asyncio
async def test_prepare_failure_does_not_activate_or_replace_old_release():
    ssh = SSH(fail_action="prepare")

    with pytest.raises(DeploymentFailed, match="prepare failed"):
        await deploy_linux(
            "linux-test",
            "instance-1",
            "version-2",
            manifest_fixture(),
            "operation-2",
            requirement(),
            target_provider=Targets(target()),
            secret_resolver=Secrets(),
            ssh_executor=ssh,
            validator=lambda *args, **kwargs: passing_report(),
            browser_checks=[],
            secret_files={"database-password": "/controlled/secrets/database-password"},
        )

    assert [payload["action"] for _, payload in ssh.calls] == ["preflight", "prepare"]


@pytest.mark.asyncio
async def test_failed_candidate_validation_rolls_back_without_activation():
    ssh = SSH()
    failed = ValidationReport(
        checks=[CheckResult(id="save", status="FAIL", evidence="evidence/save")],
        required_ids=["save"],
    )

    async def validate(*args, **kwargs):
        return failed

    with pytest.raises(DeploymentFailed, match="validation"):
        await deploy_linux(
            "linux-test",
            "instance-1",
            "version-2",
            manifest_fixture(),
            "operation-3",
            requirement(),
            target_provider=Targets(target()),
            secret_resolver=Secrets(),
            ssh_executor=ssh,
            validator=validate,
            browser_checks=[],
            secret_files={"database-password": "/controlled/secrets/database-password"},
        )

    assert [payload["action"] for _, payload in ssh.calls] == [
        "preflight",
        "prepare",
        "rollback",
    ]


@pytest.mark.asyncio
async def test_missing_or_unhealthy_target_is_not_treated_as_deployment_failure():
    with pytest.raises(TargetUnavailable):
        await deploy_linux(
            "linux-test",
            "instance-1",
            "version-1",
            manifest_fixture(),
            "operation-4",
            requirement(),
            target_provider=Targets(None),
            secret_resolver=Secrets(),
            ssh_executor=SSH(),
            browser_checks=[],
        )

    unhealthy = target()
    unhealthy["health"] = "UNKNOWN"
    with pytest.raises(TargetUnavailable):
        await deploy_linux(
            "linux-test",
            "instance-1",
            "version-1",
            manifest_fixture(),
            "operation-5",
            requirement(),
            target_provider=Targets(unhealthy),
            secret_resolver=Secrets(),
            ssh_executor=SSH(),
            browser_checks=[],
        )


@pytest.mark.asyncio
async def test_instance_identifier_is_validated_before_remote_execution():
    ssh = SSH()
    with pytest.raises(ValueError, match="instance"):
        await deploy_linux(
            "linux-test",
            "../other-instance",
            "version-1",
            manifest_fixture(),
            "operation-6",
            requirement(),
            target_provider=Targets(target()),
            secret_resolver=Secrets(),
            ssh_executor=ssh,
            browser_checks=[],
        )
    assert ssh.calls == []


@pytest.mark.asyncio
async def test_target_preflight_checks_digest_images_without_creating_release():
    ssh = SSH()

    result = await preflight_linux_target(
        "linux-test",
        manifest_fixture(),
        target_provider=Targets(target()),
        secret_resolver=Secrets(),
        ssh_executor=ssh,
    )

    assert result == {"ok": True}
    assert len(ssh.calls) == 1
    payload = ssh.calls[0][1]
    assert payload["action"] == "preflight"
    assert payload["images"] == [
        "registry.test/web@sha256:" + "a" * 64,
        "registry.test/postgres@sha256:" + "b" * 64,
    ]
    assert "compose" not in payload


def test_registered_linux_user_can_contain_a_dot_without_allowing_shell_syntax():
    from app.runtime.linux import _validated_target
    value = target()
    value['capacity']['ssh_user'] = 'zhangruizhe.elliottt'
    assert _validated_target(value, manifest_fixture())['capacity']['ssh_user'] == 'zhangruizhe.elliottt'
    value['capacity']['ssh_user'] = 'user;command'
    with pytest.raises(TargetUnavailable, match='SSH user'):
        _validated_target(value, manifest_fixture())


def test_registered_caddy_admin_reload_uses_real_cli_without_systemctl(tmp_path):
    import os,subprocess,sys
    from app.runtime.linux import REMOTE_SCRIPT
    root = tmp_path / 'deploy'
    version = root / 'instances/app/versions/v1'
    version.mkdir(parents=True)
    (version / 'release.json').write_text('{"host_port":3000}')
    snippets = tmp_path / 'snippets'
    snippets.mkdir()
    binary = tmp_path / 'caddy'
    log = tmp_path / 'commands.jsonl'
    binary.write_text('#!/usr/bin/env python3\nimport sys,json\nfrom pathlib import Path\nwith Path('+repr(str(log))+').open("a") as f: f.write(json.dumps(sys.argv[1:])+"\\n")\n')
    binary.chmod(0o755)
    payload = {'action':'activate','deployment_root':str(root),'instance_id':'app','version_id':'v1',
               'caddy_config_dir':str(snippets),'caddy_main_config':str(tmp_path/'Caddyfile'),
               'stable_domain':'app.internal.example','caddy_reload_mode':'admin','caddy_binary':str(binary)}
    result = subprocess.run([sys.executable,'-c',REMOTE_SCRIPT],input=json.dumps(payload),text=True,
                            capture_output=True,env={**os.environ,'PATH':str(tmp_path)+':'+os.environ['PATH']})
    assert result.returncode == 0, result.stderr
    commands = [json.loads(line) for line in log.read_text().splitlines()]
    assert commands[0][0]=='validate'
    assert commands[1][0]=='reload'


@pytest.mark.parametrize('disconnect_first', [False, True])
def test_remote_prepare_waits_for_registered_gateway_before_returning_url(tmp_path, disconnect_first):
    import os,sys,subprocess,threading
    from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
    from app.runtime.linux import REMOTE_SCRIPT
    calls=[]
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):pass
        def do_GET(self):
            calls.append(self.headers.get('Host'))
            if disconnect_first and len(calls) == 1:
                self.close_connection = True
                self.connection.close()
                return
            self.send_response(503 if len(calls)<3 else 200);self.end_headers();self.wfile.write(b'ready')
    server=ThreadingHTTPServer(('127.0.0.1',0),Handler);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
    bindir=tmp_path/'bin';bindir.mkdir();docker=bindir/'docker'
    command_log = tmp_path / 'docker-commands.jsonl'
    docker.write_text(f'''#!{sys.executable}
import sys,json
with open({str(command_log)!r}, 'a') as output: output.write(json.dumps(sys.argv[1:])+"\\n")
if "port" in sys.argv: print("127.0.0.1:{server.server_port}")
''');docker.chmod(0o755)
    caddy=bindir/'caddy';caddy.write_text('#!/bin/sh\nexit 0\n');caddy.chmod(0o755)
    root=tmp_path/'apps';root.mkdir();snippets=tmp_path/'snippets';snippets.mkdir()
    payload={'action':'prepare','deployment_root':str(root),'instance_id':'instance','version_id':'version',
        'compose':{'services':{'web':{'environment':{'SAMPLE':'kept'},'volumes':['data:/data']}}},'web_service':'web','web_port':80,'candidate_domain':'candidate.apps.test',
        'caddy_config_dir':str(snippets),'caddy_main_config':str(tmp_path/'Caddyfile'),'caddy_reload_mode':'admin','caddy_binary':str(caddy)}
    try:
        r=subprocess.run([sys.executable,'-c',REMOTE_SCRIPT],input=json.dumps(payload),capture_output=True,text=True,
            env={**os.environ,'PATH':str(bindir)+os.pathsep+os.environ['PATH']},timeout=10)
        assert r.returncode==0,r.stderr
        assert json.loads(r.stdout)['candidate_url']=='https://candidate.apps.test'
        assert calls==['candidate.apps.test']*3
        saved = json.loads((root/'instances'/'instance'/'versions'/'version'/'compose.json').read_text())
        assert saved['services']['web']['ports'] == [f'127.0.0.1:{server.server_port}:80']
        assert saved['services']['web']['environment'] == {'SAMPLE':'kept'}
        assert saved['services']['web']['volumes'] == ['data:/data']
        commands = [json.loads(line) for line in command_log.read_text().splitlines()]
        starts = [command for command in commands if 'up' in command]
        assert len(starts) == 2
        assert starts[-1][-4:] == ['up', '-d', '--no-deps', 'web']
    finally:
        server.shutdown();server.server_close();thread.join()
