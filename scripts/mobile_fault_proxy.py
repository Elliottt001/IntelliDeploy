"""Loopback-only native acceptance proxy; authentication stays in the real API."""
import argparse
import json
import os
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

import httpx
from jose import jwt


def validate_upstream(value):
    parsed=urlsplit(value)
    if parsed.scheme!='http' or parsed.hostname!='127.0.0.1' or parsed.port!=9202 or parsed.username or parsed.password or parsed.path or parsed.query or parsed.fragment:
        raise ValueError('Only the controlled API on loopback port 9202 is accepted')


def is_owned_request(path, authorization, subject):
    if path!='/auth/me' or not authorization.startswith('Bearer '):return False
    try:return jwt.get_unverified_claims(authorization[7:]).get('sub')==subject
    except Exception:return False  # Scheduling only; the upstream verifies every bearer.


def make_server(root,port,upstream='http://127.0.0.1:9202'):
    validate_upstream(upstream)
    from prepare_mobile_acceptance import validate_test_database
    validate_test_database(os.environ.get('DATABASE_URL',''))
    from sqlalchemy import create_engine,text
    root=Path(root)
    private=root/'credentials.json'
    if private.stat().st_mode&0o077:raise ValueError('Private credentials required')
    credentials=json.loads(private.read_text());manifest=json.loads((root/'manifest.json').read_text())
    engine=create_engine(os.environ['DATABASE_URL']);release=threading.Event();lock=threading.Lock()
    state={'armed':False,'held':False,'released':False,'upstreamStatus':None,'replacementStatus':None}
    def save():
        path=root/'fault-state.json';path.write_text(json.dumps(state)+'\n');path.chmod(0o600)
    def revoke():
        with engine.begin() as db:
            assert db.execute(text('select id from users where username=:name'),{'name':credentials['username']}).scalar()==manifest['userId']
            assert db.execute(text('select owner_id from apps where id=:id'),{'id':manifest['appId']}).scalar()==manifest['userId']
            assert db.execute(text('update users set auth_version=auth_version+1 where id=:id'),{'id':manifest['userId']}).rowcount==1
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):pass
        def respond(self,status,body,content_type='application/json'):
            self.send_response(status);self.send_header('Content-Type',content_type);self.send_header('Content-Length',str(len(body)));self.end_headers()
            try:self.wfile.write(body)
            except (BrokenPipeError,ConnectionResetError):pass
        def handle_request(self):
            path=urlsplit(self.path).path
            if path.startswith('/__closure/'):
                if path=='/__closure/state' and self.command=='GET':
                    with lock:payload=json.dumps(state).encode()
                    return self.respond(200,payload)
                if self.command!='POST':return self.respond(405,b'{}')
                if path=='/__closure/arm':
                    with lock:state.update(armed=True,held=False,released=False,upstreamStatus=None,replacementStatus=None);release.clear();save()
                elif path in {'/__closure/revoke','/__closure/release'}:
                    revoke()
                    if path.endswith('/release'):
                        with lock:state['released']=True;save()
                        release.set()
                else:return self.respond(404,b'{}')
                return self.respond(204,b'')
            authorization=self.headers.get('Authorization','');held=False
            with lock:
                if state['armed'] and not state['held'] and is_owned_request(path,authorization,credentials['username']):
                    state['held']=True;held=True;save()
            if held and not release.wait(28):return self.respond(504,b'{"detail":"Controlled response was not released within 28 seconds"}')
            length=int(self.headers.get('Content-Length','0'))
            if length>1048576:return self.respond(413,b'{}')
            body=self.rfile.read(length) if length else None
            headers={k:v for k,v in self.headers.items() if k.lower() in {'authorization','content-type','accept','x-operation-id'}}
            try:
                response=httpx.request(self.command,upstream+self.path,headers=headers,content=body,timeout=30,follow_redirects=False)
                if response.status_code==200 and is_owned_request(path,authorization,credentials.get('otherUsername','')):
                    with lock:state['replacementStatus']=200;save()
                if held:
                    with lock:state['upstreamStatus']=response.status_code;state['armed']=False;save()
                self.respond(response.status_code,response.content,response.headers.get('Content-Type','application/json'))
            except httpx.HTTPError:self.respond(502,b'{"detail":"Controlled upstream unavailable"}')
        do_GET=handle_request
        do_POST=handle_request
        do_DELETE=handle_request
    return ThreadingHTTPServer(('127.0.0.1',port),Handler)


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--run-root',required=True);parser.add_argument('--port',type=int,default=9206);args=parser.parse_args()
    make_server(args.run_root,args.port).serve_forever()
