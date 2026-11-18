from concurrent.futures import ThreadPoolExecutor
import pytest
from sqlalchemy import select
from app.models.user import User
from app.billing.models import QuotaGrant


def exchange(client, account, password='valid-password'):
    return client.post('/auth/exchange',json={'account':account,'password':password})

def test_exchange_creates_once_and_issues_immediate_credentials(api_client,session_factory):
    first=exchange(api_client,' New@Example.com ')
    assert first.status_code==200
    second=exchange(api_client,'new@example.COM')
    assert second.status_code==200
    assert first.json()['created'] is True and second.json()['created'] is False
    headers={'Authorization':'Bearer '+first.json()['access_token']}
    user=api_client.get('/auth/me',headers=headers).json()
    assert user['username'].startswith('u_')
    with session_factory() as session:
        assert len(list(session.scalars(select(User))))==1
        assert len(list(session.scalars(select(QuotaGrant))))==1

def test_phone_reuses_normalized_account_without_fake_email(api_client):
    first=exchange(api_client,'138-0013-8000').json()
    second=exchange(api_client,'+86 13800138000').json()
    assert first['created'] and not second['created']
    me=api_client.get('/auth/me',headers={'Authorization':'Bearer '+first['access_token']}).json()
    assert me['email'] is None
    assert '13800138000' not in str(me)

def test_wrong_password_and_inactive_never_create(api_client,session_factory):
    exchange(api_client,'a@example.com')
    assert exchange(api_client,'a@example.com','wrong-password').status_code==401
    with session_factory() as session:
        user=session.scalar(select(User));user.is_active=False;session.commit()
    assert exchange(api_client,'a@example.com').status_code==401
    assert api_client.post('/auth/login',json={'username':user.username,'password':'valid-password'}).status_code==401
    with session_factory() as session: assert len(list(session.scalars(select(User))))==1

def test_legacy_email_and_username_login(api_client,owner_headers):
    assert exchange(api_client,'owner','a-secure-test-password').status_code==200
    assert exchange(api_client,'OWNER@Test','a-secure-test-password').status_code==200
    assert exchange(api_client,'missing-user').status_code==401

@pytest.mark.parametrize('account,password',[('bad@@test','valid-password'),('new@test','short'),('new@test','界'*25)])
def test_invalid_creation_never_writes(api_client,account,password,session_factory):
    assert exchange(api_client,account,password).status_code==422
    with session_factory() as session: assert session.scalar(select(User)) is None

def test_concurrent_creation_has_one_user_and_grant(api_client,session_factory):
    with ThreadPoolExecutor(max_workers=2) as executor:
        replies=list(executor.map(lambda _: exchange(api_client,'race@test'),range(2)))
    assert [r.status_code for r in replies]==[200,200]
    assert sorted(r.json()['created'] for r in replies)==[False,True]
    with session_factory() as session:
        assert len(list(session.scalars(select(User))))==1
        assert len(list(session.scalars(select(QuotaGrant))))==1

def test_exchange_can_be_disabled_without_breaking_legacy(api_client,owner_headers,monkeypatch):
    from app.config import settings
    monkeypatch.setattr(settings,'UNIFIED_AUTH_ENABLED',False)
    assert exchange(api_client,'new@test').status_code==503
    assert api_client.get('/auth/me',headers=owner_headers).status_code==200
