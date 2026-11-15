from __future__ import annotations

import os
import socket
import subprocess
import sys
import time
from dataclasses import dataclass
from pathlib import Path

import httpx
import pytest

from app.agent.tools import execute_tool
from app.core.types import AcceptanceItem, Requirement
from app.core.types import ToolCall
from app.runtime.validation import validate_application
from tests.phase1.fixtures.notes.checks import persistence_checks


FIXTURE_APP = Path(__file__).parent / "fixtures" / "notes" / "app.py"


@dataclass
class NotesServer:
    url: str
    process: subprocess.Popen


@dataclass
class NotesRuntimeController:
    url: str

    async def restart_service(self, name: str) -> None:
        assert name == "web"
        async with httpx.AsyncClient() as client:
            response = await client.post(f"{self.url}/__test__/restart")
            response.raise_for_status()


def unused_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


@pytest.fixture
def notes_server_factory(tmp_path):
    servers: list[NotesServer] = []

    def start(mode: str) -> NotesServer:
        port = unused_port()
        env = os.environ.copy()
        env["NOTES_MODE"] = mode
        env["NOTES_DATA_FILE"] = str(tmp_path / f"{mode}-{port}.json")
        process = subprocess.Popen(
            [sys.executable, str(FIXTURE_APP), "--port", str(port)],
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
        )
        server = NotesServer(url=f"http://127.0.0.1:{port}", process=process)
        servers.append(server)
        deadline = time.monotonic() + 10
        while time.monotonic() < deadline:
            if process.poll() is not None:
                output = process.stdout.read() if process.stdout else ""
                raise RuntimeError(f"notes fixture exited early: {output}")
            try:
                if httpx.get(f"{server.url}/health", timeout=0.2).status_code == 200:
                    return server
            except httpx.HTTPError:
                time.sleep(0.05)
        raise RuntimeError("notes fixture did not become ready")

    yield start

    for server in servers:
        server.process.terminate()
        try:
            server.process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server.process.kill()
            server.process.wait(timeout=5)


def requirement() -> Requirement:
    return Requirement(
        prompt="保存笔记",
        revision=3,
        acceptance=[
            AcceptanceItem(
                id="persist",
                action="新增笔记后刷新并重启服务",
                expected="笔记仍存在",
            )
        ],
    )


@pytest.mark.asyncio
async def test_http_200_does_not_prove_persistence(notes_server_factory, tmp_path):
    server = notes_server_factory("volatile")

    report = await validate_application(
        server.url,
        requirement(),
        persistence_checks(),
        evidence_root=tmp_path / "evidence",
        attempt_id="volatile-attempt",
        manifest_hash="manifest-1",
        runtime_controller=NotesRuntimeController(server.url),
    )

    check = next(item for item in report.checks if item.id == "persist")
    assert not report.passed
    assert check.status == "FAIL"
    assert "persist" in check.evidence
    assert Path(check.evidence).exists()


@pytest.mark.asyncio
async def test_persistent_note_passes_refresh_and_restart(notes_server_factory, tmp_path):
    server = notes_server_factory("persistent")

    report = await validate_application(
        server.url,
        requirement(),
        persistence_checks(),
        evidence_root=tmp_path / "evidence",
        attempt_id="persistent-attempt",
        manifest_hash="manifest-2",
        runtime_controller=NotesRuntimeController(server.url),
    )

    assert report.passed
    assert report.required_ids == ["persist"]
    assert report.requirement_revision == 3
    assert report.attempt_id == "persistent-attempt"
    assert report.manifest_hash == "manifest-2"


@pytest.mark.asyncio
async def test_missing_core_check_is_not_run(notes_server_factory, tmp_path):
    server = notes_server_factory("persistent")

    report = await validate_application(
        server.url,
        requirement(),
        [],
        evidence_root=tmp_path / "evidence",
    )

    assert not report.passed
    assert report.checks[0].status == "NOT_RUN"
    assert report.checks[0].id == "persist"


@pytest.mark.asyncio
async def test_cross_origin_browser_action_is_rejected(notes_server_factory, tmp_path):
    server = notes_server_factory("persistent")
    checks = persistence_checks()
    checks[0]["actions"] = [{"type": "goto", "path": "https://example.com"}]

    report = await validate_application(
        server.url,
        requirement(),
        checks,
        evidence_root=tmp_path / "evidence",
    )

    assert report.checks[0].status == "FAIL"
    assert "origin" in (Path(report.checks[0].evidence) / "error.txt").read_text().lower()


@pytest.mark.asyncio
async def test_placeholder_saved_message_does_not_prove_feature(notes_server_factory, tmp_path):
    server = notes_server_factory("placeholder")

    report = await validate_application(
        server.url,
        requirement(),
        persistence_checks("not-a-placeholder"),
        evidence_root=tmp_path / "evidence",
        runtime_controller=NotesRuntimeController(server.url),
    )

    assert report.checks[0].status == "FAIL"


@pytest.mark.asyncio
async def test_restart_check_without_runtime_controller_is_not_run(notes_server_factory, tmp_path):
    server = notes_server_factory("persistent")

    report = await validate_application(
        server.url,
        requirement(),
        persistence_checks(),
        evidence_root=tmp_path / "evidence",
    )

    assert report.checks[0].status == "NOT_RUN"


@pytest.mark.asyncio
async def test_wrong_login_expectation_fails_instead_of_passing_open_page(notes_server_factory, tmp_path):
    server = notes_server_factory("persistent")
    checks = [
        {
            "item_id": "persist",
            "actor": "owner",
            "expected": "authenticated notes page",
            "actions": [
                {"type": "goto", "path": "/"},
                {"type": "expect_text", "selector": "#app", "text": "Welcome owner"},
            ],
        }
    ]

    report = await validate_application(
        server.url,
        requirement(),
        checks,
        evidence_root=tmp_path / "evidence",
    )

    assert report.checks[0].status == "FAIL"


def test_browser_tool_delegates_structured_check_without_browser_access(tmp_path):
    class BrowserExecutor:
        def run_browser_check(self, base_url, check, operation_id):
            assert base_url == "http://candidate.test"
            assert check.item_id == "persist"
            assert check.actor == "owner"
            assert operation_id == "browser-1"
            return {"status": "PASS", "evidence": "evidence/persist"}

    result = execute_tool(
        str(tmp_path),
        ToolCall(
            id="browser-1",
            name="run_browser_check",
            arguments={
                "base_url": "http://candidate.test",
                "item_id": "persist",
                "actor": "owner",
                "actions": [{"type": "goto", "path": "/"}],
                "expected": "page opens",
            },
        ),
        browser_executor=BrowserExecutor(),
    )

    assert result.ok
    assert '"status": "PASS"' in result.content


@pytest.mark.asyncio
async def test_check_planner_receives_actual_schema_and_action_arguments():
    import json
    from pydantic import TypeAdapter
    from app.core.types import BrowserCheck, ModelTurn
    from app.runtime.check_plan import compile_browser_checks
    req=Requirement(prompt='保存笔记',acceptance=[AcceptanceItem(id='save',action='保存',expected='可见')])
    class Model:
        async def complete(self,messages,tools,model):
            payload=json.loads(messages[1]['content'])
            assert payload['schema']==TypeAdapter(list[BrowserCheck]).json_schema()
            assert payload['action_arguments']['fill']==['selector','value']
            assert payload['action_arguments']['restart_service']==['service']
            value=[{'item_id':'save','actor':'owner','actions':[{'type':'request','path':'/api/notes','expected_status':200}],'expected':'可见'}]
            return ModelTurn(assistant_message={'content':json.dumps(value)})
    result=await compile_browser_checks(req,['app/api/notes/route.ts'],Model())
    assert result[0].item_id=='save'


def test_browser_check_schema_requires_explicit_action_type():
    from pydantic import TypeAdapter
    from app.core.types import BrowserCheck
    schema=TypeAdapter(list[BrowserCheck]).json_schema()
    action_items=schema['$defs']['BrowserCheck']['properties']['actions']['items']
    variants=[schema['$defs'][item['$ref'].rsplit('/',1)[-1]] for item in action_items['anyOf']]
    assert len(variants)==8
    assert all('type' in variant['required'] for variant in variants)


@pytest.mark.asyncio
async def test_input_text_assertion_reads_value_and_empty_fill_clears_input():
    from playwright.async_api import async_playwright
    from app.runtime.validation import execute_browser_check
    from app.core.types import BrowserCheck
    async with async_playwright() as p:
        browser=await p.chromium.launch(headless=True)
        context=await browser.new_context();page=await context.new_page()
        try:
            await page.set_content('<textarea id="editor"></textarea>')
            check=BrowserCheck(item_id='edit',actor='anonymous',expected='editable',actions=[
                {'type':'fill','selector':'#editor','value':'# Hello Markdown\nbody'},
                {'type':'expect_text','selector':'#editor','text':'Hello Markdown'},
                {'type':'fill','selector':'#editor','value':''}])
            await execute_browser_check(page,context,'http://localhost/',check)
            assert await page.locator('#editor').input_value()==''
        finally:
            await context.close();await browser.close()


@pytest.mark.asyncio
async def test_text_locator_disambiguates_only_one_matching_expected_element():
    from playwright.async_api import async_playwright
    from app.runtime.validation import execute_browser_check
    from app.core.types import BrowserCheck
    async with async_playwright() as p:
        browser=await p.chromium.launch(headless=True);context=await browser.new_context();page=await context.new_page()
        check=BrowserCheck(item_id='list',actor='anonymous',expected='alpha visible',actions=[{'type':'expect_text','selector':'#preview li','text':'alpha'}])
        try:
            await page.set_content('<ul id="preview"><li>alpha</li><li>beta</li></ul>')
            await execute_browser_check(page,context,'http://localhost/',check)
            await page.set_content('<ul id="preview"><li>alpha</li><li>alpha</li></ul>')
            with pytest.raises(Exception):await execute_browser_check(page,context,'http://localhost/',check)
        finally:
            await context.close();await browser.close()


@pytest.mark.asyncio
async def test_check_plan_corrects_placeholder_as_value_before_browser_execution():
    import json
    from app.core.types import ModelTurn
    from app.runtime.check_plan import compile_browser_checks
    requirement = Requirement(prompt='edit', acceptance=[AcceptanceItem(id='edit', action='edit', expected='preview', private_data=True)])
    initial = [{'type': 'expect_text', 'selector': '#editor', 'text': 'Type Markdown here...'}]
    business = [{'type': 'fill', 'selector': '#editor', 'value': '# Hello'},
                {'type': 'expect_text', 'selector': '#preview h1', 'text': 'Hello'}]
    class Model:
        calls = 0
        async def complete(self, messages, tools, model):
            self.calls += 1
            if self.calls == 2:
                assert 'placeholder' in json.loads(messages[1]['content'])['feedback']
            actions = initial + business if self.calls == 1 else [{'type': 'expect_count', 'selector': '#editor', 'count': 1}] + business
            return ModelTurn(assistant_message={'content': json.dumps([{'item_id': 'edit', 'actor': 'owner', 'actions': actions, 'expected': 'preview'}])})
    model = Model()
    source = ['index.html\nActual HTML controls and IDs: ' + json.dumps([{'tag': 'textarea', 'id': 'editor', 'placeholder': 'Type Markdown here...'}])]
    checks = await compile_browser_checks(requirement, source, model)
    assert model.calls == 2
    assert checks[0].actions[1:] == business


def test_placeholder_guard_keeps_filled_values_and_complete_truncated_controls():
    from app.runtime.check_plan import _source_placeholders, _validate_plan, CheckPlanInvalid
    requirement = Requirement(prompt='edit', acceptance=[AcceptanceItem(id='edit', action='edit', expected='value')])
    source = ['Actual HTML controls and IDs: [{"tag":"textarea","id":"editor","placeholder":"hint"}, {"tag":']
    placeholders = _source_placeholders(source)
    assert placeholders == {'#editor': 'hint'}
    text = {'type': 'expect_text', 'selector': '#editor', 'text': 'hint'}
    raw = [{'item_id': 'edit', 'actor': 'anonymous', 'actions': [{'type': 'fill', 'selector': '#editor', 'value': 'hint'}, text], 'expected': 'value'}]
    assert _validate_plan(requirement, raw, placeholders)[0].actions == raw[0]['actions']
    raw[0]['actions'].insert(1, {'type': 'reload'})
    with pytest.raises(CheckPlanInvalid, match='placeholder'):
        _validate_plan(requirement, raw, placeholders)


def test_browser_action_schema_matches_nonempty_text_runtime_contract():
    from pydantic import TypeAdapter, ValidationError
    from app.core.types import BrowserCheck
    schema = TypeAdapter(list[BrowserCheck]).json_schema()
    assert schema['$defs']['ExpectTextAction']['properties']['text']['minLength'] == 1
    assert 'minLength' not in schema['$defs']['FillAction']['properties']['value']
    with pytest.raises(ValidationError):
        BrowserCheck(item_id='edit', actor='anonymous', expected='edit', actions=[{'type': 'expect_text', 'selector': '#editor', 'text': ''}])
    assert BrowserCheck(item_id='edit', actor='anonymous', expected='edit', actions=[{'type': 'fill', 'selector': '#editor', 'value': ''}]).actions[0]['value'] == ''


@pytest.mark.asyncio
async def test_initial_anonymous_control_check_executes_editing_instead_of_invented_blank():
    import json
    from app.core.types import ModelTurn
    from app.runtime.check_plan import compile_browser_checks
    from app.runtime.validation import execute_browser_check
    from playwright.async_api import async_playwright
    req = Requirement(prompt='anonymous editing', acceptance=[AcceptanceItem(id='open', action='open editor', expected='anonymous editing'), AcceptanceItem(id='edit', action='edit', expected='input visible')])
    raw = [{'item_id': 'open', 'actor': 'anonymous', 'expected': 'anonymous editing', 'actions': [{'type': 'expect_text', 'selector': '#editor', 'text': ''}]},
           {'item_id': 'edit', 'actor': 'anonymous', 'expected': 'input visible', 'actions': [{'type': 'fill', 'selector': '#editor', 'value': '# Actual sample'}, {'type': 'expect_text', 'selector': '#editor', 'text': 'Actual sample'}]}]
    class Model:
        calls = 0
        async def complete(self, messages, tools, model):
            self.calls += 1
            return ModelTurn(assistant_message={'content': json.dumps(raw)})
    model = Model()
    audit = []
    source = ['Actual HTML controls and IDs: [{"tag":"textarea","id":"editor","placeholder":"hint"}]']
    checks = await compile_browser_checks(req, source, model, normalization_audit=audit)
    assert model.calls == 1 and audit[0]['item_id'] == 'open'
    assert checks[1].actions == raw[1]['actions']
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context()
        page = await context.new_page()
        page.set_default_timeout(300)
        try:
            await page.set_content('<textarea id="editor">welcome</textarea>')
            await execute_browser_check(page, context, 'http://localhost/', checks[0])
            assert await page.locator('#editor').input_value() == '# Actual sample'
            await page.set_content('<textarea id="editor" readonly>welcome</textarea>')
            with pytest.raises(Exception):
                await execute_browser_check(page, context, 'http://localhost/', checks[0])
        finally:
            await context.close()
            await browser.close()


@pytest.mark.asyncio
@pytest.mark.parametrize('private,expected', [(True, 'anonymous editing'), (False, 'initially blank'), (False, 'default input value')])
async def test_initial_control_normalization_keeps_private_and_explicit_value_constraints(private, expected):
    import json
    from app.core.types import ModelTurn
    from app.runtime.check_plan import compile_browser_checks, CheckPlanInvalid
    req = Requirement(prompt='editor', acceptance=[AcceptanceItem(id='open', action='open editor', expected=expected, private_data=private), AcceptanceItem(id='edit', action='edit', expected='input visible')])
    raw = [{'item_id': 'open', 'actor': 'anonymous', 'expected': expected, 'actions': [{'type': 'expect_text', 'selector': '#editor', 'text': ''}]},
           {'item_id': 'edit', 'actor': 'anonymous', 'expected': 'input visible', 'actions': [{'type': 'fill', 'selector': '#editor', 'value': '# Actual sample'}, {'type': 'expect_text', 'selector': '#editor', 'text': 'Actual sample'}]}]
    class Model:
        async def complete(self, messages, tools, model):
            return ModelTurn(assistant_message={'content': json.dumps(raw)})
    audit = []
    with pytest.raises(CheckPlanInvalid):
        await compile_browser_checks(req, ['Actual HTML controls and IDs: [{"tag":"textarea","id":"editor","placeholder":"hint"}]'], Model(), normalization_audit=audit)
    assert audit == []
