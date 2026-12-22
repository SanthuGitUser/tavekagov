"""
Quality checks on the saved DIPR press releases.

DIPR numbers its releases in one running series ("DIPR-P.R.No.507"), so a number
missing between two we hold is a release the portal published that we do not have,
usually one uploaded after the nightly sync had already fetched that day. Also
reported: weekdays with no releases at all, and the same release saved twice.

The nightly sync re-fetches recent days (LOOKBACK_DAYS), so a gap that is still open
in that window means the portal no longer serves the release for its date; the
morning alert (Sync-Config/check_sync_alerts.py) raises it.
"""

from __future__ import annotations

import json
import re
from collections import defaultdict
from collections.abc import Iterable
from datetime import date, timedelta
from pathlib import Path
from typing import Any

# Days the nightly sync fetches again to pick up late uploads.
LOOKBACK_DAYS = 14

_NUMBER = re.compile(r"DIPR\s*[-.]?\s*P\.?\s*R\.?\s*No\.?\s*[:\-]?\s*(\d+)", re.IGNORECASE)


def release_number(press_name: str | None) -> int | None:
    """The DIPR series number in a release name, or None for other series (TNLA, ...)."""
    match = _NUMBER.search(press_name or "")
    return int(match.group(1)) if match else None


def load_days(output_dir: Path) -> dict[date, list[dict[str, Any]]]:
    days: dict[date, list[dict[str, Any]]] = {}
    for path in sorted(output_dir.glob("????-??-??.json")):
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
            day = date.fromisoformat(path.stem)
        except (OSError, ValueError, json.JSONDecodeError):
            continue
        data = (payload.get("response") or {}).get("data")
        days[day] = data if isinstance(data, list) else []
    return days


def number_gaps(days: dict[date, list[dict[str, Any]]]) -> list[dict[str, Any]]:
    """Missing DIPR numbers, each with the dates of the nearest numbers held either side."""
    seen: dict[int, date] = {}
    for day, items in days.items():
        for item in items:
            number = release_number(item.get("press_name"))
            if number is not None:
                seen[number] = min(seen.get(number, day), day)
    if not seen:
        return []
    numbers = sorted(seen)
    gaps = []
    for low, high in zip(numbers, numbers[1:]):
        for missing in range(low + 1, high):
            gaps.append({"number": missing, "after": seen[low].isoformat(), "before": seen[high].isoformat()})
    return gaps


def empty_weekdays(days: dict[date, list[dict[str, Any]]], until: date) -> list[str]:
    """Weekdays (Mon-Sat) from the first saved day to `until` with no releases saved."""
    if not days:
        return []
    start = min(days)
    out = []
    current = start
    while current <= until:
        if current.weekday() != 6 and not days.get(current):
            out.append(current.isoformat())
        current += timedelta(days=1)
    return out


def duplicates(days: dict[date, list[dict[str, Any]]]) -> list[dict[str, Any]]:
    """Releases saved more than once: the same id on two days, or one file under two ids."""
    ids: dict[str, list[str]] = defaultdict(list)
    files: dict[str, set[str]] = defaultdict(set)
    for day, items in days.items():
        for item in items:
            item_id = str(item.get("id") or "").strip()
            if item_id:
                ids[item_id].append(day.isoformat())
            name = str(item.get("press_file_name") or "").strip().lower()
            if name and item_id:
                files[name].add(item_id)
    found = [{"by": "id", "value": k, "dates": sorted(v)} for k, v in sorted(ids.items()) if len(v) > 1]
    found += [{"by": "file", "value": k, "ids": sorted(v)} for k, v in sorted(files.items()) if len(v) > 1]
    return found


def _recent(values: Iterable[str], since: date) -> list[str]:
    return [v for v in values if v >= since.isoformat()]


def quality_report(output_dir: Path, today: date) -> dict[str, Any]:
    """Summary stored with the DIPR job in last-sync.json (see check_sync_alerts.py)."""
    days = load_days(output_dir)
    since = today - timedelta(days=LOOKBACK_DAYS)
    gaps = number_gaps(days)
    recent_gaps = [g for g in gaps if g["before"] >= since.isoformat()]
    empty = empty_weekdays(days, today - timedelta(days=1))
    return {
        "checked_through": today.isoformat(),
        "missing_numbers": len(gaps),
        "recent_missing_numbers": [g["number"] for g in recent_gaps],
        "recent_empty_weekdays": _recent(empty, since),
        "duplicates": len(duplicates(days)),
    }
