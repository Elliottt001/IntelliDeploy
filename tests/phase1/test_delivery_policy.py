import pytest

from app.core.types import Requirement, RequirementDraft
from app.agent.requirements import validate_revision, RequirementCoverageError


def rows(text):
    return [{'id':'m','role':'user','sequence':1,'content':text}]


def draft(text, **values):
    return RequirementDraft(prompt=text, acceptance=[{'id':'A1','action':'保存私人笔记','expected':'账号之间隔离','private_data':True}],
        facts=[{'id':'F1','source_message_id':'m','quote':text,'kind':'FUNCTION','acceptance_ids':['A1']}], **values)


def test_old_requirement_keeps_core_and_disallows_generation():
    req=Requirement(prompt='私人笔记',acceptance=[{'id':'A1','action':'隔离账号','expected':'不能越权'}])
    assert req.delivery_policy.preference=='EXISTING_SERVICE_FIRST'
    assert req.delivery_policy.allow_generation is False
    assert req.acceptance[0].importance=='CORE'


@pytest.mark.parametrize('text,preference,generate',[
    ('做一个私人笔记网站','EXISTING_SERVICE_FIRST',False),
    ('我要自托管私人笔记','SELF_HOSTED',False),
    ('self-host a private notes app','SELF_HOSTED',False),
    ('不要从零生成，找一个私人笔记','EXISTING_SERVICE_FIRST',False),
    ('从零生成私人笔记','EXISTING_SERVICE_FIRST',True),
])
def test_policy_is_derived_from_user_request(text,preference,generate):
    req=validate_revision(None,draft(text),rows(text))
    assert req.delivery_policy.preference==preference
    assert req.delivery_policy.allow_generation is generate


def test_private_acceptance_cannot_be_downgraded_to_preference():
    value=draft('保存私人笔记')
    value.acceptance[0].importance='PREFERENCE'
    with pytest.raises(RequirementCoverageError,match='core'):
        validate_revision(None,value,rows('保存私人笔记'))


def test_delivery_and_waived_storage_facts_do_not_become_software_checks():
    text = '编辑预览。只需要当次编辑和预览，不需要跨会话保存。不需要自己部署。'
    value = RequirementDraft(prompt=text, acceptance=[{'id': 'edit', 'action': '编辑预览', 'expected': '当次可用'}],
        facts=[{'id': 'function', 'source_message_id': 'm', 'quote': '编辑预览', 'kind': 'FUNCTION', 'acceptance_ids': ['edit']},
            {'id': 'scope', 'source_message_id': 'm', 'quote': '只需要当次编辑和预览，不需要跨会话保存', 'kind': 'DATA', 'acceptance_ids': []},
            {'id': 'delivery', 'source_message_id': 'm', 'quote': '不需要自己部署。', 'kind': 'EXTERNAL', 'acceptance_ids': []}])
    req = validate_revision(None, value, rows(text))
    assert [a.id for a in req.core_acceptance] == ['edit']
    assert len(req.facts) == 3
    assert req.delivery_policy.preference == 'EXISTING_SERVICE_FIRST'
    assert req.delivery_policy.allow_generation is False


@pytest.mark.parametrize('quote,kind', [('必须跨会话保存', 'DATA'), ('必须账号隔离', 'ACCESS'), ('真实调用AI', 'EXTERNAL')])
def test_actual_business_facts_still_need_acceptance_mapping(quote, kind):
    value = RequirementDraft(prompt=quote, acceptance=[{'id': 'A1', 'action': quote, 'expected': '实际生效'}],
        facts=[{'id': 'F1', 'source_message_id': 'm', 'quote': quote, 'kind': kind, 'acceptance_ids': []}])
    with pytest.raises(RequirementCoverageError, match='acceptance mapping'):
        validate_revision(None, value, rows(quote))


def test_delivery_fact_cannot_replace_business_coverage():
    text = '编辑预览，不需要自己部署'
    value = RequirementDraft(prompt=text, acceptance=[{'id': 'edit', 'action': '编辑预览', 'expected': '可用'}],
        facts=[{'id': 'delivery', 'source_message_id': 'm', 'quote': '不需要自己部署', 'kind': 'EXTERNAL', 'acceptance_ids': []}])
    with pytest.raises(RequirementCoverageError, match='business fact'):
        validate_revision(None, value, rows(text))


def test_waived_storage_cannot_hide_an_access_requirement():
    text = '编辑预览。不需要保存，但须账号隔离'
    value = RequirementDraft(prompt=text, acceptance=[{'id': 'edit', 'action': '编辑预览', 'expected': '可用'}],
        facts=[{'id': 'edit-fact', 'source_message_id': 'm', 'quote': '编辑预览', 'kind': 'FUNCTION', 'acceptance_ids': ['edit']},
            {'id': 'mixed', 'source_message_id': 'm', 'quote': '不需要保存，但须账号隔离', 'kind': 'DATA', 'acceptance_ids': []}])
    with pytest.raises(RequirementCoverageError, match='acceptance mapping'):
        validate_revision(None, value, rows(text))


def test_non_business_facts_survive_requirement_freezing(job_factory, session_factory):
    from app.agent.requirements import persist_requirement
    from app.apps.models import Message, RequirementRecord
    from app.jobs.store import claim_job
    from sqlalchemy import select
    job = job_factory()
    text = '编辑预览。不需要自己部署。'
    source = [{'id': 'scope-message', 'role': 'user', 'sequence': 1, 'content': text}]
    value = RequirementDraft(prompt=text, acceptance=[{'id': 'edit', 'action': '编辑预览', 'expected': '可用'}],
        facts=[{'id': 'edit-fact', 'source_message_id': 'scope-message', 'quote': '编辑预览', 'kind': 'FUNCTION', 'acceptance_ids': ['edit']},
            {'id': 'delivery-fact', 'source_message_id': 'scope-message', 'quote': '不需要自己部署。', 'kind': 'EXTERNAL', 'acceptance_ids': []}])
    req = validate_revision(None, value, source)
    with session_factory() as s:
        s.add(Message(id='scope-message', app_id=job.app_id, role='user', sequence=1, content=text))
        s.commit()
        leased = claim_job(s, 'worker')
        persist_requirement(s, job.id, req, worker_id='worker', generation=leased.lease_generation)
        s.commit()
        saved = s.scalar(select(RequirementRecord).where(RequirementRecord.app_id == job.app_id))
        assert [a['id'] for a in saved.requirement['acceptance']] == ['edit']
        assert saved.requirement['facts'][1]['acceptance_ids'] == []


def test_confirmation_is_bound_to_the_actual_deployment_question():
    from app.agent.requirements import delivery_policy_from_messages
    messages=[{'id':'q','role':'assistant','sequence':1,'content':'是否部署独立实例？'},
              {'id':'a','role':'user','sequence':2,'content':'同意'}]
    assert delivery_policy_from_messages(messages).preference=='SELF_HOSTED'
    assert delivery_policy_from_messages(rows('同意')).preference=='EXISTING_SERVICE_FIRST'


@pytest.mark.asyncio
async def test_requirement_review_does_not_demand_delivery_before_search():
    import json
    from app.agent.requirements import compile_requirement
    from app.core.types import ModelTurn
    text='找一个私人笔记软件，先给官方服务链接'
    value=draft(text)
    class Model:
        calls=0
        async def complete(self,messages,tools,model):
            self.calls+=1
            if self.calls%2==0:
                scope=json.loads(messages[1]['content'])['review_scope']
                assert scope['requires_delivery_evidence'] is False
                return ModelTurn(assistant_message={'content':'{"missing":[]}'})
            return ModelTurn(assistant_message={'content':json.dumps(value.model_dump(mode='json'),ensure_ascii=False)})
    assert (await compile_requirement(rows(text),None,Model())).acceptance[0].id=='A1'


@pytest.mark.parametrize('quote', [
    '独立部署一个现成 Markdown 编辑器',
    '外观不同可以接受',
    '优先用仓库自带的部署方式，不要从头生成。',
    '优先仓库官方的Web部署方式，不要从头生成',
    '外观不同可以接受，优先仓库官方的Web部署方式，不要从头生成',
])
def test_combined_delivery_clauses_survive_draft_and_frozen_validation(quote, job_factory, session_factory):
    from app.agent.requirements import persist_requirement
    from app.apps.models import Message, RequirementRecord
    from app.jobs.store import claim_job
    from sqlalchemy import select
    text = '编辑预览。' + quote
    value = RequirementDraft(prompt=text, acceptance=[{'id':'edit','action':'编辑预览','expected':'当次可用'}],
        facts=[{'id':'business','source_message_id':'m','quote':'编辑预览','kind':'FUNCTION','acceptance_ids':['edit']},
               {'id':'delivery','source_message_id':'m','quote':quote,'kind':'FUNCTION' if quote == '外观不同可以接受' else 'EXTERNAL','acceptance_ids':[]}])
    req = validate_revision(None, value, rows(text))
    job = job_factory()
    with session_factory() as session:
        session.add(Message(id='m',app_id=job.app_id,role='user',sequence=1,content=text))
        session.commit()
        leased = claim_job(session, 'worker')
        persist_requirement(session,job.id,req,worker_id='worker',generation=leased.lease_generation)
        session.commit()
        saved = session.scalar(select(RequirementRecord).where(RequirementRecord.app_id==job.app_id))
        assert len(saved.requirement['acceptance']) == 1
        assert saved.requirement['facts'][1]['quote'] == quote


@pytest.mark.parametrize('quote', ['优先仓库部署方式，必须导出PDF', '不要求保存，但须账号隔离'])
def test_mapping_error_identifies_the_unmapped_fact_without_waiving_business(quote):
    value = RequirementDraft(prompt=quote,acceptance=[{'id':'edit','action':'编辑','expected':'可用'}],
        facts=[{'id':'F-bad','source_message_id':'m','quote':quote,'kind':'EXTERNAL','acceptance_ids':[]}])
    with pytest.raises(RequirementCoverageError, match='F-bad'):
        validate_revision(None,value,rows(quote))


def test_delivery_only_fact_cannot_create_a_software_core_check():
    text='编辑预览。优先仓库官方部署方式。'
    value=RequirementDraft(prompt=text,acceptance=[{'id':'edit','action':'编辑预览','expected':'可用'},
        {'id':'delivery','action':'查看交付方案说明','expected':'采用官方部署方式'}],
        facts=[{'id':'business','source_message_id':'m','quote':'编辑预览','kind':'FUNCTION','acceptance_ids':['edit']},
               {'id':'policy','source_message_id':'m','quote':'优先仓库官方部署方式','kind':'EXTERNAL','acceptance_ids':['delivery']}])
    with pytest.raises(RequirementCoverageError,match='delivery'):
        validate_revision(None,value,rows(text))
    value.acceptance=value.acceptance[:1]
    value.facts[1].acceptance_ids=[]
    assert validate_revision(None,value,rows(text)).acceptance[0].id=='edit'


def test_explicit_storage_and_account_waiver_does_not_add_software_acceptance():
    text='匿名编辑预览。不要求文档保存、跨会话恢复或应用账号。'
    value=RequirementDraft(prompt=text,acceptance=[{'id':'edit','action':'匿名编辑预览','expected':'无需登录即可编辑预览','private_data':False}],
        facts=[{'id':'business','source_message_id':'m','quote':'匿名编辑预览','kind':'FUNCTION','acceptance_ids':['edit']},
               {'id':'scope','source_message_id':'m','quote':'不要求文档保存、跨会话恢复或应用账号','kind':'DATA','acceptance_ids':[]}])
    req=validate_revision(None,value,rows(text))
    assert [x.id for x in req.acceptance]==['edit']
    value.facts[1].quote='不要求文档保存，但须账号隔离'
    with pytest.raises(RequirementCoverageError,match='scope'):
        validate_revision(None,value,rows('匿名编辑预览。不要求文档保存，但须账号隔离'))


@pytest.mark.asyncio
async def test_compilation_normalizes_only_new_scope_checks_before_freezing():
    import json
    from app.agent.requirements import compile_requirement
    from app.core.types import ModelTurn
    text='匿名编辑预览。不要求文档保存、跨会话恢复或应用账号。'
    value=RequirementDraft(prompt=text,acceptance=[{'id':'edit','action':'匿名编辑预览','expected':'无需登录即可编辑预览','private_data':False},
        {'id':'waiver','action':'本次内容呈现','expected':'不要求跨会话恢复','private_data':False}],
        facts=[{'id':'business','source_message_id':'m','quote':'匿名编辑预览','kind':'FUNCTION','acceptance_ids':['edit']},
               {'id':'scope','source_message_id':'m','quote':'不要求文档保存、跨会话恢复或应用账号','kind':'DATA','acceptance_ids':['waiver']}])
    saved=[]
    class Model:
        calls=0
        async def complete(self,messages,tools,model):
            self.calls+=1
            if '审阅draft' in messages[0]['content']:
                payload=json.loads(messages[1]['content'])
                assert [a['id'] for a in payload['draft']['acceptance']]==['edit']
                return ModelTurn(assistant_message={'content':'{"missing":[]}'})
            return ModelTurn(assistant_message={'content':value.model_dump_json()})
    model=Model()
    result=await compile_requirement(rows(text),None,model,persist=lambda state:saved.append(json.loads(json.dumps(state))))
    assert [a.id for a in result.acceptance]==['edit']
    assert result.facts[1].quote==value.facts[1].quote and result.facts[1].acceptance_ids==[]
    assert model.calls==2
    assert saved[-1]['scope_normalizations'][0]['acceptance_id']=='waiver'


@pytest.mark.asyncio
async def test_scope_normalization_preserves_frozen_acceptance_and_private_checks():
    from app.agent.requirements import compile_requirement,RequirementInvalid
    from app.core.types import ModelTurn
    text='编辑预览。不要求保存。'
    value=RequirementDraft(prompt=text,acceptance=[{'id':'edit','action':'编辑预览','expected':'可用','private_data':False},
        {'id':'scope-check','action':'本次使用','expected':'不要求保存','private_data':False}],
        facts=[{'id':'business','source_message_id':'m','quote':'编辑预览','kind':'FUNCTION','acceptance_ids':['edit']},
               {'id':'scope','source_message_id':'m','quote':'不要求保存','kind':'DATA','acceptance_ids':['scope-check']}])
    class Model:
        async def complete(self,messages,tools,model):
            return ModelTurn(assistant_message={'content':'{"missing":[]}' if '审阅draft' in messages[0]['content'] else value.model_dump_json()})
    previous=Requirement(prompt=text,acceptance=value.acceptance,facts=value.facts,source_message_ids=['m'])
    saved=[]
    result=await compile_requirement(rows(text),previous,Model(),persist=lambda state:saved.append(state))
    assert [a.model_dump() for a in result.acceptance]==[a.model_dump() for a in previous.acceptance]
    assert saved[-1]['scope_normalizations']==[]
    value.acceptance[1].private_data=True
    with pytest.raises(RequirementInvalid):
        await compile_requirement(rows(text),None,Model())


def test_exact_visual_waiver_is_scope_when_draft_labels_it_function():
    text = '编辑预览。外观不同可以接受。'
    value = RequirementDraft(prompt=text, acceptance=[{'id': 'edit', 'action': '编辑预览', 'expected': '当次可用'}],
        facts=[{'id': 'business', 'source_message_id': 'm', 'quote': '编辑预览', 'kind': 'FUNCTION', 'acceptance_ids': ['edit']},
               {'id': 'visual', 'source_message_id': 'm', 'quote': '外观不同可以接受', 'kind': 'FUNCTION', 'acceptance_ids': []}])
    requirement = validate_revision(None, value, rows(text))
    assert [item.id for item in requirement.core_acceptance] == ['edit']
    assert requirement.facts[1].quote == '外观不同可以接受'
    value.facts[1].quote = '外观不同可以接受但必须账号隔离'
    value.prompt = '编辑预览。' + value.facts[1].quote
    with pytest.raises(RequirementCoverageError, match='visual'):
        validate_revision(None, value, rows(value.prompt))
