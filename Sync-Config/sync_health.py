"""
Refresh sync job health metadata in Sync-Config/last-sync.json from on-disk JSON outputs.

Run after sync-all.ps1 or on a schedule to surface item counts and stale-feed warnings.
"""

from __future__ import annotations

import argparse
import copy
import json
from datetime import date, timedelta
from pathlib import Path
from typing import Any

from sync_state import (
    JOB_CONSTITUENCIES,
    JOB_DEPARTMENTS,
    JOB_DISTRICT_INCOME,
    JOB_DISTRICT_INFLATION,
    JOB_DIPR_PRESS_RELEASES,
    JOB_DISTRICTS,
    JOB_DVAC_PRESS_RELEASES,
    JOB_FINANCE_NOTIFICATIONS,
    JOB_GOVERNMENT_ORDERS,
    JOB_GOV_PRESS_RELEASE_IMAGES,
    JOB_GOVT_SCHEMES,
    JOB_IAS_TRANSFERS_POSTINGS,
    JOB_MINISTERS,
    JOB_MOSPI_STATS,
    JOB_RBI_STATE_FINANCES,
    JOB_NEWS,
    JOB_TVA_MAGAZINE,
    find_latest_iso_json_date,
    kolkata_now,
    kolkata_today,
    load_sync_state,
    save_sync_state,
)

_REPO_ROOT = Path(__file__).resolve().parent.parent
# Feeds that publish irregularly (weeks can pass with nothing new).
_IRREGULAR_FEED_STALE_DAYS = 14
# Monthly feeds: synced every 28 days, so allow a missed month before calling them stale.
_MONTHLY_FEED_STALE_DAYS = 45
# RBI's State Finances study comes out once a year (usually Dec-Feb); warn after about 13 months.
_ANNUAL_EDITION_STALE_DAYS = 400
# DES district inflation: published a few months after the latest month it covers; warn when
# the newest month is more than about 8 months old.
_DISTRICT_INFLATION_STALE_DAYS = 240
_MOSPI_DATASETS = ("nas", "cpi", "asi", "plfs", "udise", "aishe", "hces", "nfhs", "mnre")
_ISO_JSON_RE = __import__("re").compile(r"(?P<y>\d{4})-(?P<m>\d{2})-(?P<d>\d{2})\.json$")


def _read_json(path: Path) -> dict[str, Any] | None:
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return None
    return payload if isinstance(payload, dict) else None


def _count_daily_items(output_dir: Path, list_keys: tuple[str, ...]) -> int:
    if not output_dir.is_dir():
        return 0
    total = 0
    for path in output_dir.glob("*.json"):
        if not _ISO_JSON_RE.match(path.name):
            continue
        payload = _read_json(path)
        if not payload:
            continue
        for key in list_keys:
            value = payload.get(key)
            if isinstance(value, list):
                total += len(value)
                break
            nested = payload.get("response")
            if isinstance(nested, dict):
                data = nested.get("data")
                if isinstance(data, list):
                    total += len(data)
                    break
    return total


def _count_news_articles(output_dir: Path) -> int:
    if not output_dir.is_dir():
        return 0
    total = 0
    for path in output_dir.glob("*.json"):
        if not _ISO_JSON_RE.match(path.name):
            continue
        payload = _read_json(path)
        if not payload:
            continue
        nested = payload.get("response")
        if isinstance(nested, dict):
            results = nested.get("results")
            if isinstance(results, list):
                total += len(results)
                continue
        results = payload.get("results")
        if isinstance(results, list):
            total += len(results)
    return total


def _count_manifest_items(manifest_path: Path, list_key: str) -> int:
    payload = _read_json(manifest_path)
    if not payload:
        return 0
    items = payload.get(list_key)
    if isinstance(items, list):
        return len(items)
    count = payload.get("count")
    return int(count) if isinstance(count, int) else 0


def _count_go_orders(output_dir: Path) -> int:
    if not output_dir.is_dir():
        return 0
    total = 0
    for path in output_dir.glob("*.json"):
        if _ISO_JSON_RE.match(path.name):
            continue
        payload = _read_json(path)
        if not payload:
            continue
        orders = payload.get("orders")
        if isinstance(orders, list):
            total += len(orders)
    return total


def _health_status(*, item_count: int, synced_through: date | None, stale_days: int) -> str:
    if item_count <= 0:
        return "empty"
    if synced_through is None:
        return "ok"
    if synced_through < kolkata_today() - timedelta(days=stale_days):
        return "stale"
    return "ok"


def _merge_job_health(
    jobs: dict[str, Any],
    job_key: str,
    *,
    item_count: int,
    synced_through: date | None = None,
    warnings: list[str] | None = None,
    stale_days: int = 2,
) -> None:
    entry = jobs.get(job_key)
    if not isinstance(entry, dict):
        entry = {}
    entry["last_item_count"] = item_count
    baseline = entry.get("previous_item_count")
    if isinstance(baseline, int):
        # Items the latest run added (never negative: data_retention.py archives old files).
        entry["last_added"] = max(0, item_count - baseline)
    entry["health_status"] = _health_status(
        item_count=item_count,
        synced_through=synced_through,
        stale_days=stale_days,
    )
    if warnings:
        entry["warnings"] = warnings
    elif "warnings" in entry and not warnings:
        entry.pop("warnings", None)
    jobs[job_key] = entry


def _last_sync_date(jobs: dict[str, Any], job_key: str) -> date | None:
    """Date part of a job's last_sync_at, for feeds that have no dated output files."""
    entry = jobs.get(job_key)
    raw = entry.get("last_sync_at") if isinstance(entry, dict) else None
    if not isinstance(raw, str) or len(raw) < 10:
        return None
    try:
        return date.fromisoformat(raw[:10])
    except ValueError:
        return None


def _checkpoint_date(jobs: dict[str, Any], job_key: str, file_date: date | None) -> date | None:
    """Latest of the newest output file and the scraper's own synced_through checkpoint.

    Irregular feeds only write a file when the source publishes something, so the
    checkpoint is the better signal that the scraper itself is still running.
    """
    entry = jobs.get(job_key)
    raw = entry.get("synced_through") if isinstance(entry, dict) else None
    checkpoint: date | None = None
    if isinstance(raw, str):
        try:
            checkpoint = date.fromisoformat(raw)
        except ValueError:
            checkpoint = None
    candidates = [d for d in (file_date, checkpoint) if d is not None]
    return max(candidates) if candidates else None


def refresh_sync_health(*, stale_days: int = 2) -> tuple[Path, dict[str, Any]]:
    """Recompute job health. Returns (state path, jobs).

    data-version.json is only rewritten when job health actually changed, so a
    sync run with no new data does not produce a commit or a redeploy.
    """
    state = load_sync_state()
    jobs = state.setdefault("jobs", {})
    if not isinstance(jobs, dict):
        jobs = {}
        state["jobs"] = jobs
    jobs_before = copy.deepcopy(jobs)

    dipr_dir = _REPO_ROOT / "TN-DIPR-Press-Release" / "Response-JSON"
    dipr_through = find_latest_iso_json_date(dipr_dir)
    dipr_count = _count_daily_items(dipr_dir, ("data",))
    _merge_job_health(
        jobs,
        JOB_DIPR_PRESS_RELEASES,
        item_count=dipr_count,
        synced_through=dipr_through,
        warnings=["zero items in daily JSON"] if dipr_count == 0 else None,
        stale_days=stale_days,
    )

    gov_pr_dir = _REPO_ROOT / "TN-GOV-Press-Release" / "Response-JSON"
    _merge_job_health(
        jobs,
        JOB_GOV_PRESS_RELEASE_IMAGES,
        item_count=_count_daily_items(gov_pr_dir, ("releases",)),
        synced_through=find_latest_iso_json_date(gov_pr_dir),
        stale_days=stale_days,
    )

    dvac_dir = _REPO_ROOT / "TN-DVAC-Press-Release" / "Response-JSON"
    _merge_job_health(
        jobs,
        JOB_DVAC_PRESS_RELEASES,
        item_count=_count_daily_items(dvac_dir, ("releases",)),
        synced_through=_checkpoint_date(
            jobs, JOB_DVAC_PRESS_RELEASES, find_latest_iso_json_date(dvac_dir)
        ),
        stale_days=max(stale_days, _IRREGULAR_FEED_STALE_DAYS),
    )

    finance_manifest = _REPO_ROOT / "TN-Finance-Notifications" / "manifests" / "notifications.json"
    _merge_job_health(
        jobs,
        JOB_FINANCE_NOTIFICATIONS,
        item_count=_count_manifest_items(finance_manifest, "items"),
    )

    go_dir = _REPO_ROOT / "TN-Government-Orders" / "Response-JSON"
    _merge_job_health(
        jobs,
        JOB_GOVERNMENT_ORDERS,
        item_count=_count_go_orders(go_dir),
    )

    ias_dir = _REPO_ROOT / "TN-IAS_Transfers-Postings" / "Response-JSON"
    _merge_job_health(
        jobs,
        JOB_IAS_TRANSFERS_POSTINGS,
        item_count=_count_daily_items(ias_dir, ("postings",)),
        synced_through=_checkpoint_date(
            jobs, JOB_IAS_TRANSFERS_POSTINGS, find_latest_iso_json_date(ias_dir)
        ),
        stale_days=max(stale_days, _IRREGULAR_FEED_STALE_DAYS),
    )

    magazine_manifest = _REPO_ROOT / "TN-TVA-Magazine" / "manifests" / "magazine.json"
    _merge_job_health(
        jobs,
        JOB_TVA_MAGAZINE,
        item_count=_count_manifest_items(magazine_manifest, "magazines"),
    )

    _merge_job_health(
        jobs,
        JOB_DEPARTMENTS,
        item_count=_count_manifest_items(
            _REPO_ROOT / "TN-GOV_Departments" / "manifests" / "tn_departments.json",
            "departments",
        ),
    )
    _merge_job_health(
        jobs,
        JOB_MINISTERS,
        item_count=_count_manifest_items(
            _REPO_ROOT / "TN-GOV_Council-Of-Ministers" / "manifests" / "tn_ministers.json",
            "ministers",
        ),
    )
    _merge_job_health(
        jobs,
        JOB_DISTRICTS,
        item_count=_count_manifest_items(
            _REPO_ROOT / "TN-GOV_Districts" / "manifests" / "tn_districts.json",
            "districts",
        ),
    )
    _merge_job_health(
        jobs,
        JOB_CONSTITUENCIES,
        item_count=_count_manifest_items(
            _REPO_ROOT / "TN-Constituencies" / "manifests" / "tn_constituencies.json",
            "constituencies",
        ),
    )
    _merge_job_health(
        jobs,
        JOB_GOVT_SCHEMES,
        item_count=_count_manifest_items(
            _REPO_ROOT / "TN-Govt-Schemes" / "manifests" / "tn_govt_schemes.json",
            "schemes",
        ),
    )

    mospi_dir = _REPO_ROOT / "TN-MoSPI-Stats" / "manifests"
    mospi_counts = {
        name: _count_manifest_items(mospi_dir / f"{name}.json", "rows") for name in _MOSPI_DATASETS
    }
    _merge_job_health(
        jobs,
        JOB_MOSPI_STATS,
        item_count=sum(mospi_counts.values()),
        synced_through=_last_sync_date(jobs, JOB_MOSPI_STATS),
        warnings=[f"{name}.json has no rows" for name, n in mospi_counts.items() if n == 0] or None,
        stale_days=max(stale_days, _MONTHLY_FEED_STALE_DAYS),
    )

    rbi_manifest = _REPO_ROOT / "TN-RBI-State-Finances" / "manifests" / "statements.json"
    if rbi_manifest.exists():
        rbi_edition: date | None = None
        try:
            rbi_payload = json.loads(rbi_manifest.read_text(encoding="utf-8"))
            year, month = str(rbi_payload.get("edition", "")).split("-")
            rbi_edition = date(int(year), int(month), 1)
        except (OSError, ValueError, AttributeError):
            rbi_payload = {}
        _merge_job_health(
            jobs,
            JOB_RBI_STATE_FINANCES,
            item_count=int(rbi_payload.get("row_count") or 0) if isinstance(rbi_payload, dict) else 0,
            synced_through=rbi_edition,
            warnings=None
            if rbi_edition is not None
            else ["statements.json has no edition; save the new RBI files into raw/<YYYY-MM>/ and rerun"],
            stale_days=_ANNUAL_EDITION_STALE_DAYS,
        )

    # District income: a PDF saved by hand once a year (the data lags 1-2 years), so staleness is
    # measured from the last conversion, not from the years it covers.
    district_manifest = _REPO_ROOT / "TN-District-Income" / "manifests" / "district_income.json"
    if district_manifest.exists():
        district_payload = _read_json(district_manifest) or {}
        _merge_job_health(
            jobs,
            JOB_DISTRICT_INCOME,
            item_count=int(district_payload.get("value_count") or 0),
            synced_through=_last_sync_date(jobs, JOB_DISTRICT_INCOME),
            warnings=None
            if district_payload.get("years")
            else ["district_income.json has no years; save the DES report into raw/<YYYY-YY>/ and rerun"],
            stale_days=_ANNUAL_EDITION_STALE_DAYS,
        )

    inflation_manifest = _REPO_ROOT / "TN-District-Income" / "manifests" / "district_inflation.json"
    if inflation_manifest.exists():
        inflation_payload = _read_json(inflation_manifest) or {}
        months = inflation_payload.get("months")
        latest_month: date | None = None
        if isinstance(months, list) and months:
            try:
                year, month = str(months[-1]).split("-")
                latest_month = date(int(year), int(month), 1)
            except ValueError:
                latest_month = None
        _merge_job_health(
            jobs,
            JOB_DISTRICT_INFLATION,
            item_count=len(inflation_payload.get("districts") or []),
            synced_through=latest_month,
            warnings=None
            if latest_month is not None
            else ["district_inflation.json has no months; rerun TN-District-Income/tn_district_inflation.py"],
            stale_days=_DISTRICT_INFLATION_STALE_DAYS,
        )

    news_dir = _REPO_ROOT / "TN-News" / "Response-JSON"
    news_count = _count_news_articles(news_dir)
    _merge_job_health(
        jobs,
        JOB_NEWS,
        item_count=news_count,
        synced_through=find_latest_iso_json_date(news_dir),
        stale_days=stale_days,
    )

    if jobs == jobs_before and state.get("health_refreshed_at"):
        return save_sync_state(state), jobs

    state["health_refreshed_at"] = kolkata_today().isoformat()
    version_path = _REPO_ROOT / "Sync-Config" / "data-version.json"
    version_path.write_text(
        json.dumps(
            {
                "version": kolkata_now().isoformat(timespec="seconds"),
                "health_refreshed_at": state["health_refreshed_at"],
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    return save_sync_state(state), jobs


# Feeds whose sync is paused (scripts/sync-all.ps1 skips them unless -IncludePaused).
# They are expected to go stale, so they don't count as failures. Remove a job here
# when its section is brought back (see web/src/lib/pausedSections.ts).
PAUSED_JOBS: frozenset[str] = frozenset(
    {
        JOB_NEWS,
        JOB_FINANCE_NOTIFICATIONS,
        JOB_GOVERNMENT_ORDERS,
        JOB_IAS_TRANSFERS_POSTINGS,
        JOB_TVA_MAGAZINE,
        JOB_GOVT_SCHEMES,
    }
)


def unhealthy_jobs(jobs: dict[str, Any]) -> dict[str, str]:
    """Jobs whose health_status is stale or empty, as {job: status}. Paused jobs are ignored."""
    return {
        key: str(entry.get("health_status"))
        for key, entry in jobs.items()
        if key not in PAUSED_JOBS
        and isinstance(entry, dict)
        and entry.get("health_status") in ("stale", "empty")
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Refresh sync health metadata in last-sync.json")
    parser.add_argument(
        "--stale-days",
        type=int,
        default=2,
        help="Mark date-range jobs stale if synced_through is older than this many days",
    )
    parser.add_argument(
        "--fail-on-stale",
        action="store_true",
        help="Exit with code 2 if any job is stale or empty (for CI alerts)",
    )
    args = parser.parse_args()
    path, jobs = refresh_sync_health(stale_days=max(0, args.stale_days))
    print(f"Updated sync health in {path}")

    bad = unhealthy_jobs(jobs)
    for key, status in sorted(bad.items()):
        print(f"UNHEALTHY: {key} is {status}")
    if bad and args.fail_on_stale:
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
