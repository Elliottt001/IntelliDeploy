"""Real loopback page for native delivery callback/return acceptance only."""
import argparse
import html
import json
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs,urlsplit

import httpx
from jose import jwt


def return_page(app_id,job_id):
    return ('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        '<h1>受控交付夹具</h1><p>身份回调已验证。这不是模型生成或生产部署验收。</p>'
        '<p>原任务：'+html.escape(job_id)+'</p><a style="display:block;padding:24px;font-size:24px" href="intellideploy://app-detail/'+html.escape(app_id,quote=True)+'">返回原生任务</a>').encode()


def serve(root,port=9208):
    root=Path(root);private=root/'delivery-private.json'
    if private.stat().st_mode&0o077:raise ValueError('Private instance credential required')
    fixture=json.loads(private.read_text());public_key=(root/'identity-public.pem').read_text()
    callback='http://127.0.0.1:'+str(port)+'/api/platform/callback'
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):pass
        def do_GET(self):
            path=urlsplit(self.path)
            if path.path!='/api/platform/callback':self.send_error(404);return
            code=parse_qs(path.query).get('code',[''])[0]
            if not code:self.send_error(400);return
            body={'code':code,'callback':callback,'instance_token':fixture['instanceToken']}
            response=httpx.post('http://127.0.0.1:9202/api/capabilities/identity/exchange',json=body)
            if response.status_code!=200:self.send_error(response.status_code);return
            token=response.json()['access_token']
            claims=jwt.decode(token,public_key,algorithms=['RS256'],audience=fixture['appId'],issuer='intellideploy')
            assert claims['instance_id']==fixture['instanceId'] and claims['sub']==str(fixture['userId'])
            replay=httpx.post('http://127.0.0.1:9202/api/capabilities/identity/exchange',json=body)
            assert replay.status_code==409
            result={'schema':1,'status':'PASS','mode':'controlled-live-HTTP-platform-identity-callback','identityExchange':200,'replay':409,'appId':fixture['appId'],'jobId':fixture['jobId'],'credentialsInPage':False,'generationOrProductionDeployment':'NOT_RUN'}
            (root/'delivery-callback-result.json').write_text(json.dumps(result)+'\n')
            content=return_page(fixture['appId'],fixture['jobId'])
            self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(content)));self.end_headers();self.wfile.write(content)
    ThreadingHTTPServer(('127.0.0.1',port),Handler).serve_forever()


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--run-root',required=True);args=parser.parse_args();serve(args.run_root)
