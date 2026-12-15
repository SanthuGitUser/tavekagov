from datetime import datetime, timedelta, timezone

from check_sync_alerts import NIGHTLY_JOBS, build_report, missed_jobs
from sync_state import JOB_DIPR_PRESS_RELEASES, JOB_MOSPI_STATS

IST = timezone(timedelta(hours=5, minutes=30))
# The morning check: 16 Dec 2026, 07:00 IST.
NOW = datetime(2026, 12, 16, 7, 0, tzinfo=IST)


def _jobs(nightly_at: str, mospi_at: str = "2026-12-12T11:35:00+05:30") -> dict:
    jobs = {key: {"last_sync_at": nightly_at} for key in NIGHTLY_JOBS}
    jobs[JOB_MOSPI_STATS] = {"last_sync_at": mospi_at}
    return jobs


def test_last_nights_run_is_fine() -> None:
    assert missed_jobs(_jobs("2026-12-15T23:20:00+05:30"), NOW) == {}


def test_a_missed_night_is_reported() -> None:
    missed = missed_jobs(_jobs("2026-12-14T23:20:00+05:30"), NOW)
    assert set(missed) == set(NIGHTLY_JOBS)
    assert "31 hours" in missed[JOB_DIPR_PRESS_RELEASES]


def test_one_failed_scraper_is_reported_alone() -> None:
    jobs = _jobs("2026-12-15T23:20:00+05:30")
    jobs[JOB_DIPR_PRESS_RELEASES]["last_sync_at"] = "2026-12-12T23:20:00+05:30"
    missed = missed_jobs(jobs, NOW)
    assert list(missed) == [JOB_DIPR_PRESS_RELEASES]
    assert "3 days" in missed[JOB_DIPR_PRESS_RELEASES]


def test_monthly_job_gets_35_days() -> None:
    nightly = "2026-12-15T23:20:00+05:30"
    assert missed_jobs(_jobs(nightly, mospi_at="2026-11-20T10:00:00+05:30"), NOW) == {}
    assert JOB_MOSPI_STATS in missed_jobs(_jobs(nightly, mospi_at="2026-11-01T10:00:00+05:30"), NOW)


def test_missing_and_unreadable_timestamps() -> None:
    jobs = _jobs("2026-12-15T23:20:00+05:30")
    del jobs[JOB_DIPR_PRESS_RELEASES]["last_sync_at"]
    jobs[JOB_MOSPI_STATS]["last_sync_at"] = "yesterday"
    missed = missed_jobs(jobs, NOW)
    assert missed[JOB_DIPR_PRESS_RELEASES] == "has never synced"
    assert "unreadable" in missed[JOB_MOSPI_STATS]


def test_report() -> None:
    ok = build_report({}, {}, NOW)
    assert "All live feeds synced" in ok
    bad = build_report({"dvac_press_releases": "last succeeded 31 hours ago"}, {"districts": "empty"}, NOW)
    assert "**Missed syncs**" in bad and "`dvac_press_releases`" in bad
    assert "**Unhealthy feeds**" in bad and "`districts` is empty" in bad
    assert "sync-cron.log" in bad


def test_dipr_quality_problems_and_notes() -> None:
    from check_sync_alerts import quality_problems

    ok = {"dipr_press_releases": {"quality": {"recent_empty_weekdays": ["2026-12-14"], "duplicates": 0}}}
    assert quality_problems(ok) == ({}, [])
    bad = {
        "dipr_press_releases": {
            "quality": {
                "recent_empty_weekdays": ["2026-12-14", "2026-12-15"],
                "duplicates": 2,
                "recent_missing_numbers": [1183],
            }
        }
    }
    problems, notes = quality_problems(bad)
    assert set(problems) == {"dipr_press_releases", "dipr_press_releases (duplicates)"}
    assert "1183" in notes[0]
    report = build_report({}, {}, NOW, problems, notes)
    assert "**Data quality**" in report and "Note: DIPR" in report
    assert quality_problems({}) == ({}, [])
