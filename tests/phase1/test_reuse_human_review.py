import json
from pathlib import Path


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
