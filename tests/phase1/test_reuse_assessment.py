import pytest
import json
from app.core.types import Requirement, RetrievalCandidate
from test_candidate_ranking import profile


def requirement():
    return Requirement(prompt='私人笔记',acceptance=[{'id':'A1','action':'创建笔记','expected':'保存'}])


def test_unread_business_is_unknown_not_missing():
    from app.agent.ranking import rank_candidate
    value=rank_candidate(profile('notes'),requirement())
    assert value.missing_core==[]
    assert 'core:A1' in value.unknown_fields
    assert 'missing_core_requirements' not in value.rejection_reasons


def test_unknown_does_not_reject_all_reuse():
    from app.agent.contracts import CandidateAssessment
    value=CandidateAssessment(repo_url='https://github.com/example/notes',commit='a'*40,requirement_revision=1,
        capabilities=[{'acceptance_id':'A1','status':'UNKNOWN','reason':'handler not read'}])
    assert not value.rejects_all_reuse()


def test_supported_capability_must_cite_read_source_and_exact_quote():
    from app.agent.assessment import validate_assessment
    from app.agent.contracts import CandidateAssessment
    value=CandidateAssessment(repo_url='https://github.com/example/notes',commit='a'*40,requirement_revision=1,
        capabilities=[{'acceptance_id':'A1','status':'SUPPORTED','evidence_refs':['README.md'],
                       'quote':'Create private notes','reason':'documented CRUD'}])
    assert validate_assessment(value,requirement(),profile('notes'),{'README.md':'Create private notes'}).capabilities[0].status=='SUPPORTED'
    with pytest.raises(ValueError,match='evidence'):
        validate_assessment(value,requirement(),profile('notes'),{'README.md':'unrelated'})


def test_full_source_reference_binds_exact_repo_commit_path_and_quote():
    from app.agent.assessment import candidate_evidence, validate_assessment
    from app.agent.contracts import CandidateAssessment
    p = profile('notes')
    candidate = RetrievalCandidate(repo_url=p.repo_url, commit=p.commit, key_files={'README.md': 'Create private notes'})
    ref = f'{p.repo_url}@{p.commit}:README.md'
    value = CandidateAssessment(repo_url=p.repo_url, commit=p.commit, requirement_revision=1,
        capabilities=[{'acceptance_id': 'A1', 'status': 'SUPPORTED', 'evidence_refs': [ref],
                       'quote': 'Create private notes', 'reason': 'documented'}],
        route_verdicts={'A': {'status': 'ELIGIBLE', 'reason': 'source', 'evidence_refs': [ref]}})
    assert validate_assessment(value, requirement(), p, candidate_evidence(candidate)).capabilities[0].status == 'SUPPORTED'
    for bad in [ref.replace(p.commit, 'b' * 40), ref.replace('example/notes', 'other/notes'), ref + '.missing']:
        value.capabilities[0].evidence_refs = [bad]
        with pytest.raises(ValueError, match='evidence'):
            validate_assessment(value, requirement(), p, candidate_evidence(candidate))


@pytest.mark.asyncio
async def test_one_bad_quote_does_not_discard_other_valid_candidates():
    from app.agent.assessment import assess_candidates
    from app.core.types import ModelTurn
    ps=[profile('one'),profile('two')]
    candidates=[RetrievalCandidate(repo_url=p.repo_url,commit=p.commit,key_files={'README.md':'Create private notes'}) for p in ps]
    class Model:
        async def complete(self,*args):
            rows=[{'repo_url':p.repo_url,'commit':p.commit,'requirement_revision':1,
                   'capabilities':[{'acceptance_id':'A1','status':'SUPPORTED','evidence_refs':['README.md'],
                    'quote':'Create private notes' if i==0 else 'invented','reason':'notes'}]} for i,p in enumerate(ps)]
            return ModelTurn(assistant_message={'content':'```json\n'+json.dumps(rows)+'\n```'})
    values=await assess_candidates(requirement(),candidates,ps,Model())
    assert values[0].capabilities[0].status=='SUPPORTED'
    assert values[1].capabilities[0].status=='UNKNOWN'


def test_route_verdict_keys_are_explicit_a_b_c():
    from app.agent.contracts import CandidateAssessment
    with pytest.raises(ValueError):
        CandidateAssessment(repo_url='https://github.com/example/notes',commit='a'*40,requirement_revision=1,
            capabilities=[],route_verdicts={'EXISTING_SERVICE_FIRST':{'status':'ELIGIBLE','reason':'wrong contract'}})


def test_unverified_comment_does_not_invalidate_supported_capability():
    from app.agent.contracts import CandidateAssessment
    from app.agent.assessment import validate_assessment
    req=Requirement(prompt='notes',acceptance=[{'id':'A1','action':'create','expected':'visible'},{'id':'A2','action':'share','expected':'visible'}])
    value=CandidateAssessment(repo_url='https://github.com/example/notes',commit='a'*40,requirement_revision=1,
        capabilities=[{'acceptance_id':'A1','status':'SUPPORTED','evidence_refs':['README.md'],'quote':'Create notes','reason':'CRUD'},
            {'acceptance_id':'A2','status':'UNKNOWN','evidence_refs':['README.md'],'quote':'paraphrased unknown','reason':'not confirmed'}])
    result=validate_assessment(value,req,profile('notes'),{'README.md':'Create notes'})
    assert result.capabilities[0].status=='SUPPORTED'
    assert result.capabilities[1].status=='UNKNOWN'


@pytest.mark.asyncio
@pytest.mark.parametrize('foreign_commit', [False, True])
async def test_invalid_missing_claim_keeps_supported_editor_and_valid_b_route(foreign_commit):
    from app.agent.assessment import assess_candidates
    from app.core.types import ModelTurn
    p = profile('notes')
    req = Requirement(prompt='private editor', acceptance=[{'id':'edit','action':'edit','expected':'preview'}, {'id':'private','action':'private access','expected':'owner only','private_data':True}])
    candidate = RetrievalCandidate(repo_url=p.repo_url,commit=p.commit,key_files={'README.md':'Edit Markdown with live preview. Reuse the existing editor.'})
    class Model:
        async def complete(self,*args):
            return ModelTurn(assistant_message={'content':json.dumps([{'repo_url':p.repo_url,'commit':'b'*40 if foreign_commit else p.commit,'requirement_revision':1,
                'capabilities':[{'acceptance_id':'edit','status':'SUPPORTED','evidence_refs':['README.md'],'quote':'Edit Markdown with live preview.','reason':'documented editor'},
                    {'acceptance_id':'private','status':'MISSING','quote':'','evidence_refs':[],'reason':'not described'}],
                'route_verdicts':{'B':{'status':'ELIGIBLE','reason':'reuse editor','evidence_refs':['README.md']}}}])})
    values=await assess_candidates(req,[candidate],[p],Model())
    if foreign_commit:
        assert all(c.status == 'UNKNOWN' for c in values[0].capabilities)
        assert values[0].route_verdicts == {}
        return
    assert values[0].capabilities[0].status=='SUPPORTED'
    assert values[0].capabilities[1].status=='UNKNOWN'
    assert values[0].route_verdicts['B'].status=='ELIGIBLE'
    assert any('private' in issue for issue in values[0].validation_issues)


def test_capability_relevance_puts_private_note_products_ahead_of_generic_private_apps():
    from app.agent.assessment import rank_candidates_for_enrichment

    req = Requirement(
        prompt=(
            '做一个私人笔记网站，登录后可以新增、修改、删除笔记，刷新页面和服务重启后'
            '内容仍在，不同账号互相看不到笔记。'
        ),
        acceptance=[
            {'id':'crud','action':'新增修改删除笔记','expected':'保存成功'},
            {'id':'persist','action':'刷新和服务重启','expected':'内容仍在'},
            {'id':'private','action':'不同账号访问','expected':'互相不可见','private_data':True},
        ],
    )
    candidates = [
        RetrievalCandidate(repo_url='https://github.com/example/books',commit='a'*40,
            description='Personal collection of many books',stars=26000),
        RetrievalCandidate(repo_url='https://github.com/example/enclosed',commit='b'*40,
            description='Minimal web app for sending private secure notes',stars=2100),
        RetrievalCandidate(repo_url='https://github.com/example/chat',commit='c'*40,
            description='Private and public real-time chat for multiple users',stars=55),
        RetrievalCandidate(repo_url='https://github.com/example/companion',commit='d'*40,
            description='Private AI companion with chat, voice notes and memories',stars=26),
        RetrievalCandidate(repo_url='https://github.com/example/note-it',commit='e'*40,
            description='Notes taking Flask app with private and public visibility mode',stars=17),
        RetrievalCandidate(repo_url='https://github.com/example/samsung-reader',commit='f'*40,
            description='Open Samsung Notes files and export them to Markdown or PDF',stars=11),
        RetrievalCandidate(repo_url='https://github.com/example/astral',commit='1'*40,
            description=('Modern note-taking app with private encrypted vault, password access, '
                         'synced web version and persistent notes'),stars=7),
    ]

    ranked = rank_candidates_for_enrichment(candidates, req)

    assert [candidate.repo_url for candidate in ranked[:2]] == [
        'https://github.com/example/astral',
        'https://github.com/example/note-it',
    ]
