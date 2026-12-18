"""
Check whether a newer edition of a hand-downloaded source is out, and say what to download.

Two sources can't be fetched automatically and are saved by hand once a year:
  - RBI "State Finances: A Study of Budgets" (TN-RBI-State-Finances/raw/<YYYY-MM>/), because
    RBI's file server blocks scripts; the publication page itself can be read.
  - DES "District Income Estimates" (TN-District-Income/raw/<YYYY-YY>/), a Google Drive link.

This script reads both listing pages, compares the newest edition listed with the one already
converted, and prints a "NEW EDITION" notice with the steps when they differ. It never fails the
sync: if a page can't be reached it says so and moves on. Run by scripts/sync-all.ps1.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

_SYNC_CONFIG = Path(__file__).resolve().parent
if str(_SYNC_CONFIG) not in sys.path:
    sys.path.insert(0, str(_SYNC_CONFIG))

from http_client import build_retry_session  # noqa: E402

CHECK_TIMEOUT = (15, 30)

REPO_ROOT = _SYNC_CONFIG.parent
RBI_PAGE = "https://www.rbi.org.in/Scripts/AnnualPublications.aspx?head=State%20Finances%20:%20A%20Study%20of%20Budgets"
DES_PAGE = "https://des.tn.gov.in/node/346"
BUDGET_PAGE = "https://financedept.tn.gov.in/en/"
CITIZEN_BUDGET_RE = re.compile(r"CITIZEN[-_]BUDGET[-_](\d{4}-\d{2})", re.I)
RBI_TITLE_RE = re.compile(r"State\s+Finances\s*:\s*A\s+Study\s+of\s+Budgets\s+of\s+(\d{4})-(\d{2})", re.I)
DES_INCOME_RE = re.compile(r"District\s+Income\s+Estimates\s*-\s*\d{4}-\d{2}\s+to\s+(\d{4}-\d{2})", re.I)


def latest_rbi_budget_year(page_html: str) -> int | None:
    """First year of the newest "Study of Budgets of YYYY-YY" listed (2025 for 2025-26)."""
    years = [int(y) for y, _ in RBI_TITLE_RE.findall(page_html)]
    return max(years) if years else None


def latest_des_income_year(page_html: str) -> str | None:
    """Newest year covered by a District Income Estimates report listed ("2023-24")."""
    years = DES_INCOME_RE.findall(page_html)
    return max(years) if years else None


def rbi_notice(page_html: str, converted_edition: str | None) -> str | None:
    """The study of YYYY-YY budgets comes out around January of YYYY+1, the edition month we save."""
    budget_year = latest_rbi_budget_year(page_html)
    if budget_year is None:
        return None
    have_year = int(converted_edition[:4]) if converted_edition else 0
    if budget_year + 1 <= have_year:
        return None
    return (
        f"RBI State Finances: the study of {budget_year}-{(budget_year + 1) % 100:02d} budgets is out "
        f"(converted edition: {converted_edition or 'none'}). Download its statement (NN_ST*.xlsx) and "
        f"appendix files from {RBI_PAGE} into TN-RBI-State-Finances/raw/<YYYY-MM>/ "
        "(see TN-RBI-State-Finances/README.md)."
    )


def des_notice(page_html: str, converted_year: str | None) -> str | None:
    listed = latest_des_income_year(page_html)
    if listed is None or (converted_year and listed <= converted_year):
        return None
    return (
        f"District income: DES lists estimates up to {listed} (converted: {converted_year or 'none'}). "
        f"Download the PDF linked from {DES_PAGE} into TN-District-Income/raw/{listed}/ "
        "(see TN-District-Income/README.md)."
    )


def latest_citizen_budget_year(page_html: str) -> str | None:
    """"2026-27" from the newest CITIZEN-BUDGET-2026-27-ENGLISH.pdf style link."""
    return max(CITIZEN_BUDGET_RE.findall(page_html), default=None)


def budget_notice(page_html: str, entered_year: str | None) -> str | None:
    listed = latest_citizen_budget_year(page_html)
    if listed is None or (entered_year and listed <= entered_year):
        return None
    return (
        f"State budget: the Finance Department lists the {listed} Citizen's Guide "
        f"(entered: {entered_year or 'none'}). Enter its figures from {BUDGET_PAGE} "
        f"in TN-Budget/raw/{listed}/ (see TN-Budget/README.md)."
    )


def _read_json(path: Path) -> dict:
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return payload if isinstance(payload, dict) else {}


def main() -> int:
    rbi_edition = _read_json(REPO_ROOT / "TN-RBI-State-Finances" / "manifests" / "statements.json").get("edition")
    income_years = _read_json(REPO_ROOT / "TN-District-Income" / "manifests" / "district_income.json").get("years") or []
    budget_year = _read_json(REPO_ROOT / "TN-Budget" / "manifests" / "budget.json").get("year")
    # Short timeouts and one retry: a notice is nice to have and must not slow the sync down.
    session = build_retry_session(headers={"User-Agent": "tavekagov-sync (open data)"}, total_retries=1, backoff_factor=1)
    checks = (
        ("RBI State Finances", RBI_PAGE, lambda html: rbi_notice(html, rbi_edition)),
        ("DES District Income", DES_PAGE, lambda html: des_notice(html, income_years[-1] if income_years else None)),
        ("State budget", BUDGET_PAGE, lambda html: budget_notice(html, budget_year)),
    )
    for name, url, notice_for in checks:
        try:
            resp = session.get(url, timeout=CHECK_TIMEOUT)
            resp.raise_for_status()
        except Exception as exc:  # a down site shouldn't stop the sync
            print(f"Edition check: {name} page not reachable ({exc.__class__.__name__}); skipped")
            continue
        notice = notice_for(resp.text)
        print(f"NEW EDITION: {notice}" if notice else f"Edition check: {name} is up to date")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
