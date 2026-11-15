import json
import httpx
import pytest
from app.runner.runtimes import ContainerRuntimes
from app.core.types import AppManifest,ServiceSpec


@pytest.mark.asyncio
@pytest.mark.parametrize('owned_network,address,allowed',[(True,'172.25.0.2',True),(False,'172.25.0.2',False),(True,'127.0.0.1',False),(True,'169.254.169.254',False),(True,'8.8.8.8',False)])
async def test_internal_candidate_uses_only_its_registered_network_address(tmp_path,monkeypatch,owned_network,address,allowed):
    identifier='12345678-1234-1234-1234-123456789abc'
    network='intellideploy-'+identifier
    info={'State':{'Running':True},'NetworkSettings':{'Ports':{},'Networks':{
        network if owned_network else 'unrelated-network':{'IPAddress':address}}}}
    class Runtime(ContainerRuntimes):
        async def command(self,*args,**kwargs):
            if args[:2]==('docker','inspect'):return json.dumps([info])
            if 'ps' in args:return 'owned-container'
            return ''
    requests=[]
    original=httpx.AsyncClient
    def factory(**kwargs):
        async def handle(request):
            requests.append(str(request.url))
            assert request.url.host=='172.25.0.2' and (request.url.port or 80)==80
            return httpx.Response(200,text='ready')
        return original(transport=httpx.MockTransport(handle),**kwargs)
    monkeypatch.setattr('app.runner.runtimes.httpx.AsyncClient',factory)
    manifest=AppManifest(web_service='web',services=[ServiceSpec(name='web',image='app@sha256:'+'a'*64,port=80,health_path='/')])
    payload={'instance_id':identifier,'manifest':manifest.model_dump(mode='json'),'values':{},'job_id':'test-job',
        'operation_id':'test-start','instance_token':'test-only','platform_url':'https://api.test','data_namespace':'candidate-test'}
    runtime=Runtime(tmp_path,'candidates.test')
    if not allowed:
        with pytest.raises(RuntimeError):await runtime.start(payload)
        assert requests==[]
    else:
        result=await runtime.start(payload)
        assert result['base_url']=='https://'+identifier+'.candidates.test'
        state=json.loads((tmp_path/identifier/'runtime.json').read_text())
        assert state['upstream_url']=='http://172.25.0.2:80'
        assert json.loads((tmp_path/identifier/'compose.json').read_text())['networks']['app']['internal'] is True
