"""Tests for Sync-Config/check_new_editions.py."""

from __future__ import annotations

import check_new_editions as cne

RBI_HTML = """
<a>State Finances: A Study of Budgets of 2024-25</a>
<a>State Finances : A Study of Budgets of 2025-26</a>
"""
DES_HTML = "<td>District Income Estimates - 2011-12 to 2023-24((Provisional) - Tamil Nadu</td>"


def test_rbi_up_to_date_when_edition_follows_the_budget_year():
    assert cne.latest_rbi_budget_year(RBI_HTML) == 2025
    assert cne.rbi_notice(RBI_HTML, "2026-01") is None


def test_rbi_new_study_is_reported():
    notice = cne.rbi_notice(RBI_HTML + "<a>State Finances: A Study of Budgets of 2026-27</a>", "2026-01")
    assert notice and "2026-27" in notice and "TN-RBI-State-Finances/raw" in notice


def test_des_income_newer_year_is_reported():
    assert cne.des_notice(DES_HTML, "2023-24") is None
    newer = DES_HTML.replace("2023-24", "2024-25")
    assert "raw/2024-25/" in cne.des_notice(newer, "2023-24")


def test_newer_citizen_budget_is_reported():
    html = '<a href="/x/CITIZEN-BUDGET-2026-27-ENGLISH.pdf">Guide</a>'
    assert cne.budget_notice(html, "2026-27") is None
    assert "raw/2027-28/" in cne.budget_notice(html + '<a href="CITIZEN-BUDGET-2027-28-ENGLISH.pdf">', "2026-27")


def test_pages_without_listings_give_no_notice():
    assert cne.budget_notice("<html></html>", "2026-27") is None
    assert cne.rbi_notice("<html></html>", "2026-01") is None
    assert cne.des_notice("<html></html>", "2023-24") is None
