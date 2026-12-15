"""The per-run baseline behind the home page's "What's new" panel."""

from __future__ import annotations

import json
from datetime import date
from pathlib import Path

import pytest

import sync_health
import sync_state


@pytest.fixture()
def state_file(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    path = tmp_path / "last-sync.json"
    monkeypatch.setattr(sync_state, "_STATE_PATH", path)
    return path


def _jobs(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))["jobs"]


def test_record_keeps_last_runs_count_and_month(state_file: Path) -> None:
    state_file.write_text(
        json.dumps({"jobs": {"inflation": {"last_item_count": 30, "latest_month": "2026-04"}}}), encoding="utf-8"
    )
    sync_state.record_sync("inflation", extra={"latest_month": "2026-05"})
    entry = _jobs(state_file)["inflation"]
    assert entry["previous_item_count"] == 30
    assert entry["previous_latest_month"] == "2026-04"
    assert entry["latest_month"] == "2026-05"


def test_two_runs_before_a_health_refresh_keep_the_first_baseline(state_file: Path) -> None:
    state_file.write_text(json.dumps({"jobs": {"dipr": {"last_item_count": 100}}}), encoding="utf-8")
    sync_state.record_date_range_sync("dipr", synced_through=date(2026, 12, 14))
    sync_state.record_date_range_sync("dipr", synced_through=date(2026, 12, 15))
    assert _jobs(state_file)["dipr"]["previous_item_count"] == 100


def test_first_run_has_no_baseline(state_file: Path) -> None:
    sync_state.record_sync("new_job")
    assert "previous_item_count" not in _jobs(state_file)["new_job"]


def test_health_counts_items_added_since_the_baseline() -> None:
    jobs = {"dipr": {"previous_item_count": 100}}
    sync_health._merge_job_health(jobs, "dipr", item_count=103)
    assert jobs["dipr"]["last_added"] == 3
    sync_health._merge_job_health(jobs, "dipr", item_count=103)
    assert jobs["dipr"]["last_added"] == 3  # a second refresh does not reset it


def test_health_never_reports_negative_additions() -> None:
    jobs = {"dipr": {"previous_item_count": 100}}
    sync_health._merge_job_health(jobs, "dipr", item_count=90)
    assert jobs["dipr"]["last_added"] == 0


def test_health_without_baseline_reports_nothing() -> None:
    jobs = {"dipr": {}}
    sync_health._merge_job_health(jobs, "dipr", item_count=90)
    assert "last_added" not in jobs["dipr"]
