"""Tests for TN-RBI-State-Finances/tn_rbi_state_finances.py using small made-up workbooks."""

from __future__ import annotations

import importlib.util
import json
import sys
from pathlib import Path

import openpyxl
import pytest

_SCRIPT = Path(__file__).resolve().parent.parent / "TN-RBI-State-Finances" / "tn_rbi_state_finances.py"
_spec = importlib.util.spec_from_file_location("tn_rbi_state_finances", _SCRIPT)
rbi = importlib.util.module_from_spec(_spec)
sys.modules[_spec.name] = rbi
_spec.loader.exec_module(rbi)


def _write(path: Path, rows: list[list[object]]) -> Path:
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "ST_13"
    for row in rows:
        ws.append([None, *row])  # RBI sheets start in column B
    wb.save(path)
    return path


TWO_LEVEL = [
    [None],
    ["Statement 13: Interest Payments"],
    ["(₹ Crore)"],
    ["State/UT", "2023-24 (Accounts)", None, "2024-25 (Revised Estimates)", None],
    [None, "Gross", "Net*", "Gross", "Net*"],
    ["1", "2", "3", "4", "5=4-2"],
    ["1. Andhra Pradesh", "10", "9", "11", "10"],
    ["23. Tamil Nadu", "53565.7", "43596.9", "–", "1,47,035.4"],
    ["All States and UTs", "507175.4", "478681.8", "561544.6", "525357.3"],
    ["All States and UTs (Per cent of GDP)", "2.3", "2.4", "2.5", "2.5"],
    ["Source : Budget documents of the State governments."],
]


def test_parses_merged_headers_units_and_states(tmp_path: Path) -> None:
    path = _write(tmp_path / "13_ST2301.xlsx", TWO_LEVEL)
    [sheet] = rbi.parse_statement(path, 13)
    assert sheet.title == "Interest Payments"
    assert sheet.unit == "₹ Crore"
    tn = {tuple(r["column"]): r["value"] for r in sheet.rows if r["state"] == "Tamil Nadu"}
    assert tn[("2023-24 (Accounts)", "Gross")] == 53565.7
    assert tn[("2023-24 (Accounts)", "Net*")] == 43596.9
    # merged year cell carries over to the next column; Indian digit grouping is read
    assert tn[("2024-25 (Revised Estimates)", "Net*")] == 147035.4
    # a dash means no value
    assert ("2024-25 (Revised Estimates)", "Gross") not in tn
    states = {r["state"] for r in sheet.rows}
    assert states == {"Tamil Nadu", "All States and UTs", "All States and UTs (per cent of GDP)"}
    assert not any(r["state"] == "Andhra Pradesh" for r in sheet.rows)
    assert sheet.notes == ["Source : Budget documents of the State governments."]


def test_period_row_is_not_the_unit(tmp_path: Path) -> None:
    rows = [
        ["Statement 19: Total Outstanding Liabilities"],
        ["(As at end–March)"],
        ["(₹ Crore)"],
        ["States/ UT", "2024", "2025 (RE)"],
        ["1", "2", "3"],
        ["23. Tamil Nadu", "843531.6", "938358"],
    ]
    [sheet] = rbi.parse_statement(_write(tmp_path / "19_ST.xlsx", rows), 19)
    assert sheet.unit == "₹ Crore"
    assert sheet.period == "As at end-March"
    assert [r["column"] for r in sheet.rows] == [["2024"], ["2025 (RE)"]]


def test_missing_tamil_nadu_row_is_an_error(tmp_path: Path) -> None:
    rows = [row for row in TWO_LEVEL if not (row and str(row[0]).startswith("23."))]
    with pytest.raises(rbi.ParseError):
        rbi.parse_statement(_write(tmp_path / "13_ST.xlsx", rows), 13)


def test_picks_newest_edition_and_skips_browser_duplicates(tmp_path: Path) -> None:
    for name in ("2025-01", "2026-01", "notes"):
        (tmp_path / name).mkdir()
    assert rbi.latest_edition(tmp_path).name == "2026-01"
    edition = tmp_path / "2026-01"
    for name in ("13_STABC.XLSX", "13_STABC (1).XLSX", "13_APPXYZ.XLSX", "1APPENDIX_X.XLSX"):
        (edition / name).write_bytes(b"")
    assert {n: p.name for n, p in rbi.statement_files(edition).items()} == {13: "13_STABC.XLSX"}


def test_main_writes_manifest(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    raw = tmp_path / "raw" / "2026-01"
    raw.mkdir(parents=True)
    _write(raw / "13_STX.XLSX", TWO_LEVEL)
    monkeypatch.setattr(rbi, "RAW_DIR", tmp_path / "raw")
    recorded = {}
    monkeypatch.setattr(rbi, "record_sync", lambda job, extra=None: recorded.update(extra or {}))
    assert rbi.main(["--output-dir", str(tmp_path / "out")]) == 0
    manifest = json.loads((tmp_path / "out" / "statements.json").read_text(encoding="utf-8"))
    assert manifest["edition"] == "2026-01"
    assert manifest["statement_count"] == 1
    assert manifest["statements"][0]["statement"] == 13
    assert recorded == {"edition": "2026-01", "values": manifest["row_count"]}


def test_reads_tamil_nadu_column_from_state_wise_appendix(tmp_path: Path) -> None:
    years = ["2023-24 (Accounts)", "2024-25 (Budget Estimates)", "2024-25 (Revised Estimates)", "2025-26 (Budget Estimates)"]
    rows = [
        ["Appendix I : Revenue Receipts of States and Union Territories with Legislature (Contd.)"],
        ["(₹ Lakh)"],
        ["Item", "SIKKIM", None, None, None, "TAMIL NADU", None, None, None],
        [None, *years, *years],
        ["1", "2", "3", "4", "5", "2", "3", "4", "5"],
        ["TOTAL REVENUE (I+II)", "1", "2", "3", "4", "2,64,59,665.9", "1", "2", "3,31,56,875.6"],
        ["ii) Taxes on Professions, Trades,"],
        ["i) Land Revenue", "1", "1", "1", "1", "25628.5", "-", "31910.8", "23513"],
    ]
    wb = openpyxl.Workbook()
    ws = wb.active
    for row in rows:
        ws.append([None, *row])
    wb.save(tmp_path / "1APPENDIX23012026_X.XLSX")
    [appendix] = rbi.parse_appendix_files(tmp_path)
    assert appendix["appendix"] == "I"
    assert appendix["title"] == "Revenue Receipts of States and Union Territories with Legislature"
    assert appendix["unit"] == "₹ Lakh"
    assert appendix["years"] == years
    assert appendix["lines"] == [
        {"item": "TOTAL REVENUE (I+II)", "values": [26459665.9, 1.0, 2.0, 33156875.6]},
        {"item": "i) Land Revenue", "values": [25628.5, None, 31910.8, 23513.0]},
    ]
