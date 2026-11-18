import importlib.util
from pathlib import Path
import pytest

spec = importlib.util.spec_from_file_location('mobile_prepare',Path(__file__).resolve().parents[2]/'scripts/prepare_mobile_acceptance.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

@pytest.mark.parametrize('url',[
 'sqlite:///tmp.db','postgresql+psycopg://intellideploy:x@remote:55432/intellideploy_test',
 'postgresql+psycopg://intellideploy:x@127.0.0.1:55432/intellideploy',
 'postgresql+psycopg://intellideploy:x@127.0.0.1:5432/intellideploy_test',
 'postgresql+psycopg://intellideploy:x@127.0.0.1:55432/intellideploy_test?options=x'])
def test_rejects_uncontrolled_database(url):
 with pytest.raises(ValueError): module.validate_test_database(url)

def test_accepts_only_dedicated_local_database():
 module.validate_test_database('postgresql+psycopg://intellideploy:x@127.0.0.1:55432/intellideploy_test')

def test_prepare_is_idempotent_and_only_adds_owned_records(pg_session,tmp_path):
 from app.models.user import User
 from app.apps.models import App
 from sqlalchemy import select,func
 before=pg_session.scalar(select(func.count()).select_from(User))
 first=module.prepare(tmp_path,pg_session)
 second=module.prepare(tmp_path,pg_session)
 assert first==second
 assert pg_session.scalar(select(func.count()).select_from(User))==before+2
 assert pg_session.get(App,first['appId']).owner_id==first['userId']
 assert (tmp_path/'credentials.json').stat().st_mode & 0o777==0o600
