"""Tests for combining OCR readings of scanned Form 20 sheets (no OCR engine needed)."""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

_DIR = Path(__file__).resolve().parent.parent / "TN-Election-Results"
sys.path.insert(0, str(_DIR))
_spec = importlib.util.spec_from_file_location("form20_ocr", _DIR / "form20_ocr.py")
ocr = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ocr)

# Columns: SL, PS, electors, 3 candidates + NOTA, valid, rejected, total, tendered.
GOOD = ["5", "5", "700", "300", "200", "90", "10", "600", "0", "600", "0"]


def test_reconcile_accepts_a_consistent_row() -> None:
    assert ocr.reconcile_row([GOOD, GOOD, GOOD], 3, 7)[3:7] == [300, 200, 90, 10]


def test_reconcile_fills_a_faint_zero_and_picks_the_reading_that_sums() -> None:
    a = ["5", "5", "700", "300", "200", "90", "", "590", "0", "590", "0"]
    b = ["5", "5", "700", "300", "200", "98", "0", "590", "0", "590", "0"]
    values = ocr.reconcile_row([a, b, a], 3, 7)
    assert values[3:8] == [300, 200, 90, 0, 590]


def test_reconcile_rebuilds_a_misread_total() -> None:
    bad_total = GOOD[:9] + ["60", "0"]
    assert ocr.reconcile_row([bad_total] * 3, 3, 7)[9] == 600


def test_reconcile_rejects_a_row_that_never_sums() -> None:
    wrong = ["5", "5", "700", "300", "200", "90", "10", "650", "0", "650", "0"]
    assert ocr.reconcile_row([wrong] * 3, 3, 7) is None


def _page(rows: list[list[str]]) -> list[list[list[str]]]:
    return [rows, rows, rows]


def test_assemble_skips_postal_row_and_misread_serials() -> None:
    rows = [
        ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"],
        ["1", "1", "700", "300", "200", "90", "10", "600", "0", "600", "0"],
        ["2", "2", "650", "100", "100", "100", "0", "300", "0", "300", "0"],
        ["903", "903", "640", "100", "100", "100", "0", "300", "0", "300", "0"],
        ["", "", "1", "800", "900", "60", "4", "1764", "200", "1964", "0"],
    ]
    parsed = ocr.assemble([_page(rows)])
    assert [b["polling_station_serial"] for b in parsed["booths"]] == [1, 2]
    assert parsed["candidates"] == ["Candidate 1", "Candidate 2", "Candidate 3", "Candidate 4"]


def test_split_nota_moves_the_last_column() -> None:
    parsed = {"candidates": ["a", "b", "n"], "booths": [{"votes": [5, 3, 1], "valid_votes": 9, "nota": 0}]}
    official = [
        {"name": "A", "party": "P", "total": 5},
        {"name": "B", "party": "Q", "total": 3},
        {"name": "NOTA", "party": "None of the Above", "total": 1},
        {"name": "", "party": "Total", "total": 9},
    ]
    assert ocr.split_nota(parsed, official)
    assert parsed["candidates"] == ["a", "b"]
    assert parsed["booths"][0] == {"votes": [5, 3], "valid_votes": 9, "nota": 1}


def test_reconcile_restores_a_digit_lost_under_a_crease() -> None:
    lost = ["5", "5", "700", "300", "86", "7", "0", "493", "0", "493", "0"]
    values = ocr.reconcile_row([lost] * 3, 3, 7)
    assert values[3:7] == [300, 186, 7, 0]


def test_reconcile_does_not_invent_values_that_are_not_a_lost_digit() -> None:
    wrong = ["5", "5", "700", "300", "200", "90", "10", "650", "0", "650", "0"]
    assert ocr.reconcile_row([wrong] * 3, 3, 7) is None


def test_reconcile_refuses_an_ambiguous_lost_digit() -> None:
    # 186 or 190 would both fit: which cell lost the digit cannot be told.
    lost = ["5", "5", "700", "300", "86", "90", "10", "586", "0", "586", "0"]
    assert ocr.reconcile_row([lost] * 3, 3, 7) is None
