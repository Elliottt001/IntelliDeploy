import importlib.util
import json
import stat
from pathlib import Path

import pytest


SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "run_phase1_acceptance.py"


def _load_runner_module():
    assert SCRIPT.is_file(), "07-E3 acceptance runner is not implemented"
    spec = importlib.util.spec_from_file_location("phase1_acceptance_runner", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    return module


def test_runner_does_not_count_fixture_or_missing_core_checks_as_delivery():
    module = _load_runner_module()
    assert hasattr(module, "evaluate_record")
    fixture = module.evaluate_record(
        {
            "status": "SUCCEEDED",
            "result": {"url": "https://fixture.test"},
            "report": {"overall": "PASS", "checks": [{"id": "save", "status": "PASS", "evidence_urls": ["/e/1"]}]},
            "source_mode": "fixture",
        },
        ["save"],
    )
    missing = module.evaluate_record(
        {
            "status": "SUCCEEDED",
            "result": {"url": "https://real.test"},
            "report": {"overall": "PASS", "checks": []},
            "source_mode": "real",
        },
        ["save"],
    )
    assert fixture["real_delivery_passed"] is False
    assert "source_mode_not_real" in fixture["failure_reasons"]
    assert missing["real_delivery_passed"] is False
    assert "missing_core_checks:save" in missing["failure_reasons"]


def test_runner_rejects_route_mismatch_forced_or_missing_retrieval_evidence():
    module = _load_runner_module()
    record = {
        "status": "SUCCEEDED",
        "result": {"url": "https://delivery.test"},
        "report": {
            "overall": "PASS",
            "checks": [
                {"id": "save", "status": "PASS", "evidence_urls": ["/e/1"]}
            ],
        },
        "source_mode": "real",
        "routing_mode": "forced",
        "route": "D",
        "retrieval": {
            "candidates": [{"repo_url": "https://github.com/other/project", "rank": 1}]
        },
        "sources": [{"url": "https://github.com/other/project"}],
    }
    output = module.evaluate_record(
        record,
        ["save"],
        expected_route="A",
        expected_selection_mode="automatic",
        known_repositories=["https://github.com/example/reference"],
    )
    assert output["route_matches_expected"] is False
    assert output["reference_repositories"][0]["recalled"] is False
    assert output["real_delivery_passed"] is False
    assert "routing_mode_not_automatic" in output["failure_reasons"]
    assert "reference_repository_not_recalled:https://github.com/example/reference" in output["failure_reasons"]

    automatic = module.evaluate_record(
        {
            **record,
            "routing_mode": "automatic",
            "route": "B",
            "retrieval": {"candidates": []},
            "sources": [],
        },
        ["save"],
        True,
        expected_route="D",
        expected_selection_mode="automatic",
    )
    assert automatic["route_matches_expected"] is False
    assert automatic["real_delivery_passed"] is False
    assert "route_acceptance_failed" in automatic["failure_reasons"]

    unchecked_url = module.evaluate_record(
        {
            **automatic,
            "real_delivery_passed": True,
            "failure_reasons": [],
        },
        ["save"],
    )
    assert unchecked_url["real_delivery_passed"] is False
    assert "delivery_url_unreachable" in unchecked_url["failure_reasons"]


def test_route_acceptance_requires_actual_selected_sources_and_delivery():
    module = _load_runner_module()
    delivered = {
        'status':'SUCCEEDED',
        'delivery_kind':'HOSTED_INSTANCE',
        'result':{'url':'https://delivery.test'},
    }
    b_without_principal = {
        **delivered,
        'expected_route':'MODIFY_EXISTING',
        'route':'MODIFY_EXISTING',
        'sources':[],
    }
    c_without_two_bound_sources = {
        **delivered,
        'expected_route':'COMPOSE_COMPONENTS',
        'route':'COMPOSE_COMPONENTS',
        'sources':[{
            'url':'https://github.com/example/principal',
            'commit':'a' * 40,
            'role':'principal',
        }],
    }
    no_solution_without_generation = {
        'expected_route':'NO_REUSABLE_SOLUTION',
        'status':'WAITING_USER',
        'route':None,
        'sources':[],
        'result':None,
        'allow_generation':False,
        'reuse_unconfirmed':[{
            'repo_url':'https://github.com/example/closest',
            'missing':['account isolation'],
        }],
    }

    assert module.classify_route_record(b_without_principal) == 'FAIL'
    assert module.classify_route_record(c_without_two_bound_sources) == 'FAIL'
    assert module.classify_route_record(no_solution_without_generation) == 'PASS'


class FakeTransport:
    def __init__(self, responses):
        self.responses = list(responses)
        self.calls = []

    def request(self, method, path, **kwargs):
        self.calls.append((method, path, kwargs))
        return self.responses.pop(0)

    def download(self, path):
        self.calls.append(("DOWNLOAD", path, {}))
        return b"png-bytes", "image/png"


def test_runner_rejects_incomplete_cases_before_creating_an_app(tmp_path):
    module = _load_runner_module()
    transport = FakeTransport([])
    runner = module.AcceptanceRunner(
        transport,
        output_dir=tmp_path,
        max_polls=1,
        poll_interval=0,
        job_timeout=10,
        url_checker=lambda _url: True,
    )
    result = runner.run([{"id": "missing-checks", "prompt": "保存笔记"}])
    assert result["records"] == [
        {
            "case_id": "missing-checks",
            "status": "NOT_RUN",
            "not_run_reason": "ValueError",
            "message": "case requires expected_route, core_checks, known_repositories and target",
            "suite": "smoke",
            "required": False,
            "release_requirements": [],
            "release_checks": {},
        }
    ]
    assert transport.calls == []


def test_runner_answers_only_declared_questions_and_stops_on_quota_pause(tmp_path):
    module = _load_runner_module()
    assert hasattr(module, "AcceptanceRunner")
    waiting_transport = FakeTransport(
        [
            {"app_id": "app-1", "job_id": "job-1", "status": "QUEUED"},
            {"id": "job-1", "app_id": "app-1", "status": "WAITING_USER", "question": "是否公开？"},
        ]
    )
    runner = module.AcceptanceRunner(
        waiting_transport,
        output_dir=tmp_path,
        max_polls=2,
        poll_interval=0,
        job_timeout=10,
        url_checker=lambda _url: True,
    )
    record = runner.run_case(
        {
            "id": "no-answer",
            "prompt": "保存笔记",
            "expected_route": "A",
            "core_checks": ["save"],
            "known_repositories": [],
            "target": None,
        }
    )
    assert record["status"] == "NOT_RUN"
    assert record["not_run_reason"] == "WAITING_USER_WITHOUT_DECLARED_ANSWER"
    assert all("/messages" not in path for _, path, _ in waiting_transport.calls)

    quota_transport = FakeTransport(
        [
            {"app_id": "app-2", "job_id": "job-2", "status": "QUEUED"},
            {"id": "job-2", "app_id": "app-2", "status": "PAUSED_QUOTA", "question": None},
        ]
    )
    runner = module.AcceptanceRunner(
        quota_transport,
        output_dir=tmp_path,
        max_polls=2,
        poll_interval=0,
        job_timeout=10,
        url_checker=lambda _url: True,
    )
    record = runner.run_case(
        {
            "id": "quota",
            "prompt": "保存笔记",
            "expected_route": "A",
            "core_checks": ["save"],
            "known_repositories": [],
            "target": None,
            "answers": {"是否公开？": "保持私有"},
        }
    )
    assert record["status"] == "PAUSED_QUOTA"
    assert all("/resume" not in path for _, path, _ in quota_transport.calls)


def test_runner_records_expected_no_solution_without_answering_or_generating(tmp_path):
    module = _load_runner_module()
    transport = FakeTransport([
        {'app_id':'app-1','job_id':'job-1','status':'QUEUED'},
        {'id':'job-1','app_id':'app-1','status':'WAITING_USER','question':'可以从头生成吗？'},
        {
            'status':'WAITING_USER',
            'route':None,
            'sources':[],
            'result':None,
            'retrieval':{'candidates':[
                {'repo_url':'https://github.com/example/closest','rank':1},
            ]},
        },
    ])
    runner = module.AcceptanceRunner(
        transport,
        output_dir=tmp_path,
        max_polls=2,
        poll_interval=0,
        job_timeout=10,
        url_checker=lambda _url: True,
    )

    record = runner.run_case({
        'id':'no-solution',
        'prompt':'不要生成，找不到就说明缺口',
        'expected_route':'NO_REUSABLE_SOLUTION',
        'core_checks':['retain-gaps'],
        'known_repositories':[],
        'target':None,
        'allow_generation':False,
    })

    assert record['status'] == 'WAITING_USER'
    assert record['route_acceptance_status'] == 'PASS'
    assert record['real_delivery_passed'] is False
    assert all('/messages' not in path for _, path, _ in transport.calls)


def test_runner_saves_protected_evidence_under_the_run_directory(tmp_path):
    module = _load_runner_module()
    transport = FakeTransport([])
    runner = module.AcceptanceRunner(
        transport,
        output_dir=tmp_path / "run-1",
        max_polls=1,
        poll_interval=0,
        job_timeout=10,
        url_checker=lambda _url: True,
    )
    saved = runner.download_evidence(
        "case/unsafe",
        {
            "checks": [
                {
                    "id": "save-note",
                    "evidence_urls": ["/api/jobs/job/report/evidence/e1"],
                }
            ]
        },
    )
    assert saved == [
        {
            "check_id": "save-note",
            "source_url": "/api/jobs/job/report/evidence/e1",
            "path": "evidence/case-unsafe/save-note-1.png",
            "content_type": "image/png",
        }
    ]
    assert (tmp_path / "run-1/evidence/case-unsafe/save-note-1.png").read_bytes() == b"png-bytes"
    assert stat.S_IMODE(
        (tmp_path / "run-1/evidence/case-unsafe/save-note-1.png").stat().st_mode
    ) == 0o600

    with pytest.raises(ValueError, match="protected evidence path"):
        runner.download_evidence(
            "case/unsafe",
            {
                "checks": [
                    {
                        "id": "save-note",
                        "evidence_urls": ["https://attacker.test/collect-token"],
                    }
                ]
            },
        )
    assert all("attacker.test" not in path for _, path, _ in transport.calls)


def test_report_writer_keeps_each_run_in_a_separate_directory(tmp_path):
    module = _load_runner_module()
    destination = module.write_run_report(
        tmp_path, {"records": [], "summary": {"total": 0}}, run_id="run-1"
    )
    assert destination == tmp_path / "run-1/report.json"
    assert json.loads(destination.read_text())["summary"]["total"] == 0
    assert stat.S_IMODE(destination.stat().st_mode) == 0o600
    assert stat.S_IMODE(destination.parent.stat().st_mode) == 0o700


def test_empty_case_file_is_rejected_without_opening_transport(tmp_path, monkeypatch):
    module = _load_runner_module()
    cases = tmp_path / "empty.json"
    cases.write_text("[]")
    monkeypatch.setenv("INTELLIDEPLOY_TEST_TOKEN", "test-token")
    assert module.main(["--cases", str(cases), "--output", str(tmp_path / "out")]) == 2


def test_suite_selects_the_canonical_case_file(tmp_path):
    module = _load_runner_module()
    args = module.parse_args(["--suite", "quality", "--output", str(tmp_path)])
    assert args.suite == "quality"
    assert args.cases == Path("tests/phase1/cases/quality.json")

    custom = tmp_path / "custom.json"
    args = module.parse_args(
        [
            "--suite",
            "faults",
            "--cases",
            str(custom),
            "--output",
            str(tmp_path),
        ]
    )
    assert args.suite == "faults"
    assert args.cases == custom


def test_runner_preserves_suite_and_required_gate_metadata(tmp_path):
    module = _load_runner_module()
    transport = FakeTransport(
        [
            {"app_id": "app-3", "job_id": "job-3", "status": "QUEUED"},
            {
                "id": "job-3",
                "app_id": "app-3",
                "status": "FAILED",
                "phase": "failed",
                "usage_units": 3,
                "result": None,
            },
            {"job_id": "job-3", "overall": "FAIL", "checks": []},
            {
                "job_id": "job-3",
                "app_id": "app-3",
                "status": "FAILED",
                "source_mode": "real",
                "routing_mode": "automatic",
                "route": "GENERATE_APP",
                "sources": [],
                "retrieval": {"candidates": []},
                "result": None,
                "report": {"overall": "FAIL", "checks": []},
            },
        ]
    )
    runner = module.AcceptanceRunner(
        transport,
        output_dir=tmp_path,
        max_polls=1,
        poll_interval=0,
        job_timeout=10,
        url_checker=lambda _url: True,
        suite="quality",
    )
    record = runner.run_case(
        {
            "id": "quality-gate",
            "prompt": "生成一个带权限的记录工具",
            "expected_route": "GENERATE_APP",
            "core_checks": ["save", "deny-other-user"],
            "known_repositories": [],
            "target": None,
            "required": True,
            "release_requirements": ["multi_user_privacy"],
            "release_checks": {"multi_user_privacy": "PASS"},
        }
    )
    assert record["suite"] == "quality"
    assert record["required"] is True
    assert record["release_requirements"] == ["multi_user_privacy"]
    assert record["release_checks"] == {"multi_user_privacy": "FAIL"}


def test_runner_derives_release_checks_from_real_case_results(tmp_path):
    module = _load_runner_module()
    runner = module.AcceptanceRunner(
        FakeTransport([]),
        output_dir=tmp_path,
        max_polls=1,
        poll_interval=0,
        job_timeout=10,
        url_checker=lambda _url: True,
        suite="flow",
    )
    case = {
        "release_requirements": ["linux_delivery", "sealos_delivery"],
        "release_checks": {
            "linux_delivery": "FAIL",
            "sealos_delivery": "PASS",
        },
    }
    passed = runner._case_result(
        case,
        {"status": "SUCCEEDED", "real_delivery_passed": True},
    )
    not_run = runner._case_result(case, {"status": "NOT_RUN"})
    failed = runner._case_result(
        case,
        {"status": "FAILED", "real_delivery_passed": False},
    )
    assert passed["release_checks"] == {
        "linux_delivery": "PASS",
        "sealos_delivery": "PASS",
    }
    assert not_run["release_checks"] == {
        "linux_delivery": "NOT_RUN",
        "sealos_delivery": "NOT_RUN",
    }
    assert failed["release_checks"] == {
        "linux_delivery": "FAIL",
        "sealos_delivery": "FAIL",
    }


def test_runner_without_human_reviews_cannot_report_release_ready(tmp_path):
    module = _load_runner_module()
    runner = module.AcceptanceRunner(
        FakeTransport([]),
        output_dir=tmp_path,
        max_polls=1,
        poll_interval=0,
        job_timeout=10,
        url_checker=lambda _url: True,
        suite="quality",
    )
    result = runner.run([])
    assert result["suite"] == "quality"
    assert result["quality_summary"] == {
        "release_ready": False,
        "not_run_reasons": ["MISSING_HUMAN_REVIEWS"],
    }


def test_runner_uses_the_shared_summarizer_when_reviews_are_supplied():
    module = _load_runner_module()
    result = {
        "records": [
            {
                "case_id": "reviewed-case",
                "suite": "quality",
                "required": True,
                "source_mode": "real",
                "routing_mode": "automatic",
                "status": "SUCCEEDED",
                "real_delivery_passed": True,
                "route": "DEPLOY_EXISTING",
                "duration_ms": 100,
                "usage_units": 1,
                "cost_units": 1,
                "cost_status": "known",
                "release_checks": {},
            }
        ]
    }
    reviews = [
        {
            "case_id": "reviewed-case",
            "job_id": "job-reviewed",
            "reviewer": "human@example.test",
            "requirement_coverage": "PASS",
            "usability": "PASS",
            "blockers": [],
            "evidence": ["artifacts/evaluations/reviewed-case/review.json"],
        }
    ]
    output = module.attach_quality_summary(result, reviews)
    assert output["quality_summary"]["required_case_count"] == 1
    assert output["quality_summary"]["automatic"]["passed"] == 1
    assert output["quality_summary"]["release_ready"] is False


def test_missing_deploy_target_is_not_reported_as_success(tmp_path):
    module = _load_runner_module()

    class MissingTargetTransport:
        def request(self, method, path, **kwargs):
            raise module.ApiFailure(
                503,
                {
                    "error": {
                        "code": "TARGET_UNAVAILABLE",
                        "message": "No registered evaluation target",
                    }
                },
            )

    runner = module.AcceptanceRunner(
        MissingTargetTransport(),
        output_dir=tmp_path,
        max_polls=1,
        poll_interval=0,
        job_timeout=10,
        url_checker=lambda _url: True,
    )
    result = runner.run(
        [
            {
                "id": "missing-target",
                "prompt": "保存私有笔记",
                "expected_route": "DEPLOY_EXISTING",
                "core_checks": ["save-note"],
                "known_repositories": [],
                "target": "missing-target",
            }
        ]
    )["records"][0]
    assert result["status"] == "NOT_RUN"
    assert result["not_run_reason"] == "TARGET_UNAVAILABLE"
    assert result.get("url") is None


def test_paired_runner_uses_developer_endpoint_and_independent_operation_ids(tmp_path):
    module = _load_runner_module()
    transport = FakeTransport(
        [
            {"app_id": "app-b", "job_id": "job-b", "status": "QUEUED"},
            {"status": "PAUSED_QUOTA", "phase": "retrieving", "usage_units": 1},
            {"app_id": "app-h", "job_id": "job-h", "status": "QUEUED"},
            {"status": "PAUSED_QUOTA", "phase": "retrieving", "usage_units": 1},
        ]
    )
    runner = module.AcceptanceRunner(
        transport,
        output_dir=tmp_path,
        max_polls=1,
        poll_interval=0,
        job_timeout=10,
        url_checker=lambda _url: True,
        paired=True,
    )
    result = runner.run(
        [
            {
                "id": "notes",
                "prompt": "保存笔记",
                "expected_route": "DEPLOY_EXISTING",
                "core_checks": ["save"],
                "known_repositories": [],
                "target": "linux-ready",
                "budget_units": 100,
            }
        ]
    )
    records = result["records"]
    assert [record["algorithm_mode"] for record in records] == [
        "baseline",
        "hybrid",
    ]
    assert records[0]["pair_id"] == records[1]["pair_id"]
    creates = [call for call in transport.calls if call[0] == "POST"]
    assert [call[1] for call in creates] == [
        "/api/evaluation/runs",
        "/api/evaluation/runs",
    ]
    assert [call[2]["json"]["algorithm_mode"] for call in creates] == [
        "baseline",
        "hybrid",
    ]
    assert creates[0][2]["operation_id"] != creates[1][2]["operation_id"]


def test_algorithm_case_suite_covers_required_adversarial_scenarios():
    cases = json.loads((Path(__file__).parent / "cases/algorithm.json").read_text())
    assert {case["scenario"] for case in cases} >= {
        "chinese_vague_intent",
        "low_star_high_match",
        "high_star_framework",
        "github_failure",
        "stale_index",
        "bad_docker_entry",
        "multiple_lockfiles",
        "unknown_license",
        "different_change_costs",
        "build_failure",
        "cross_user_access",
        "migration_proof_failure",
        "reuse_modify_existing",
        "reuse_compose_components",
        "no_reusable_solution",
    }
    assert all("release_checks" not in case for case in cases)
