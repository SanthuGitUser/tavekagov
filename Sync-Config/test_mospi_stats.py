"""Tests for TN-MoSPI-Stats/tn_mospi_stats_sync.py (no network)."""

from __future__ import annotations

import importlib.util
import sys
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest

import sync_health
from sync_state import JOB_MOSPI_STATS, kolkata_now

_SCRIPT = Path(__file__).resolve().parent.parent / "TN-MoSPI-Stats" / "tn_mospi_stats_sync.py"
_spec = importlib.util.spec_from_file_location("tn_mospi_stats_sync", _SCRIPT)
assert _spec and _spec.loader
mospi = importlib.util.module_from_spec(_spec)
sys.modules[_spec.name] = mospi  # dataclasses look the module up here
_spec.loader.exec_module(mospi)


def _pager(pages: list[list[dict[str, Any]]], *, total_pages: bool = True):
    calls: list[dict[str, Any]] = []

    def get(path: str, params: dict[str, Any]) -> dict[str, Any]:
        calls.append(params)
        page = params["page"]
        data = pages[page - 1] if page <= len(pages) else []
        payload: dict[str, Any] = {"data": data}
        if total_pages:
            payload["meta_data"] = {"page": page, "totalPages": len(pages)}
        return payload

    return get, calls


def test_fetch_all_follows_total_pages() -> None:
    get, calls = _pager([[{"a": 1}], [{"a": 2}], [{"a": 3}]])
    assert mospi.fetch_all(get, "x", {"q": 1}) == [{"a": 1}, {"a": 2}, {"a": 3}]
    assert [c["page"] for c in calls] == [1, 2, 3]
    assert all(c["limit"] == mospi.PAGE_SIZE and c["q"] == 1 for c in calls)


def test_fetch_all_stops_on_short_page_without_meta() -> None:
    get, calls = _pager([[{"a": 1}] * mospi.PAGE_SIZE, [{"a": 2}]], total_pages=False)
    assert len(mospi.fetch_all(get, "x", {})) == mospi.PAGE_SIZE + 1
    assert len(calls) == 2


def test_fetch_all_treats_no_data_as_empty() -> None:
    def get(path: str, params: dict[str, Any]) -> dict[str, Any]:
        return {"data": [], "msg": "No Data Found", "statusCode": True}

    assert mospi.fetch_all(get, "x", {}) == []


def test_fetch_all_raises_on_api_error() -> None:
    def get(path: str, params: dict[str, Any]) -> dict[str, Any]:
        return {"error": "Missing required parameters: series"}

    with pytest.raises(mospi.MospiError, match="series"):
        mospi.fetch_all(get, "x", {})


def test_collect_cpi_keeps_division_totals_and_history() -> None:
    def get(path: str, params: dict[str, Any]) -> dict[str, Any]:
        if path == mospi.CPI_2012_PATH:
            rows = [{"baseyear": "2012", "state": "Tamil Nadu", "group": "General", "index": "208.1"}]
        elif params["division_code"] == 0:
            rows = [
                {"base_year": "2024", "state": "Tamil Nadu", "division": "CPI (General)", "group": None},
                {"base_year": "2024", "state": "Kerala", "division": "CPI (General)", "group": None},
            ]
        else:
            rows = [{"base_year": "2024", "state": "Tamil Nadu", "division": "Food", "group": "Food"}]
        return {"data": rows, "meta_data": {"totalPages": 1}}

    rows = mospi.collect(get, mospi.DATASETS["cpi"])
    assert rows == [
        {"base_year": "2024", "state": "Tamil Nadu", "division": "CPI (General)", "group": None},
        {"base_year": "2012", "state": "Tamil Nadu", "group": "General", "index": "208.1"},
    ]


def test_collect_raises_when_no_tamil_nadu_rows() -> None:
    def get(path: str, params: dict[str, Any]) -> dict[str, Any]:
        return {"data": [{"state/UT": "All India"}], "meta_data": {"totalPages": 1}}

    with pytest.raises(mospi.MospiError, match="no Tamil Nadu rows"):
        mospi.collect(get, mospi.DATASETS["asi"])


def test_dedupe_drops_repeated_rows() -> None:
    assert mospi.dedupe([{"a": 1, "b": 2}, {"b": 2, "a": 1}, {"a": 2}]) == [{"a": 1, "b": 2}, {"a": 2}]


def test_due_for_sync(monkeypatch: pytest.MonkeyPatch) -> None:
    now = kolkata_now()
    state: dict[str, Any] = {}
    monkeypatch.setattr(mospi, "get_job_state", lambda key: state)
    assert mospi.due_for_sync(28, now)
    state["last_sync_at"] = (now - timedelta(days=3)).isoformat()
    assert not mospi.due_for_sync(28, now)
    state["last_sync_at"] = (now - timedelta(days=30)).isoformat()
    assert mospi.due_for_sync(28, now)
    state["last_sync_at"] = "not a date"
    assert mospi.due_for_sync(28, now)


def test_last_sync_date() -> None:
    jobs = {JOB_MOSPI_STATS: {"last_sync_at": "2026-12-12T11:31:00+05:30"}}
    assert sync_health._last_sync_date(jobs, JOB_MOSPI_STATS) == date(2026, 12, 12)
    assert sync_health._last_sync_date({}, JOB_MOSPI_STATS) is None


def test_monthly_feed_is_not_stale_within_45_days() -> None:
    recent = datetime.now().date() - timedelta(days=40)
    assert (
        sync_health._health_status(item_count=10, synced_through=recent, stale_days=sync_health._MONTHLY_FEED_STALE_DAYS)
        == "ok"
    )
