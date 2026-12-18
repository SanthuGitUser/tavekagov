"""Tests for TN-Budget/build_budget.py and the committed figures."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import pytest

_DIR = Path(__file__).resolve().parent.parent / "TN-Budget"
_spec = importlib.util.spec_from_file_location("build_budget", _DIR / "build_budget.py")
bb = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(bb)
_books_spec = importlib.util.spec_from_file_location("read_demand_books", _DIR / "read_demand_books.py")
books = importlib.util.module_from_spec(_books_spec)
_books_spec.loader.exec_module(books)
RAW = max(p for p in (_DIR / "raw").iterdir() if p.is_dir())


def test_manifest_is_up_to_date():
    assert json.loads((_DIR / "manifests" / "budget.json").read_text(encoding="utf-8")) == bb.build(RAW)


def test_a_mistyped_amount_is_caught():
    rows = bb.read_csv(RAW / "demands.csv")
    totals = json.loads((RAW / "summary.json").read_text(encoding="utf-8"))["act_totals"]
    rows[13]["voted_revenue"] = str(int(rows[13]["voted_revenue"]) + 1000)
    with pytest.raises(ValueError, match="voted_revenue"):
        bb.check_act(rows, totals)


def test_demand_books_must_match_the_act(tmp_path):
    rows = bb.read_csv(RAW / "demands.csv")
    text = (RAW / "demand_books.csv").read_text(encoding="utf-8")
    bad = tmp_path / "demand_books.csv"
    bad.write_text(text.replace("139619516", "139619517"), encoding="utf-8")
    with pytest.raises(ValueError, match="Police"):
        bb.read_books(bad, rows)


def test_earlier_figures_agree_with_the_citizens_guide():
    """Demand books are gross and the guide is net, so they run up to 2% higher."""
    manifest = bb.build(_DIR / "raw" / "2026-27")
    glance = {r["label"]: r["values"] for r in manifest["glance"]["rows"]}
    for key, column in (("last_year", 1), ("interim", 2)):
        for kind, label in (("revenue", "Revenue expenditure"), ("capital", "Capital expenditure")):
            gross = sum(d[key][kind] for d in manifest["demands"])
            assert 1 <= gross / glance[label][column] < 1.02, (key, kind)


def test_book_totals_are_read_from_the_figure_columns():
    def word(x: float, text: str) -> tuple:
        return (x, 10.0, x + 30, 20.0, text)

    line = [word(60, "2055"), word(100, "REVENUE"), word(140, "SECTION"), word(180, "GROSS")]
    line += [word(370, "11,419,50,06"), word(420, "12,033,06,53"), word(475, "..."), word(530, "13,961,95,16")]
    assert books.section_total(line) == ("revenue", [114195006, 120330653, 0, 139619516])
    assert books.section_total(line[:4]) is None
    assert len(books.lines([*line, (60, 40.0, 90, 50.0, "next")])) == 2


def test_act_agrees_with_the_citizens_guide():
    """Sector totals printed in the 2026-27 guide, rebuilt from the Act's demands."""
    total = {d["demand"]: d["total"] for d in bb.build(_DIR / "raw" / "2026-27")["demands"]}
    printed = {
        (14,): 15828, (22,): 14552, (19,): 23357, (21,): 21524, (20, 43): 52920, (42,): 39609,
        (48,): 13561, (40,): 9264, (26, 34): 38715, (12, 13): 22859, (45,): 9819, (4,): 3938, (27, 44): 6556,
    }
    for demands, crore in printed.items():
        assert abs(sum(total[d] for d in demands) - crore) <= 1, demands
