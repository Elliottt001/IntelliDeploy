import base64
import json
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import delete

from app.apps.models import App, Instance
from app.community.models import CommunityPost
from app.core.types import InstanceSnapshot
from app.database import get_db
from app.main import app
from app.models.user import User
from app.utils.security import create_access_token


@pytest.fixture
def post_client(pg_session):
    # Isolate the feed within the existing rollback transaction, not TRUNCATE.
    pg_session.execute(delete(CommunityPost))
    previous = app.dependency_overrides.copy()

    def database():
        yield pg_session

    app.dependency_overrides[get_db] = database
    try:
        with TestClient(app, raise_server_exceptions=False) as client:
            yield client
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)


@pytest.fixture
def author(pg_session):
    user = User(username='作者-' + uuid4().hex, email=uuid4().hex + '@private.test',
                hashed_password='private-password-hash', kubeconfig='private-kubeconfig')
    pg_session.add(user)
    pg_session.flush()
    return user


def test_posts_return_only_public_fields_and_persisted_copy(post_client, pg_session, author):
    stamp = datetime(2026, 11, 14, 0, 0, tzinfo=timezone.utc)
    public = CommunityPost(author_id=author.id, title='实际标题', body='数据库中的完整正文\n' * 200,
                           tags=['实际标签', '开发'], created_at=stamp)
    pg_session.add_all([public, CommunityPost(author_id=author.id, body='hidden-private-copy',
                                            visibility='HIDDEN', created_at=stamp + timedelta(days=1))])
    pg_session.flush()
    response = post_client.get('/api/community/posts')
    assert response.status_code == 200
    assert response.json() == {'items': [{'id': public.id, 'author': author.username,
        'title': '实际标题', 'body': public.body, 'tags': ['实际标签', '开发'],
        'created_at': '2026-11-14T00:00:00Z'}], 'next_cursor': None}
    for private in (author.email, author.hashed_password, author.kubeconfig, 'hidden-private-copy', 'author_id', 'visibility'):
        assert private not in response.text


def test_posts_paginate_newest_first_with_stable_same_timestamp_order(post_client, pg_session, author):
    stamp = datetime(2026, 11, 14, 0, 0, 0, 123456, tzinfo=timezone.utc)
    for post_id, created_at, visibility in [('old', stamp - timedelta(days=1), 'PUBLIC'),
            ('same-a', stamp, 'PUBLIC'), ('same-c', stamp, 'PUBLIC'), ('same-b', stamp, 'PUBLIC'),
            ('new', stamp + timedelta(days=1), 'PUBLIC'), ('same-d', stamp, 'HIDDEN')]:
        pg_session.add(CommunityPost(id=post_id, author_id=author.id, body=post_id,
                                    created_at=created_at, visibility=visibility))
    pg_session.flush()
    params = {'limit': 2}
    pages = []
    for _ in range(3):
        response = post_client.get('/api/community/posts', params=params)
        assert response.status_code == 200
        page = response.json()
        pages.append([item['id'] for item in page['items']])
        if page['next_cursor'] is not None:
            params['cursor'] = page['next_cursor']
    assert pages == [['new', 'same-c'], ['same-b', 'same-a'], ['old']]
    assert page['next_cursor'] is None
    assert page['items'][0]['title'] is None
    assert page['items'][0]['tags'] == []
    assert post_client.get('/api/community/posts', params={'limit': 5}).json()['next_cursor'] is None


def test_posts_empty_when_no_public_content(post_client, pg_session, author):
    pg_session.add(CommunityPost(author_id=author.id, body='hidden', visibility='HIDDEN'))
    pg_session.flush()
    response = post_client.get('/api/community/posts')
    assert response.status_code == 200
    assert response.json() == {'items': [], 'next_cursor': None}


def encoded_cursor(value):
    return base64.urlsafe_b64encode(json.dumps(value).encode()).decode()


@pytest.mark.parametrize('cursor', ['', 'not-base64!', 'a' * 1025,
    base64.urlsafe_b64encode(b'not json').decode(), encoded_cursor({}), encoded_cursor([]),
    encoded_cursor([1, 'id']), encoded_cursor(['2026-11-14T00:00:00Z', 1]),
    encoded_cursor(['invalid-date', 'id']), encoded_cursor(['2026-11-14T00:00:00', 'id']),
    encoded_cursor(['2026-11-14T00:00:00Z', '']), encoded_cursor(['2026-11-14T00:00:00Z', 'id', 'extra'])])
def test_posts_reject_untrusted_cursor_with_safe_error(post_client, cursor):
    response = post_client.get('/api/community/posts', params={'cursor': cursor})
    assert response.status_code == 422
    assert response.json()['error'] == {'code': 'INVALID_REQUEST', 'message': '请求参数不符合要求', 'retryable': False}


@pytest.mark.parametrize('limit', ['0', '-1', '101', 'abc', '1.5'])
def test_posts_reject_invalid_limits(post_client, limit):
    response = post_client.get('/api/community/posts', params={'limit': limit})
    assert response.status_code == 422
    assert response.json()['error']['code'] == 'INVALID_REQUEST'


def test_external_callback_stop_reason_remains_stopped_and_owner_only(post_client, pg_session, author):
    owned_app = App(owner_id=author.id, name='真实外部应用', prompt='外部回调不支持')
    other = User(username='other-' + uuid4().hex, email=uuid4().hex + '@test', hashed_password='test')
    pg_session.add_all([owned_app, other])
    pg_session.flush()
    instance = Instance(app_id=owned_app.id, owner_id=author.id, status='STOPPED',
                        desired_state='STOPPED', stop_reason='EXTERNAL_CALLBACK_UNSUPPORTED')
    pg_session.add(instance)
    pg_session.flush()
    headers = {'Authorization': 'Bearer ' + create_access_token({'sub': author.username})}
    response = post_client.get('/api/apps/' + owned_app.id, headers=headers)
    assert response.status_code == 200
    detail = response.json()
    assert detail['instance_status'] == 'STOPPED'
    assert detail['instance']['status'] == 'STOPPED'
    assert detail['instance']['desired_state'] == 'STOPPED'
    assert detail['instance']['stop_reason'] == 'EXTERNAL_CALLBACK_UNSUPPORTED'
    assert detail['delivery'] is None
    other_headers = {'Authorization': 'Bearer ' + create_access_token({'sub': other.username})}
    assert post_client.get('/api/apps/' + owned_app.id, headers=other_headers).status_code == 404
    assert post_client.get('/api/apps/' + owned_app.id).status_code == 401
    pg_session.refresh(instance)
    assert (instance.status, instance.stop_reason) == ('STOPPED', 'EXTERNAL_CALLBACK_UNSUPPORTED')


def test_unknown_stop_reason_is_not_accepted():
    with pytest.raises(ValidationError):
        InstanceSnapshot(id='instance', status='STOPPED', desired_state='STOPPED', stop_reason='INVENTED_REASON')


def test_search_matches_real_title_body_author_and_escapes_wildcards(post_client,pg_session,author):
    author.username='机器人作者'
    stamp=datetime(2026,11,18,tzinfo=timezone.utc)
    pg_session.add_all([
      CommunityPost(id='title-hit',author_id=author.id,title='匹配标题',body='正文',created_at=stamp),
      CommunityPost(id='body-hit',author_id=author.id,title='标题',body='匹配正文',created_at=stamp-timedelta(seconds=1)),
      CommunityPost(id='literal-percent',author_id=author.id,body='100% 实际文字',created_at=stamp-timedelta(seconds=2)),
      CommunityPost(id='hidden-match',author_id=author.id,body='匹配',visibility='HIDDEN',created_at=stamp+timedelta(seconds=1)),
    ]);pg_session.flush()
    response=post_client.get('/api/community/posts',params={'q':'匹配','limit':1}).json()
    assert [p['id'] for p in response['items']]==['title-hit']
    second=post_client.get('/api/community/posts',params={'q':'匹配','cursor':response['next_cursor']}).json()
    assert [p['id'] for p in second['items']]==['body-hit']
    assert len(post_client.get('/api/community/posts',params={'q':'机器人作者'}).json()['items'])==3
    assert [p['id'] for p in post_client.get('/api/community/posts',params={'q':'%'}).json()['items']]==['literal-percent']
    assert post_client.get('/api/community/posts',params={'q':'不存在'}).json()['items']==[]
    assert post_client.get('/api/community/posts',params={'q':'x'*101}).status_code==422
