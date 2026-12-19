"""Tests for scripts/generate_rss.py and scripts/export_csv.py."""

from __future__ import annotations

import csv
import importlib.util
import json
import xml.etree.ElementTree as ET
from pathlib import Path

import pytest

_SCRIPTS = Path(__file__).resolve().parent.parent / "scripts"


def _load(name: str):
    spec = importlib.util.spec_from_file_location(name, _SCRIPTS / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.fixture()
def rss(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    module = _load("generate_rss")
    monkeypatch.setattr(module, "_REPO_ROOT", tmp_path)
    monkeypatch.setattr(module, "_RSS_DIR", tmp_path / "rss")
    return module


@pytest.fixture()
def export(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    module = _load("export_csv")
    monkeypatch.setattr(module, "_REPO_ROOT", tmp_path)
    monkeypatch.setattr(module, "_EXPORTS_DIR", tmp_path / "exports")
    return module


def _write(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload), encoding="utf-8")


def _rss_items(path: Path) -> list[ET.Element]:
    return ET.parse(path).getroot().findall("./channel/item")


def _dvac(tmp_path: Path, name: str, releases: list[dict]) -> None:
    _write(tmp_path / "TN-DVAC-Press-Release/Response-JSON" / name, {"releases": releases})


def test_rss_orders_newest_first_not_by_title(rss, tmp_path: Path) -> None:
    # Titles sort the opposite way to dates, so a text sort would fail.
    _dvac(tmp_path, "2026-12-01.json", [
        {"title": "Zeta old", "release_date": "2026-12-01", "pdf_url": "https://x/1.pdf"},
    ])
    _dvac(tmp_path, "2026-12-08.json", [
        {"title": "Alpha new", "release_date": "2026-12-08", "pdf_url": "https://x/2.pdf"},
        {"title": "Mid", "release_date": "2026-12-05", "pdf_url": "https://x/3.pdf"},
    ])
    _, out = rss.generate_rss("dvac_press_releases")
    titles = [i.findtext("title") for i in _rss_items(out)]
    assert titles == ["Alpha new", "Mid", "Zeta old"]


def test_rss_keeps_latest_50(rss, tmp_path: Path) -> None:
    releases = [
        {"title": f"R{n}", "release_date": f"2026-11-{n:02d}", "pdf_url": f"https://x/{n}.pdf"}
        for n in range(1, 31)
    ]
    _dvac(tmp_path, "2026-11-30.json", releases)
    _dvac(tmp_path, "2026-12-31.json", [
        {"title": f"D{n}", "release_date": f"2026-12-{n:02d}", "pdf_url": f"https://y/{n}.pdf"}
        for n in range(1, 31)
    ])
    count, out = rss.generate_rss("dvac_press_releases")
    titles = [i.findtext("title") for i in _rss_items(out)]
    assert count == 50
    assert titles[0] == "D30"
    assert "R11" in titles and "R10" not in titles


def test_rss_dipr_links_point_at_dipr_site(rss, tmp_path: Path) -> None:
    _write(tmp_path / "TN-DIPR-Press-Release/Response-JSON/2026-12-09.json", {
        "response": {"data": [{
            "press_name": "PR 1202",
            "pr_date": "2026-12-09",
            "press_file_name": "/uploads/tn_govt_press_release/pr1202.pdf",
        }]},
    })
    _, out = rss.generate_rss("dipr_press_releases")
    link = _rss_items(out)[0].findtext("link")
    assert link == "https://dipr.tn.gov.in/dipr_api/v1/uploads/tn_govt_press_release/pr1202.pdf"


def test_rss_reads_files_from_any_year(rss, tmp_path: Path) -> None:
    _dvac(tmp_path, "2027-01-05.json", [
        {"title": "Next year", "release_date": "2027-01-05", "pdf_url": "https://x/a.pdf"},
    ])
    count, _ = rss.generate_rss("dvac_press_releases")
    assert count == 1


def test_csv_dvac_exports_releases(export, tmp_path: Path) -> None:
    _dvac(tmp_path, "2026-12-08.json", [
        {"title": "V&AC PR-144", "release_date": "2026-12-08", "pdf_url": "https://x/1.pdf"},
    ])
    count, out = export.export_feed("dvac_press_releases")
    assert count == 1
    with open(out, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    assert rows[0]["title"] == "V&AC PR-144"


def test_csv_reads_files_from_any_year(export, tmp_path: Path) -> None:
    _dvac(tmp_path, "2027-02-01.json", [{"title": "t", "release_date": "2027-02-01"}])
    count, _ = export.export_feed("dvac_press_releases")
    assert count == 1


def test_csv_sorts_dipr_by_pr_date(export, tmp_path: Path) -> None:
    # Both items live in one file, in reverse date order.
    _write(tmp_path / "TN-DIPR-Press-Release/Response-JSON/2026-12-09.json", {
        "response": {"data": [
            {"press_name": "later", "pr_date": "2026-12-09"},
            {"press_name": "earlier", "pr_date": "2026-12-01"},
        ]},
    })
    _, out = export.export_feed("dipr_press_releases")
    with open(out, encoding="utf-8-sig", newline="") as f:
        names = [r["press_name"] for r in csv.DictReader(f)]
    assert names == ["earlier", "later"]


def test_every_feed_table_entry_has_glob_and_pointer(export) -> None:
    for key, entry in export.FEEDS.items():
        glob_pattern, pointer = entry
        assert isinstance(glob_pattern, str) and isinstance(pointer, list), key


def test_rss_pubdate_always_has_timezone(rss) -> None:
    for value in ("2026-12-09", "09-12-2026", "2026-12-09T10:30:00", "2026-12-09T10:30:00Z"):
        assert rss._format_rfc2822(value).endswith("+0000"), value


def test_csv_dipr_has_full_pdf_links(export, tmp_path: Path) -> None:
    _write(tmp_path / "TN-DIPR-Press-Release/Response-JSON/2026-12-09.json", {
        "response": {"data": [{"press_name": "a", "pr_date": "2026-12-09", "press_file_name": "/uploads/a b.pdf"}]},
    })
    _, out = export.export_feed("dipr_press_releases")
    with open(out, encoding="utf-8-sig", newline="") as f:
        assert next(csv.DictReader(f))["pdf_url"] == "https://dipr.tn.gov.in/dipr_api/v1/uploads/a%20b.pdf"


def test_rss_links_with_spaces_are_encoded_once(rss, tmp_path: Path) -> None:
    _dvac(tmp_path, "2026-12-08.json", [
        {"title": "a", "release_date": "2026-12-08", "pdf_url": "https://x/Press Release-1.pdf"},
        {"title": "b", "release_date": "2026-12-07", "pdf_url": "https://x/Press%20Release-2.pdf"},
    ])
    _, out = rss.generate_rss("dvac_press_releases")
    items = _rss_items(out)
    assert [i.findtext("link") for i in items] == [
        "https://x/Press%20Release-1.pdf",
        "https://x/Press%20Release-2.pdf",
    ]
    assert items[0].findtext("guid") == items[0].findtext("link")


def test_rss_hides_internal_fields_and_unknown_dates(rss, tmp_path: Path) -> None:
    _dvac(tmp_path, "2026-12-08.json", [{"title": "a", "pdf_url": "https://x/1.pdf", "uploaded_by": "459"}])
    _, out = rss.generate_rss("dvac_press_releases")
    item = _rss_items(out)[0]
    assert item.findtext("description") == "a"
    assert item.find("pubDate") is None


def test_paused_sections_are_not_published(rss, export) -> None:
    paused = {
        "departments", "finance_notifications", "government_orders",
        "ias_transfers_postings", "tva_magazine",
    }
    assert not paused & set(rss.FEEDS)
    assert not paused & set(export.FEEDS)


def test_empty_output_fails_the_build(rss, export, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("sys.argv", ["script"])
    assert rss.main() == 1
    assert export.main() == 1


def test_about_page_links_every_file(rss, export) -> None:
    page = (_SCRIPTS.parent / "web/src/pages/AboutPage.tsx").read_text(encoding="utf-8")
    for key in rss.FEEDS:
        assert f'"rss/{key}.xml"' in page, key
    for key in export.FEEDS:
        assert f'"csv/{key}.csv"' in page, key
