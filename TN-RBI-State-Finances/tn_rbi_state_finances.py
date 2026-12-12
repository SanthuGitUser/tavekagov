"""
Convert RBI "State Finances: A Study of Budgets" statements into JSON for Tamil Nadu.

RBI's file server blocks automated downloads, so the Excel files are saved by hand once a
year (see README.md) into raw/<YYYY-MM>/, where YYYY-MM is the edition's release month.
This script reads the newest edition folder and writes manifests/statements.json with the
Tamil Nadu row and the all-states row of every statement.

Every statement sheet has the same layout:
  title row ("Statement 13: Interest Payments"), unit row ("(₹ Crore)"),
  1-3 header rows starting at "State/UT", a column-number row (1, 2, 3 ...), then one row per state.
Header cells merged across columns are filled forward, so each value gets a full column path
such as ["2024-25 (Revised Estimates)", "Gross"].

Usage:
  python tn_rbi_state_finances.py                 # newest folder under raw/
  python tn_rbi_state_finances.py --edition 2026-01
"""

from __future__ import annotations

import argparse
import re
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import openpyxl

_REPO_ROOT = Path(__file__).resolve().parent.parent
_SYNC_CONFIG = _REPO_ROOT / "Sync-Config"
if str(_SYNC_CONFIG) not in sys.path:
    sys.path.insert(0, str(_SYNC_CONFIG))

from sync_state import JOB_RBI_STATE_FINANCES, kolkata_now, record_sync  # noqa: E402
from write_utils import write_json_if_changed  # noqa: E402

BASE_DIR = Path(__file__).resolve().parent
RAW_DIR = BASE_DIR / "raw"
MANIFESTS_DIR = BASE_DIR / "manifests"
SOURCE_URL = "https://www.rbi.org.in/Scripts/AnnualPublications.aspx?head=State%20Finances%20:%20A%20Study%20of%20Budgets"
EDITION_RE = re.compile(r"^\d{4}-\d{2}$")
STATEMENT_FILE_RE = re.compile(r"^(\d{2})_ST", re.IGNORECASE)
TITLE_RE = re.compile(r"^Statement\s*(\d+)\s*:\s*(.+)$", re.IGNORECASE | re.DOTALL)
# Row labels: "23. Tamil Nadu", "All States and UTs #"
TAMIL_NADU_RE = re.compile(r"^(\d+\.\s*)?Tamil\s*Nadu\b", re.IGNORECASE)
ALL_STATES_RE = re.compile(r"^All\s+States(\s+and\s+UTs)?\b", re.IGNORECASE)


class ParseError(RuntimeError):
    pass


def _text(value: Any) -> str:
    if value is None:
        return ""
    return re.sub(r"\s+", " ", str(value).replace("–", "-").replace("‑", "-")).strip()


def _number(value: Any) -> float | None:
    if isinstance(value, bool) or value is None:
        return None
    if isinstance(value, (int, float)):
        return float(value)
    text = _text(value).replace(",", "")
    try:
        return float(text)
    except ValueError:
        return None  # "-", "..", "NA" and footnote markers mean no value


def latest_edition(raw_dir: Path) -> Path:
    editions = sorted(p for p in raw_dir.iterdir() if p.is_dir() and EDITION_RE.match(p.name)) if raw_dir.is_dir() else []
    if not editions:
        raise ParseError(f"no edition folder (YYYY-MM) under {raw_dir}")
    return editions[-1]


def statement_files(edition_dir: Path) -> dict[int, Path]:
    """One file per statement number; browser duplicates such as "x (1).XLSX" are ignored."""
    files: dict[int, Path] = {}
    for path in sorted(edition_dir.iterdir(), key=lambda p: (len(p.name), p.name)):
        match = STATEMENT_FILE_RE.match(path.name)
        if not match or path.suffix.lower() != ".xlsx":
            continue
        files.setdefault(int(match.group(1)), path)
    return files


@dataclass
class Sheet:
    number: int
    title: str
    unit: str
    sheet: str
    period: str
    rows: list[dict[str, Any]]
    notes: list[str]


def _is_column_number_row(cells: list[Any]) -> bool:
    """The row under the headers that numbers the columns: 1, 2, 3 ... or derived ones like "4=3-2"."""
    texts = [_text(c) for c in cells if _text(c)]
    return len(texts) >= 2 and texts[0] in ("1", "1.0") and all(re.match(r"^\d+(\.0)?\s*(=|$)", t) for t in texts)


def parse_sheet(ws: Any, number: int) -> Sheet | None:
    grid = [list(r) for r in ws.iter_rows(values_only=True)]
    if not grid:
        return None
    width = max(len(r) for r in grid)
    grid = [r + [None] * (width - len(r)) for r in grid]

    title, unit, period = "", "", ""
    header_start = number_row = None
    label_col = 0
    for i, row in enumerate(grid):
        texts = [_text(c) for c in row]
        first = next((t for t in texts if t), "")
        if not title and TITLE_RE.match(first):
            title = _text(TITLE_RE.match(first).group(2))
        elif header_start is None and re.fullmatch(r"\(.*\)", first):
            inner = first[1:-1].strip()
            if re.search(r"crore|lakh|per\s*cent|%", inner, re.IGNORECASE):
                unit = unit or inner  # "₹ Crore", "Per cent"
            else:
                period = period or inner  # "As at end-March 2024", "Outstanding as on March 31, 2025"
        if header_start is None and re.match(r"^states?\s*/\s*uts?\b", first, re.IGNORECASE):
            header_start = i
            label_col = texts.index(first)
        if header_start is not None and i > header_start and _is_column_number_row(row):
            number_row = i
            break
    if header_start is None or number_row is None:
        return None

    # Column paths from the header rows, filling merged cells forward within each row.
    paths: list[list[str]] = [[] for _ in range(width)]
    for row in grid[header_start:number_row]:
        current = ""
        for col in range(label_col + 1, width):
            text = _text(row[col])
            if text:
                current = text
            elif row is grid[number_row - 1]:
                current = ""  # the lowest header row is never merged sideways
            if current:
                paths[col].append(current)

    rows: list[dict[str, Any]] = []
    notes: list[str] = []
    for row in grid[number_row + 1 :]:
        label = _text(row[label_col])
        if not label:
            continue
        if TAMIL_NADU_RE.match(label):
            state = "Tamil Nadu"
        elif ALL_STATES_RE.match(label):
            # Some statements add "All States and UTs (Per cent of GDP)" under the totals row.
            state = "All States and UTs (per cent of GDP)" if re.search(r"of\s+GDP", label, re.IGNORECASE) else "All States and UTs"
        else:
            if not any(_number(c) is not None for c in row[label_col + 1 :]) and len(label) > 3 and not re.match(r"^\d+\.", label):
                notes.append(label)
            continue
        for col in range(label_col + 1, width):
            value = _number(row[col])
            if value is None or not paths[col]:
                continue
            rows.append({"state": state, "column": paths[col], "value": value})
    return Sheet(number, title, unit, ws.title, period, rows, notes)


def parse_statement(path: Path, number: int) -> list[Sheet]:
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    try:
        sheets = [s for s in (parse_sheet(ws, number) for ws in wb.worksheets) if s and s.rows]
    finally:
        wb.close()
    if not sheets:
        raise ParseError(f"{path.name}: no Tamil Nadu values found")
    if not any(r["state"] == "Tamil Nadu" for s in sheets for r in s.rows):
        raise ParseError(f"{path.name}: no Tamil Nadu row")
    return sheets


APPENDIX_FILE_RE = re.compile(r"^\d+APPENDIX", re.IGNORECASE)
APPENDIX_TITLE_RE = re.compile(r"^Appendix\s+([IVX]+)\s*:\s*(.+?)(\s*\((Contd|Concld)\.?\))?\.?$", re.IGNORECASE)


def parse_appendix_files(edition_dir: Path) -> list[dict[str, Any]]:
    """Tamil Nadu's line items from the state-wise appendix workbooks ("States: ... Tamil Nadu").

    Each sheet: title "Appendix I : Revenue Receipts of States ...", unit "(₹ Lakh)", a row
    "Item | STATE A | STATE B" with each state over four year columns, a year row, a column-number
    row, then one row per budget line. Returns one entry per appendix, lines in sheet order.
    """
    appendices: dict[str, dict[str, Any]] = {}
    for path in sorted(p for p in edition_dir.iterdir() if APPENDIX_FILE_RE.match(p.name) and "(1)" not in p.name):
        wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
        try:
            for ws in wb.worksheets:
                grid = [list(r) for r in ws.iter_rows(values_only=True)]
                item_row = next(
                    (i for i, r in enumerate(grid[:10]) if any(_text(c).lower() == "item" for c in r)), None
                )
                if item_row is None:
                    continue
                header = grid[item_row]
                tn_col = next((c for c, v in enumerate(header) if re.fullmatch(r"tamil\s*nadu", _text(v), re.IGNORECASE)), None)
                if tn_col is None:
                    continue
                label_col = next(c for c, v in enumerate(header) if _text(v).lower() == "item")
                texts = [_text(c) for r in grid[:item_row] for c in r if _text(c)]
                title_match = next((APPENDIX_TITLE_RE.match(t) for t in texts if APPENDIX_TITLE_RE.match(t)), None)
                if not title_match:
                    continue
                number = title_match.group(1).upper()
                unit = next((t[1:-1] for t in texts if re.fullmatch(r"\(.*\)", t)), "")
                years = [_text(grid[item_row + 1][c]) for c in range(tn_col, tn_col + 4)]
                entry = appendices.setdefault(
                    number, {"appendix": number, "title": _text(title_match.group(2)), "unit": unit, "years": years, "lines": []}
                )
                for row in grid[item_row + 3 :]:
                    label = _text(row[label_col]) if label_col < len(row) else ""
                    cells = row[tn_col : tn_col + 4]
                    values = [_number(c) for c in cells]
                    if not label or all(_text(c) == "" for c in cells):
                        continue  # wrapped label lines and blank rows
                    entry["lines"].append({"item": label, "values": values})
        finally:
            wb.close()
    return [appendices[k] for k in sorted(appendices)]


def build_manifest(edition: str, sheets: list[Sheet], converted_at: str, appendices: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    statements = [
        {
            "statement": s.number,
            "title": s.title,
            "unit": s.unit,
            "sheet": s.sheet,
            "period": s.period,
            "notes": s.notes,
            "rows": s.rows,
        }
        for s in sheets
    ]
    return {
        "dataset": "rbi_state_finances",
        "title": "State Finances: A Study of Budgets (Reserve Bank of India)",
        "description": (
            "Tamil Nadu and all-states figures from the statements of RBI's annual study of state budgets: "
            "deficits, revenue, spending, interest, debt, borrowings, guarantees and transfers from the centre. "
            "Years are marked Accounts (final), RE (revised estimates) or BE (budget estimates)."
        ),
        "state": "Tamil Nadu",
        "edition": edition,
        "source": "Reserve Bank of India, State Finances: A Study of Budgets",
        "source_url": SOURCE_URL,
        "converted_at": converted_at,
        "statement_count": len({s.number for s in sheets}),
        "row_count": sum(len(s.rows) for s in sheets),
        "statements": statements,
        # Tamil Nadu's budget lines from the state-wise appendices (empty if those files were not saved).
        "appendices": appendices or [],
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--edition", help="edition folder under raw/ (YYYY-MM); default the newest")
    parser.add_argument("--output-dir", type=Path, default=MANIFESTS_DIR)
    args = parser.parse_args(argv)

    edition_dir = RAW_DIR / args.edition if args.edition else latest_edition(RAW_DIR)
    files = statement_files(edition_dir)
    if not files:
        print(f"ERROR: no statement files (NN_ST*.xlsx) in {edition_dir}", file=sys.stderr)
        return 1

    sheets: list[Sheet] = []
    failed: list[str] = []
    for number, path in sorted(files.items()):
        try:
            sheets.extend(parse_statement(path, number))
        except Exception as exc:  # one odd statement shouldn't block the rest
            print(f"ERROR: RBI statement {number} ({path.name}): {exc}", file=sys.stderr)
            failed.append(str(number))

    try:
        appendices = parse_appendix_files(edition_dir)
    except Exception as exc:  # optional extra; the statements are still written
        print(f"ERROR: RBI appendix: {exc}", file=sys.stderr)
        appendices, failed = [], [*failed, "appendix"]
    manifest = build_manifest(edition_dir.name, sheets, kolkata_now().isoformat(timespec="seconds"), appendices)
    out = args.output_dir / "statements.json"
    changed = write_json_if_changed(out, manifest, volatile_top_level_keys={"converted_at"})
    print(
        f"RBI state finances {edition_dir.name}: {manifest['statement_count']} statements, "
        f"{manifest['row_count']} values, appendix {', '.join(a['appendix'] for a in appendices) or 'none'} "
        f"({'updated' if changed else 'unchanged'}) -> {out.name}"
    )
    if failed:
        print(f"Statements not converted: {', '.join(failed)}", file=sys.stderr)
        return 1
    record_sync(JOB_RBI_STATE_FINANCES, extra={"edition": edition_dir.name, "values": manifest["row_count"]})
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
