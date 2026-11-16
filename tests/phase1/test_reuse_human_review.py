import json
from pathlib import Path

from scripts.summarize_phase1_evaluations import summarize_candidate_review


FIXTURE = Path(__file__).parent / "cases" / "reuse_human_review.json"


def load_review_fixture() -> list[dict]:
    return json.loads(FIXTURE.read_text(encoding="utf-8"))


def test_human_review_fixture_is_complete_and_unique():
    rows = load_review_fixture()

    assert len(rows) == 19
    assert len({row["repo_url"] for row in rows}) == 19
    assert {row["human_label"] for row in rows} <= {
        "A",
        "B",
        "C",
        "REJECT",
        "UNREVIEWED",
    }
    assert sum(row["human_label"] == "A" for row in rows) == 2
    assert all(row["human_label"] != "UNREVIEWED" for row in rows)
    assert all(row["human_reason"].strip() for row in rows)
    assert all(row["review_status"] == "HUMAN_REVIEWED" for row in rows)


def test_candidate_review_summary_exposes_missed_a_and_false_positives():
    expected = [
        {"repo_url": "https://github.com/example/good", "human_label": "A"},
        {"repo_url": "https://github.com/example/noise", "human_label": "REJECT"},
    ]
    observed = [
        {
            "repo_url": "https://github.com/example/noise",
            "rank": 1,
            "route": "A",
            "enriched": True,
        }
    ]

    summary = summarize_candidate_review(expected, observed, top_k=5)

    assert summary["top_k_recall"] == 0
    assert summary["top_k_precision"] == 0
    assert summary["missed_urls"] == ["https://github.com/example/good"]
    assert summary["false_positive_urls"] == [
        "https://github.com/example/noise"
    ]
    assert summary["irrelevant_enrichment_count"] == 1
