"""Add isolated, owned native acceptance records to the confirmed test database."""
import argparse
import json
import os
import secrets
from pathlib import Path
from uuid import uuid4
from sqlalchemy.engine import make_url

def validate_test_database(value):
    url=make_url(value)
    if (url.drivername!='postgresql+psycopg' or url.host not in {'localhost','127.0.0.1'}
        or url.port!=55432 or url.database!='intellideploy_test' or url.username!='intellideploy' or url.query):
        raise ValueError('Native acceptance requires the dedicated local test database')

def write_private(path,data):
    temporary=path.with_suffix('.tmp')
    descriptor=os.open(temporary,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
    with os.fdopen(descriptor,'w') as stream: json.dump(data,stream)
    os.replace(temporary,path)

def prepare(root,session):
    from app.auth.service import authenticate_or_create
    from app.models.user import User
    from app.apps.models import App,Conversation,Message
    from app.jobs.models import Job
    root=Path(root);root.mkdir(parents=True,exist_ok=True)
    private=root/'credentials.json'
    manifest=root/'manifest.json'
    if private.exists():
        data=json.loads(private.read_text()); public=json.loads(manifest.read_text())
        user=session.get(User,public['userId'])
        if not user or user.username!=data['username'] or user.email!=data['email']:
            raise ValueError('Existing run records do not match; refusing overwrite')
        app=session.get(App,public['appId'])
        job=session.get(Job,public['jobId'])
        if not app or app.owner_id!=user.id or not job or job.app_id!=app.id:
            raise ValueError('Existing run ownership does not match')
        return public
    run=uuid4().hex
    password=secrets.token_urlsafe(24)
    email=f'mobile-{run}@mobile-acceptance.example.com'
    user=authenticate_or_create(session,email,password).user
    other_password=secrets.token_urlsafe(24)
    other=authenticate_or_create(session,f'mobile-b-{run}@mobile-acceptance.example.com',other_password).user
    app=App(owner_id=user.id,name='本轮原生验收',prompt='受控本地任务记录，无模型和交付')
    session.add(app);session.flush()
    session.add(Conversation(app_id=app.id))
    session.add(Message(app_id=app.id,sequence=1,role='user',content='本轮受控验收消息'))
    job=Job(app_id=app.id,operation_id='mobile-'+run,kind='GENERATE',status='QUEUED',phase='clarifying',budget_units=100)
    session.add(job);session.flush()
    public={'schema':1,'runId':run,'userId':user.id,'otherUserId':other.id,'appId':app.id,'jobId':job.id,
            'dataMode':'controlled-job-fixture-real-api','workerStarted':False}
    write_private(private,{'username':user.username,'email':email,'password':password,'otherUsername':other.username,
                         'otherPassword':other_password,'appId':app.id,'jobId':job.id})
    manifest.write_text(json.dumps(public,indent=2)+'\n')
    return public

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--run-root',required=True)
    args=parser.parse_args();validate_test_database(os.environ.get('DATABASE_URL',''))
    from app.database import SessionLocal
    from sqlalchemy import text
    with SessionLocal() as session:
        if session.scalar(text('select current_database()'))!='intellideploy_test': raise ValueError('Unexpected database')
        if session.scalar(text('select version_num from alembic_version'))!='0015_unified_auth': raise ValueError('Unexpected migration head')
        result=prepare(args.run_root,session);session.commit()
    print(json.dumps(result))

if __name__=='__main__': main()
