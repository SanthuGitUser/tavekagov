"""
Morning check that last night's sync ran and every live feed is healthy.

The nightly sync runs on an Oracle Cloud VM (docs/GITHUB_ACTIONS.md) and records a
`last_sync_at` for each job in last-sync.json only when that job succeeds. If the VM
is down, a scraper fails, or the push never arrives, those timestamps stop moving.
This script, run by .github/workflows/sync-alert.yml every morning, reports:

  * missed  - a nightly job has not succeeded since before last night's run
  * health  - sync_health.py marks a live feed stale or empty (recomputed for today)

It prints a Markdown report and exits 1 when anything is wrong, 0 otherwise.

  python Sync-Config/check_sync_alerts.py
  python Sync-Config/check_sync_alerts.py --report alert.md
"""

from __future__ import annotations

import argparse
import sys
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

from sync_health import refresh_sync_health, unhealthy_jobs
from sync_state import (
    JOB_DIPR_PRESS_RELEASES,
    JOB_DISTRICT_INCOME,
    JOB_DISTRICT_INFLATION,
    JOB_DISTRICTS,
    JOB_DVAC_PRESS_RELEASES,
    JOB_GOV_PRESS_RELEASE_IMAGES,
    JOB_MINISTERS,
    JOB_MOSPI_STATS,
    JOB_RBI_STATE_FINANCES,
    kolkata_now,
)

# Jobs scripts/sync-all.ps1 runs every night (23:00 IST). The check runs at 07:00 IST,
# about 8 hours after a good run, so 26 hours means last night's run did not succeed.
NIGHTLY_JOBS = (
    JOB_DIPR_PRESS_RELEASES,
    JOB_GOV_PRESS_RELEASE_IMAGES,
    JOB_DVAC_PRESS_RELEASES,
    JOB_DISTRICTS,
    JOB_DISTRICT_INCOME,
    JOB_DISTRICT_INFLATION,
    JOB_RBI_STATE_FINANCES,
    JOB_MINISTERS,
)
NIGHTLY_MAX_AGE = timedelta(hours=26)
# MoSPI skips itself for 28 days after a run; allow a week's grace.
MONTHLY_JOBS = (JOB_MOSPI_STATS,)
MONTHLY_MAX_AGE = timedelta(days=35)


def missed_jobs(jobs: dict[str, Any], now: datetime) -> dict[str, str]:
    """{job: reason} for scheduled jobs whose last success is too old or missing."""
    problems: dict[str, str] = {}
    for keys, max_age in ((NIGHTLY_JOBS, NIGHTLY_MAX_AGE), (MONTHLY_JOBS, MONTHLY_MAX_AGE)):
        for key in keys:
            raw = (jobs.get(key) or {}).get("last_sync_at")
            if not raw:
                problems[key] = "has never synced"
                continue
            try:
                last = datetime.fromisoformat(str(raw))
            except ValueError:
                problems[key] = f"has an unreadable last_sync_at ({raw})"
                continue
            age = now - last
            if age > max_age:
                hours = int(age.total_seconds() // 3600)
                when = f"{hours} hours" if hours < 72 else f"{hours // 24} days"
                problems[key] = f"last succeeded {when} ago ({last:%d %b %Y %H:%M} IST)"
    return problems


def quality_problems(jobs: dict[str, Any]) -> tuple[dict[str, str], list[str]]:
    """Problems in the DIPR press releases (TN-DIPR-Press-Release/dipr_quality.py), and notes.

    Two or more recent weekdays without a single release, or a release saved twice, is
    a problem. Gaps in the P.R. numbers that the nightly re-fetch could not fill are
    releases the portal does not serve; they are noted, not raised.
    """
    entry = jobs.get("dipr_press_releases")
    quality = entry.get("quality") if isinstance(entry, dict) else None
    if not isinstance(quality, dict):
        return {}, []
    problems: dict[str, str] = {}
    empty = quality.get("recent_empty_weekdays") or []
    if len(empty) >= 2:
        problems["dipr_press_releases"] = f"has no releases on {len(empty)} recent weekdays ({', '.join(empty)})"
    dupes = quality.get("duplicates") or 0
    if dupes:
        problems["dipr_press_releases (duplicates)"] = f"has {dupes} release(s) saved more than once"
    notes = []
    missing = quality.get("recent_missing_numbers") or []
    if missing:
        numbers = ", ".join(str(n) for n in missing)
        notes.append(f"DIPR P.R. numbers {numbers} are not on the portal (likely withdrawn or skipped).")
    return problems, notes


def seat_problems() -> tuple[dict[str, str], list[str]]:
    """Seats where Wikipedia disagrees with us: a death, a resignation, a bye-election.

    If Wikipedia can't be read, that is a note: it isn't a fault in our data.
    """
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "TN-Constituencies"))
    try:
        import check_wikipedia

        found = check_wikipedia.check()
    except Exception as exc:  # the rest of the report must still go out
        return {}, [f"Seats could not be compared with Wikipedia ({exc.__class__.__name__}: {exc})."]
    if not found:
        return {}, []
    steps = "Check the news, then update TN-Constituencies/vacancies.csv and run build_constituencies.py"
    return {"constituencies": f"differs from Wikipedia: {'; '.join(found)}. {steps}"}, []


def build_report(
    missed: dict[str, str],
    unhealthy: dict[str, str],
    now: datetime,
    quality: dict[str, str] | None = None,
    notes: list[str] | None = None,
) -> str:
    quality = quality or {}
    lines = [f"Sync check at {now:%d %b %Y %H:%M} IST."]
    if not missed and not unhealthy and not quality:
        lines.append("")
        lines.append("All live feeds synced last night and are healthy.")
        if notes:
            lines += ["", *[f"Note: {n}" for n in notes]]
        return "\n".join(lines)
    if missed:
        lines += ["", "**Missed syncs**", ""]
        lines += [f"- `{key}` {reason}" for key, reason in sorted(missed.items())]
    if unhealthy:
        lines += ["", "**Unhealthy feeds** (from `sync_health.py`)", ""]
        lines += [f"- `{key}` is {status}" for key, status in sorted(unhealthy.items())]
    if quality:
        lines += ["", "**Data quality**", ""]
        lines += [f"- `{key}` {reason}" for key, reason in sorted(quality.items())]
    if notes:
        lines += ["", *[f"Note: {n}" for n in notes]]
    lines += [
        "",
        "**What to check**",
        "",
        "- On the VM: `tail -100 ~/tavekagov/logs/sync-cron.log` (each failing scraper is listed at the end)",
        "- Portals reachable: `cd ~/tavekagov && .venv/bin/python Sync-Config/check_reachable.py`",
        "- Run again by hand: `cd ~/tavekagov && ~/.local/bin/pwsh scripts/sync-all.ps1 -SkipInstall -Stage -Commit -Push`",
        "",
        "See docs/GITHUB_ACTIONS.md, *Data sync (nightly on an Oracle Cloud VM)*. "
        "This issue closes itself on the first morning everything is healthy again.",
    ]
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--report", type=Path, help="Also write the Markdown report to this file")
    args = parser.parse_args()

    now = kolkata_now()
    # Recomputes health for today without touching git: the file is rewritten in the
    # CI checkout only, which is thrown away.
    _, jobs = refresh_sync_health()
    missed = missed_jobs(jobs, now)
    unhealthy = unhealthy_jobs(jobs)
    quality, notes = quality_problems(jobs)
    seats, seat_notes = seat_problems()
    quality |= seats
    notes += seat_notes
    report = build_report(missed, unhealthy, now, quality, notes)

    print(report)
    if args.report:
        args.report.write_text(report + "\n", encoding="utf-8")
    return 1 if missed or unhealthy or quality else 0


if __name__ == "__main__":
    raise SystemExit(main())
