from __future__ import annotations

import inspect
import json
import re
from copy import deepcopy
from pydantic import TypeAdapter
from typing import Any

from app.core.types import BrowserCheck, Requirement
from app.runtime.validation import ALLOWED_ACTIONS


class CheckPlanInvalid(ValueError):
    def __init__(self, message, selector_plan=None):
        super().__init__(message)
        self.selector_plan = selector_plan


ASSERTION_ACTIONS = {"expect_text", "expect_count", "request"}


def _source_placeholders(source_tree):
    placeholders = {}
    for entry in source_tree:
        marker = 'Actual HTML controls and IDs: '
        if marker not in entry:
            continue
        remaining = entry.split(marker, 1)[1].lstrip().removeprefix('[')
        while remaining:
            try:
                control, end = json.JSONDecoder().raw_decode(remaining)
            except ValueError:
                break
            if isinstance(control, dict) and control.get('tag') in {'input', 'textarea'} and control.get('id') and control.get('placeholder'):
                placeholders['#' + control['id']] = control['placeholder']
            remaining = remaining[end:].lstrip().removeprefix(',').lstrip()
    return placeholders


def _normalize_initial_control_checks(requirement, raw, placeholders, audit):
    if (not isinstance(raw, list) or any(not isinstance(check, dict) or not isinstance(check.get('actions'), list)
            or any(not isinstance(action, dict) for action in check['actions']) for check in raw)
            or any(item.private_data for item in requirement.core_acceptance)):
        return raw
    protected = r'初始|默认|预填|提示|空白|清空|为空|空值|placeholder|initial|default|prefill|empty|blank'
    if re.search(protected, requirement.prompt, re.I):
        return raw
    items = {item.id: item for item in requirement.core_acceptance}
    samples = {}
    for check in raw:
        if check.get('actor') != 'anonymous':
            continue
        for action in check['actions']:
            if action.get('type') == 'fill' and isinstance(action.get('value'), str) and action['value'].strip():
                samples.setdefault(action.get('selector'), action)
    normalized = deepcopy(raw)
    for check in normalized:
        item = items.get(check.get('item_id'))
        facts = ' '.join(fact.quote for fact in requirement.facts if item and item.id in fact.acceptance_ids)
        if (item is None or check.get('actor') != 'anonymous'
                or re.search(protected, item.action + item.expected + facts, re.I)):
            continue
        actions = []
        filled = set()
        for action in check['actions']:
            selector = action.get('selector')
            if action.get('type') in {'goto', 'reload'}:
                filled.clear()
            if (action.get('type') == 'expect_text' and selector in placeholders and selector in samples
                    and selector not in filled and action.get('text') in {'', placeholders[selector]}):
                replacement = [deepcopy(samples[selector]), {'type': 'expect_text', 'selector': selector,
                    'text': samples[selector]['value']}]
                audit.append({'item_id': item.id, 'actor': check['actor'], 'before': action,
                    'after': deepcopy(replacement), 'reason': 'verify actual anonymous editing, not an unrequested initial value'})
                actions.extend(replacement)
                filled.add(selector)
            else:
                actions.append(action)
                if action.get('type') == 'fill':
                    filled.add(selector)
        check['actions'] = actions
    return normalized


def _validate_plan(requirement: Requirement, raw_checks: Any, placeholders=None) -> list[BrowserCheck]:
    if not isinstance(raw_checks, list):
        raise CheckPlanInvalid("browser check plan must be a list")
    for raw in raw_checks:
        if isinstance(raw, dict) and isinstance(raw.get('actions'), list):
            if any(isinstance(action, dict) and action.get('type') == 'expect_text' and action.get('text') == ''
                   for action in raw['actions']):
                raise CheckPlanInvalid('expect_text requires nonempty business text; do not add an initial blank-input requirement')
    try:
        checks = [BrowserCheck.model_validate(item) for item in raw_checks]
    except Exception as exc:
        raise CheckPlanInvalid("browser check plan is malformed") from exc
    required = [item.id for item in requirement.core_acceptance]
    if [item.item_id for item in checks] != required:
        raise CheckPlanInvalid("browser check plan must cover every core item exactly once")
    for check in checks:
        if not check.actions:
            raise CheckPlanInvalid("every core check requires actions")
        kinds = [action.get("type") for action in check.actions]
        if any(kind not in ALLOWED_ACTIONS for kind in kinds):
            raise CheckPlanInvalid("browser check plan contains an unsupported action")
        if not any(kind in ASSERTION_ACTIONS for kind in kinds):
            raise CheckPlanInvalid("every core check requires a behavior assertion")
        plural = {action['selector'] for action in check.actions
                  if action.get('type') == 'expect_count' and action.get('count', 0) > 1}
        if any(action.get('type') == 'expect_text' and action.get('selector') in plural for action in check.actions):
            raise CheckPlanInvalid('expect_text needs a unique selector when expect_count declares multiple nodes; '
                                   'correct only that text selector and preserve every input/assertion', selector_plan=checks)
        filled = set()
        for action in check.actions:
            if action.get('type') in {'goto', 'reload'}:
                filled.clear()
            elif action.get('type') == 'fill':
                filled.add(action['selector'])
            if (action.get('type') == 'expect_text' and action['selector'] not in filled
                    and action.get('text') == (placeholders or {}).get(action['selector'])):
                raise CheckPlanInvalid('placeholder is an attribute, not input value; use a presence assertion before fill '
                                       'and preserve all actual editing/preview business assertions')
            if action.get('type') == 'expect_text' and not action.get('text'):
                raise CheckPlanInvalid('expect_text requires nonempty business text; do not add an initial blank-input requirement')
            if action.get("type") == "request" and not any(
                key in action for key in ("expected_status", "expected_text")
            ):
                raise CheckPlanInvalid("request checks require an expected response")
    return checks


async def _model_checks(model_client, requirement, source_tree, feedback):
    if hasattr(model_client, "compile_checks"):
        value = model_client.compile_checks(requirement, source_tree, feedback=feedback)
    elif hasattr(model_client, "complete"):
        prompt = {
            "schema": TypeAdapter(list[BrowserCheck]).json_schema(),
            "requirement": requirement.model_dump(mode="json"),
            "source_tree": list(source_tree),
            "feedback": feedback,
            "allowed_actions": sorted(ALLOWED_ACTIONS),
            "action_arguments": {
                "goto": ["path"], "fill": ["selector", "value"],
                "click": ["selector"], "expect_text": ["selector", "text"],
                "expect_count": ["selector", "count"], "reload": [],
                "request": ["path"], "restart_service": ["service"],
            },
            "request_optional_fields": ["method", "json"],
            "request_assertion_fields": ["expected_status", "expected_text"],
        }
        value = model_client.complete(
            [
                {
                    "role": "system",
                    "content": "Return only a JSON array matching the supplied schema for every acceptance item. Use actual source selectors/routes and action_arguments; each request requires expected_status or expected_text. Never replace business checks with a homepage or health response.",
                },
                {"role": "user", "content": json.dumps(prompt, ensure_ascii=False)},
            ],
            [],
            "check-plan",
        )
    else:
        raise CheckPlanInvalid("check plan model is not configured")
    if inspect.isawaitable(value):
        value = await value
    if hasattr(value, "assistant_message"):
        value = value.assistant_message.get("content")
    if isinstance(value, str):
        try:
            value = json.loads(value)
        except json.JSONDecodeError as exc:
            raise CheckPlanInvalid("check plan model did not return JSON") from exc
    return value


async def compile_browser_checks(
    requirement: Requirement,
    source_tree: list[str],
    model_client,
    *, normalization_audit=None,
) -> list[BrowserCheck]:
    requirement = requirement.for_core_validation()
    feedback = None
    last_error: CheckPlanInvalid | None = None
    selector_plan = None
    for _ in range(2):
        try:
            raw = await _model_checks(model_client, requirement, source_tree, feedback)
            raw = _normalize_initial_control_checks(requirement, raw, _source_placeholders(source_tree),
                normalization_audit if normalization_audit is not None else [])
            checks = _validate_plan(requirement, raw, _source_placeholders(source_tree))
            if selector_plan is not None:
                for old, new in zip(selector_plan, checks, strict=True):
                    expected, proposed = old.model_dump(), new.model_dump()
                    if len(expected['actions']) != len(proposed['actions']):
                        raise CheckPlanInvalid('selector correction removed check actions')
                    plural = {a['selector'] for a in old.actions if a.get('type') == 'expect_count' and a.get('count', 0) > 1}
                    for i, action in enumerate(old.actions):
                        if action.get('type') == 'expect_text' and action.get('selector') in plural:
                            proposed['actions'][i]['selector'] = action['selector']
                    if proposed != expected:
                        raise CheckPlanInvalid('selector correction changed check inputs or assertions')
            return checks
        except CheckPlanInvalid as exc:
            last_error = exc
            feedback = str(exc)
            if exc.selector_plan is not None:
                selector_plan = exc.selector_plan
                feedback += '\nPreserve this plan except the ambiguous expect_text selector: ' + json.dumps(
                    [check.model_dump(mode='json') for check in selector_plan], ensure_ascii=False)
    raise CheckPlanInvalid("browser check plan remained invalid after two rounds") from last_error

