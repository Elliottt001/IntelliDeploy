from datetime import datetime,timedelta,timezone
import pytest
from sqlalchemy import select
from app.models.user import User

@pytest.fixture
def delivery(api_client):
    from app.auth.delivery import get_recovery_delivery
    from app.main import app
    class Fake:
        messages=[]
        def available_for(self,channel): return True
        def send(self,**kwargs): self.messages.append(kwargs)
    fake=Fake(); app.dependency_overrides[get_recovery_delivery]=lambda:fake
    yield fake
    app.dependency_overrides.pop(get_recovery_delivery,None)

def request(client,account='owner@test'):
    return client.post('/auth/password-recovery/request',json={'account':account})

def confirm(client,code,account='owner@test'):
    return client.post('/auth/password-recovery/confirm',json={'account':account,'code':code,'new_password':'replacement-password'})

def test_recovery_single_use_and_revokes_tokens(api_client,owner_headers,delivery):
    assert request(api_client).status_code==202
    code=delivery.messages[-1]['code']
    assert confirm(api_client,code).status_code==204
    assert confirm(api_client,code).status_code==400
    assert api_client.get('/auth/me',headers=owner_headers).status_code==401
    assert api_client.post('/auth/login',json={'username':'owner','password':'replacement-password'}).status_code==200

def test_recovery_missing_provider_is_real_unavailable(api_client,owner_headers):
    assert request(api_client).status_code==503
    assert api_client.get('/auth/me',headers=owner_headers).status_code==200

def test_unknown_accounts_have_same_response_and_rate_limit(api_client,owner_headers,delivery):
    known=request(api_client);unknown=request(api_client,'nobody@test')
    assert known.status_code==unknown.status_code==202
    assert known.json()==unknown.json()
    assert len(delivery.messages)==1
    assert request(api_client).status_code==429

def test_wrong_attempts_persist_and_lock_challenge(api_client,owner_headers,delivery,session_factory):
    from app.auth.models import PasswordRecoveryChallenge
    request(api_client);code=delivery.messages[-1]['code']
    for _ in range(5): assert confirm(api_client,'not-code').status_code==400
    assert confirm(api_client,code).status_code==400
    with session_factory() as session:
        assert session.scalar(select(PasswordRecoveryChallenge)).attempts==5

def test_expired_challenge_rejects(api_client,owner_headers,delivery,session_factory):
    from app.auth.models import PasswordRecoveryChallenge
    request(api_client);code=delivery.messages[-1]['code']
    with session_factory() as session:
        session.scalar(select(PasswordRecoveryChallenge)).expires_at=datetime.now(timezone.utc)-timedelta(seconds=1);session.commit()
    assert confirm(api_client,code).status_code==400
