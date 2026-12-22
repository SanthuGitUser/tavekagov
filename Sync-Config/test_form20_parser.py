"""Tests for the Form 20 (booth-wise results) table parser."""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

_SCRIPT = Path(__file__).resolve().parent.parent / "TN-Election-Results" / "form20_parser.py"
_spec = importlib.util.spec_from_file_location("form20_parser", _SCRIPT)
f20 = importlib.util.module_from_spec(_spec)
sys.modules["form20_parser"] = f20
_spec.loader.exec_module(f20)


def _mirrored_table() -> list[list[str | None]]:
    # Mirrored header (as pdfplumber reads some CEO PDFs), NOTA among the candidate
    # columns, and a four-column tail.
    return [
        ["FORM 20 - FINAL RESULT SHEET", "", "", "", "", "", "", "", ""],
        [".ON\n.LS", ".oN\nnoitatS\ngnilloP", "", "", "", "setov\ndilav\nfo", "setoV\ndetcejer", "latoT", "setov\nderednet"],
        ["", "", "ramuK.A", "naliN.B", "ATON", "", "", "", ""],
        ["", "", "KMD", "tnednepednI", "ATON", "", "", "", ""],
        ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
        ["1", "1", "184", "249", "3", "436", "0", "436", "0"],
        ["2", "2", "133", "243", "2", "378", "1", "379", "0"],
    ]


def test_sum_anchored_handles_mirrored_header_and_nota_column() -> None:
    layout, booths = f20._parse_sum_table(_mirrored_table(), None)
    assert (layout.start, layout.end, layout.nota_col) == (2, 5, 4)
    assert layout.mirrored
    assert layout.names == ["A.Kumar", "B.Nilan"]
    assert booths[0]["votes"] == [184, 249]
    assert booths[0]["nota"] == 3
    assert booths[1]["valid_votes"] == 378
    assert booths[1]["rejected_votes"] == 1
    assert booths[1]["total"] == 379


def test_sum_anchored_handles_nota_between_candidates_and_valid() -> None:
    table = [
        ["Sl", "PS", "Name of polling station", "A", "B", "C", "NOTA", "Total of valid votes", "Rejected", "Total"],
        ["1", "1", "Panchayat Union School", "235", "10", "193", "8", "438", "0", "446"],
        ["2", "2", "Panchayat Union School", "209", "5", "293", "4", "507", "1", "512"],
    ]
    layout, booths = f20._parse_sum_table(table, None)
    assert layout.nota_col == 6
    assert booths[0]["votes"] == [235, 10, 193]
    assert booths[0]["nota"] == 8
    assert booths[0]["location"] == "Panchayat Union School"
    assert booths[1]["total"] == 512


def test_header_less_page_reuses_previous_layout() -> None:
    first, _ = f20._parse_sum_table(_mirrored_table(), None)
    continuation = [
        ["3", "3", "100", "200", "5", "300", "2", "302", "0"],
        ["4", "4", "50", "60", "1", "110", "0", "110", "0"],
    ]
    layout, booths = f20._parse_sum_table(continuation, first)
    assert layout.names == ["A.Kumar", "B.Nilan"]
    assert [b["polling_station_serial"] for b in booths] == [3, 4]
    assert booths[0]["nota"] == 5


def test_serial_only_layout_starts_votes_at_column_one() -> None:
    table = [
        ["Serial No. of Polling Station", "A", "B", "C", "Total of valid votes", "Rejected", "NOTA", "Total", "Tendered"],
        ["1", "170", "185", "14", "369", "0", "2", "371", "0"],
        ["2", "100", "90", "10", "200", "1", "0", "201", "0"],
    ]
    layout, booths = f20._parse_sum_table(table, None)
    assert (layout.start, layout.end) == (1, 4)
    assert booths[0]["polling_station_serial"] == 1
    assert booths[0]["votes"] == [170, 185, 14]
    assert booths[0]["nota"] == 2


def test_apply_official_names_pairs_by_votes() -> None:
    parsed = {
        "candidates": ["xx", "yy", "zz"],
        "booths": [{"votes": [10, 900, 300]}, {"votes": [5, 800, 250]}],
    }
    official = [
        {"name": "WINNER", "party": "P", "total": 1750},
        {"name": "SECOND", "party": "Q", "total": 560},
        {"name": "THIRD", "party": "R", "total": 16},
        {"name": "NOTA", "party": "None of the Above", "total": 9},
        {"name": "", "party": "Total", "total": 2335},
    ]
    assert f20.apply_official_names(parsed, official)
    assert parsed["candidates"] == ["THIRD", "WINNER", "SECOND"]


def test_apply_official_names_refuses_a_mismatch() -> None:
    parsed = {"candidates": ["xx", "yy"], "booths": [{"votes": [10, 20]}]}
    official = [{"name": "A", "party": "P", "total": 5000}, {"name": "B", "party": "Q", "total": 4000}]
    assert not f20.apply_official_names(parsed, official)
    assert parsed["candidates"] == ["xx", "yy"]


def test_finish_drops_blank_zero_rows_and_duplicates() -> None:
    def booth(serial: int, votes: list[int]) -> dict:
        return {"polling_station_serial": serial, "votes": votes, "valid_votes": sum(votes)}

    finished = f20._finish("sum-anchored", ["A", "B"], [booth(0, [0, 0]), booth(2, [3, 4]), booth(1, [1, 2]), booth(2, [9, 9])], False)
    assert [b["polling_station_serial"] for b in finished["booths"]] == [1, 2]
    assert finished["booths"][1]["votes"] == [3, 4]
    assert finished["booth_count"] == 2
