"""Parser fixture tests: saved HTML -> expected JSON, no network required.

These tests guard against silent parser breakage when TN government
sites change their HTML layout. Each fixture is a hand-written snippet
that matches the scraper's regex exactly.
"""

from __future__ import annotations

import importlib
import sys
from pathlib import Path

import pytest

_REPO_ROOT = Path(__file__).resolve().parent.parent.parent
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))

# Make Sync-Config importable for http_client / sync_state used by scraper modules.
_SYNC_CONFIG = _REPO_ROOT / "Sync-Config"
if str(_SYNC_CONFIG) not in sys.path:
    sys.path.insert(0, str(_SYNC_CONFIG))

# IAS transfers scraper imports tn_ias_transfer_pdf_parse from its own folder.
_IAS_DIR = _REPO_ROOT / "TN-IAS_Transfers-Postings"
if str(_IAS_DIR) not in sys.path:
    sys.path.insert(0, str(_IAS_DIR))

FIXTURES = Path(__file__).parent / "fixtures"


def _load_module(dotted_path: str):
    """Import a scraper module whose directory name contains hyphens."""
    return importlib.import_module(dotted_path)


# ---------------------------------------------------------------------------
# DVAC press-release parser
# ---------------------------------------------------------------------------

_dvac_mod = _load_module("TN-DVAC-Press-Release.tn_dvac_press_release_sync")
parse_press_release_links = _dvac_mod.parse_press_release_links


def test_dvac_parser_extracts_releases():
    html = (FIXTURES / "dvac_sample.html").read_text(encoding="utf-8")
    releases = parse_press_release_links(html, base_url="https://www.dvac.tn.gov.in/")

    assert len(releases) == 2
    assert all(r.pdf_url.endswith(".pdf") for r in releases)
    assert releases[0].release_date == "2026-05-18"
    assert releases[1].release_date == "2026-05-20"
    assert "Judgement" in releases[0].title
    assert "Raid" in releases[1].title
    # Merge keys (pdf_url) must be unique.
    assert len({r.pdf_url for r in releases}) == len(releases)


def test_dvac_parser_skips_non_pdf_links():
    html = (FIXTURES / "dvac_sample.html").read_text(encoding="utf-8")
    releases = parse_press_release_links(html, base_url="https://www.dvac.tn.gov.in/")
    hrefs = {r.pdf_url for r in releases}
    assert not any("not-a-pdf.html" in h for h in hrefs)


# ---------------------------------------------------------------------------
# Government Orders department-list parser
# ---------------------------------------------------------------------------

_go_mod = _load_module("TN-Government-Orders.tn_government_orders_sync")
fetch_departments = _go_mod.fetch_departments
parse_government_orders = _go_mod.parse_government_orders


class _FakeSession:
    def __init__(self, text: str):
        self.text = text

    def get(self, url, *, timeout, headers=None):
        return _FakeResponse(self.text)

    def raise_for_status(self):
        pass


class _FakeResponse:
    def __init__(self, text: str):
        self.text = text

    def raise_for_status(self):
        pass


def test_go_fetch_departments_extracts_links():
    html = (FIXTURES / "go_dept_list_sample.html").read_text(encoding="utf-8")
    depts = fetch_departments(_FakeSession(html), source_url="https://www.tn.gov.in/godept_list.php")

    assert len(depts) == 2
    names = {d.name for d in depts}
    assert names == {"Agriculture - Farmers Welfare Department", "Finance Department"}
    assert depts[0].dep_id_encoded == "Mg=="
    assert depts[1].dep_id_encoded == "OQ=="


def test_go_fetch_departments_raises_when_empty():
    with pytest.raises(RuntimeError, match="No departments found"):
        fetch_departments(_FakeSession("<html><body>no links here</body></html>"),
                          source_url="https://www.tn.gov.in/godept_list.php")


def test_go_parse_government_orders():
    html = (FIXTURES / "go_department_sample.html").read_text(encoding="utf-8")
    orders = parse_government_orders(html)

    assert len(orders) == 2
    assert orders[0].go_date == "28-07-2026"
    assert orders[0].go_number == "G.O.Ms.No. 152"
    assert orders[0].pdf_url == "https://cms.tn.gov.in/document/GO/152.pdf"
    assert orders[1].go_date == "15-06-2026"
    assert orders[1].go_number == "G.O.Ms.No. 101"
    assert orders[1].pdf_url == "https://cms.tn.gov.in/document/GO/101.pdf"


# ---------------------------------------------------------------------------
# IAS transfers & postings parser
# ---------------------------------------------------------------------------

_ias_mod = _load_module("TN-IAS_Transfers-Postings.tn_transfers_postings_sync")
parse_transfer_postings = _ias_mod.parse_transfer_postings


def test_ias_parser_extracts_postings():
    html = (FIXTURES / "ias_transfer_sample.html").read_text(encoding="utf-8")
    postings = parse_transfer_postings(html, base_url="https://tnsectdemo.tn.gov.in/ias/")

    assert len(postings) == 2
    assert postings[0].serial_number == 1
    assert postings[0].go_date == "16-06-2026"
    assert postings[0].pdf_url == "https://tnsectdemo.tn.gov.in/ias/Files/xfer/16-06-2026-GO-Rt-No-2127.pdf"
    assert postings[0].subject == "IAS TRANSFER AND POSTING"
    assert postings[1].serial_number == 2
    assert postings[1].go_date == "20-06-2026"
    # Merge keys (pdf_url) must be unique.
    assert len({p.pdf_url for p in postings}) == len(postings)


# ---------------------------------------------------------------------------
# GO press release images parser
# ---------------------------------------------------------------------------

_go_pr_mod = _load_module("TN-GOV-Press-Release.tn_gov_press_release_sync")
parse_press_release_images = _go_pr_mod.parse_press_release_images


def test_go_press_release_parser_extracts_images():
    html = (FIXTURES / "gov_press_release_sample.html").read_text(encoding="utf-8")
    images = parse_press_release_images(html)

    # 2 valid images (press1.jpg, press2.jpg). The pdf_img1.png and example.com
    # URLs are excluded by _is_press_release_image.
    assert len(images) == 2
    urls = {i.image_url for i in images}
    assert "https://cms.tn.gov.in/cms_migrated/document/press_release/2026/press1.jpg" in urls
    assert "https://cms.tn.gov.in/cms_migrated/document/press_release/2026/press2.jpg" in urls
    assert not any("pdf_img1.png" in u for u in urls)
    assert not any("example.com" in u for u in urls)
    # Merge keys (image_url) must be unique.
    assert len({i.image_url for i in images}) == len(images)


def test_go_press_release_parser_extracts_titles_and_dates():
    html = (FIXTURES / "gov_press_release_sample.html").read_text(encoding="utf-8")
    images = parse_press_release_images(html)

    by_url = {i.image_url: i for i in images}
    assert by_url["https://cms.tn.gov.in/cms_migrated/document/press_release/2026/press1.jpg"].title == "Chief Minister inaugurates new project"
    assert by_url["https://cms.tn.gov.in/cms_migrated/document/press_release/2026/press1.jpg"].release_date == "2026-07-15"
    assert by_url["https://cms.tn.gov.in/cms_migrated/document/press_release/2026/press2.jpg"].title == "Health department launches scheme"
    assert by_url["https://cms.tn.gov.in/cms_migrated/document/press_release/2026/press2.jpg"].release_date == "2026-07-16"


# ---------------------------------------------------------------------------
# Govt schemes state-schemes parser
# ---------------------------------------------------------------------------

_schemes_mod = _load_module("TN-Govt-Schemes.tn_govt_schemes_sync")
parse_state_schemes = _schemes_mod.parse_state_schemes


def test_schemes_state_parser_extracts_schemes():
    html = (
        '<div class="card">'
        '<a class="scheme-card" href="/schemes/tamil-nadu/old-age-pension">'
        '<span class="category-badge">Social Security</span>'
        '<h3>Old Age Pension Scheme</h3>'
        '<span class="text-xs font-semibold text-[#128807]">₹1000/month for seniors</span>'
        'Updated<!-- -->July 2026'
        'class="popular-badge"'
        '</a></div>'
        '<div class="card">'
        '<a class="scheme-card" href="/schemes/tamil-nadu/free-bus-pass">'
        '<span class="category-badge">Transport</span>'
        '<h3>Free Bus Pass for Students</h3>'
        '<span class="text-xs font-semibold text-[#128807]">Free travel for students</span>'
        'Updated<!-- -->June 2026'
        '</a></div>'
    )
    schemes = parse_state_schemes(html)

    assert len(schemes) == 2
    assert schemes[0].id == "old-age-pension"
    assert schemes[0].title == "Old Age Pension Scheme"
    assert schemes[0].category == "Social Security"
    assert schemes[0].benefit_summary == "₹1000/month for seniors"
    assert schemes[0].updated_label == "July 2026"
    assert schemes[0].is_popular is True
    assert schemes[0].section == "state"
    assert schemes[1].id == "free-bus-pass"
    assert schemes[1].title == "Free Bus Pass for Students"
    assert schemes[1].is_popular is False
    # Merge keys / ids must be unique.
    assert len({s.id for s in schemes}) == len(schemes)