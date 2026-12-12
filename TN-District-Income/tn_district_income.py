"""
Convert the Tamil Nadu "District Income Estimates" report (DES) into JSON.

The Department of Economics and Statistics publishes district domestic product once a year as
a PDF (linked from https://des.tn.gov.in/node/346). Save it by hand into raw/<YYYY-YY>/, where
YYYY-YY is the latest year the report covers (e.g. raw/2023-24/), then run this script. It reads
the newest folder and writes manifests/district_income.json with:

  - gross and net district domestic product (GDDP, NDDP) for every district, at current and
    constant (2011-12) prices, for the years published for today's 38 districts;
  - per person income (NDDP per head, in rupees) for each district and year;
  - the sector split of each district's GDDP in the latest year, at current prices.

Years before the 2019-20 district splits are published only for the old 32 districts, so they
are left out: they can't be compared district by district with later years.

Every table is checked: the districts must add up to the STATE row (within 0.5%), and sector
subtotals must match their parts; a mismatch stops the conversion.

Usage:
  python tn_district_income.py                 # newest folder under raw/
  python tn_district_income.py --edition 2023-24
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path
from typing import Any

_REPO_ROOT = Path(__file__).resolve().parent.parent
_SYNC_CONFIG = _REPO_ROOT / "Sync-Config"
if str(_SYNC_CONFIG) not in sys.path:
    sys.path.insert(0, str(_SYNC_CONFIG))

from sync_state import JOB_DISTRICT_INCOME, kolkata_now, record_sync  # noqa: E402
from write_utils import write_json_if_changed  # noqa: E402

BASE_DIR = Path(__file__).resolve().parent
RAW_DIR = BASE_DIR / "raw"
MANIFESTS_DIR = BASE_DIR / "manifests"
SOURCE_URL = "https://des.tn.gov.in/node/346"
EDITION_RE = re.compile(r"^\d{4}-\d{2}$")
YEAR_RE = re.compile(r"(\d{4}-\d{2})")
STATE = "Tamil Nadu"

# Today's 38 districts, spelt as in TN-GOV_Districts/manifests/tn_districts.json.
DISTRICTS = (
    "Ariyalur", "Chengalpattu", "Chennai", "Coimbatore", "Cuddalore", "Dharmapuri", "Dindigul",
    "Erode", "Kallakurichi", "Kancheepuram", "Kanniyakumari", "Karur", "Krishnagiri", "Madurai",
    "Mayiladuthurai", "Nagapattinam", "Namakkal", "Perambalur", "Pudukkottai", "Ramanathapuram",
    "Ranipet", "Salem", "Sivaganga", "Tenkasi", "Thanjavur", "The Nilgiris", "Theni", "Thoothukudi",
    "Tiruchirappalli", "Tirunelveli", "Tirupathur", "Tiruppur", "Tiruvallur", "Tiruvannamalai",
    "Tiruvarur", "Vellore", "Viluppuram", "Virudhunagar",
)  # fmt: skip
# Spellings in the DES report that don't reduce to the same key as the names above.
_ALIASES = {
    "tirupattur": "Tirupathur",
    "nilgris": "The Nilgiris",
    "pudukkotai": "Pudukkottai",
    "sivagangai": "Sivaganga",
    "villupuram": "Viluppuram",
    "kanyakumari": "Kanniyakumari",
    "trichy": "Tiruchirappalli",
    "dindugul": "Dindigul",
}

# Table titles. The sector-wise tables say "THE SECTORWISE GROSS ...", so they don't match TOTAL_TITLE_RE.
TOTAL_TITLE_RE = re.compile(r"STATEMENT SHOWING THE (GROSS|NET) DISTRICT DOMESTIC PRODUCT AT (CURRENT|CONSTANT) PRICES", re.I)
SECTOR_TITLE_RE = re.compile(
    r"STATEMENT SHOWING THE SECTORWISE (GROSS|NET) DISTRICT DOMESTIC PRODUCT AT (CURRENT|CONSTANT)\b.*?FOR THE YEAR\s*(\d{4}-\d{2})",
    re.I,
)
# "12 Thanjavur 3756999 4550331 ..." and "STATE 178807437 ..."
DISTRICT_ROW_RE = re.compile(r"^\d+\s+([A-Za-z][A-Za-z .&'()-]*?)\s+(-?\d+(?:\s+-?\d+)*)$")
STATE_ROW_RE = re.compile(r"^STATE\s+(-?\d+(?:\s+-?\d+)*)$", re.I)
NUMBERS_ONLY_RE = re.compile(r"^-?\d+(?:\s+-?\d+)*$")

# Sector-wise tables: columns 3-14 on the first page (with district names), 15-27 on the second.
SECTOR_COLUMNS = (
    "Agriculture", "Livestock", "Forestry & logging", "Fishing", "Agriculture & allied",
    "Mining & quarrying", "Primary", "Manufacturing", "Electricity, gas, water & utilities",
    "Construction", "Secondary", "Industry",
    "Trade, repair, hotels & restaurants", "Railways", "Other transport", "Storage",
    "Communication & broadcasting", "Financial services", "Real estate & dwellings",
    "Public administration", "Other services", "Tertiary", "Gross value added",
    "Gross domestic product", "Per person income (₹)",
)  # fmt: skip
FIRST_PAGE_COLUMNS = 12
SECOND_PAGE_COLUMNS = len(SECTOR_COLUMNS) - FIRST_PAGE_COLUMNS
# Subtotals checked in every sector row: (total column, part columns), as column indexes above.
SECTOR_CHECKS = ((4, (0, 1, 2, 3)), (6, (4, 5)), (10, (7, 8, 9)), (21, tuple(range(12, 21))))
SUM_TOLERANCE = 0.005


class ParseError(RuntimeError):
    pass


def _key(name: str) -> str:
    key = re.sub(r"[^a-z]", "", name.lower())
    key = re.sub(r"^the", "", key)
    return re.sub(r"^thiru", "tiru", key)


_CANONICAL = {_key(d): d for d in DISTRICTS} | _ALIASES


def canonical_district(name: str) -> str:
    try:
        return _CANONICAL[_key(name)]
    except KeyError:
        raise ParseError(f"unknown district name {name!r}") from None


def _ints(text: str) -> list[int]:
    return [int(x) for x in text.split()]


def _check_state_total(label: str, rows: dict[str, list[int]], state: list[int]) -> None:
    for i, total in enumerate(state):
        added = sum(values[i] for values in rows.values())
        if total and abs(added - total) > abs(total) * SUM_TOLERANCE:
            raise ParseError(f"{label}: districts add up to {added}, STATE row says {total} (column {i + 1})")


def parse_total_page(text: str) -> tuple[list[str], dict[str, list[int]], list[int]] | None:
    """One page of Table 1/3: (years, {district: values}, state values); None for old-district pages."""
    years: list[str] = []
    rows: dict[str, list[int]] = {}
    state: list[int] = []
    for line in (ln.strip() for ln in text.splitlines()):
        # Column header: "District 2011-12 ..." or "Sl.No District 2020-21 ..." (not the title, which has a year too)
        if not years and re.match(r"^(Sl\.?\s*(No\.?)?\s*)?District\b", line, re.I):
            years = YEAR_RE.findall(line)
            continue
        if m := STATE_ROW_RE.match(line):
            state = _ints(m.group(1))
        elif years and (m := DISTRICT_ROW_RE.match(line)):
            values = _ints(m.group(2))
            if len(values) != len(years):
                raise ParseError(f"{m.group(1)}: {len(values)} values for {len(years)} years")
            rows[m.group(1)] = values
    if not years or not state:
        raise ParseError("page has no year header or no STATE row")
    if len(rows) != len(DISTRICTS):
        return None  # 2011-12 to 2019-20 are published for the old 32 districts only
    named = {canonical_district(name): values for name, values in rows.items()}
    if len(named) != len(DISTRICTS):
        raise ParseError("two rows map to the same district")
    return years, named, state


def parse_sector_pages(first: str, second: str) -> dict[str, list[int]]:
    """Both pages of one sector-wise table: {district or STATE: the 25 columns}."""
    names: list[str] = []
    left: list[list[int]] = []
    for line in (ln.strip() for ln in first.splitlines()):
        m = STATE_ROW_RE.match(line)
        if m or (m := DISTRICT_ROW_RE.match(line)):
            name, values = (STATE, _ints(m.group(1))) if m.re is STATE_ROW_RE else (m.group(1), _ints(m.group(2)))
            if len(values) != FIRST_PAGE_COLUMNS:
                raise ParseError(f"{name}: {len(values)} values on the first page, expected {FIRST_PAGE_COLUMNS}")
            names.append(name if name == STATE else canonical_district(name))
            left.append(values)
    column_numbers = list(range(FIRST_PAGE_COLUMNS + 3, FIRST_PAGE_COLUMNS + 3 + SECOND_PAGE_COLUMNS))
    right = [
        _ints(line)
        for line in (ln.strip() for ln in second.splitlines())
        if NUMBERS_ONLY_RE.match(line) and len(line.split()) == SECOND_PAGE_COLUMNS and _ints(line) != column_numbers
    ]
    if len(names) != len(DISTRICTS) + 1 or len(right) != len(names):
        raise ParseError(f"sector table: {len(names)} named rows, {len(right)} rows on the second page")
    table = {name: a + b for name, a, b in zip(names, left, right)}
    for name, values in table.items():
        for total, parts in SECTOR_CHECKS:
            added = sum(values[p] for p in parts)
            if abs(added - values[total]) > max(2, abs(values[total]) * SUM_TOLERANCE):
                raise ParseError(f"sector table, {name}: {SECTOR_COLUMNS[total]} is {values[total]}, parts add to {added}")
    rows = {k: v for k, v in table.items() if k != STATE}
    # Per person income (last column) is a ratio, so it isn't added up.
    _check_state_total("sector table", {k: v[:-1] for k, v in rows.items()}, table[STATE][:-1])
    return table


def parse_report(pages: list[str]) -> dict[str, Any]:
    """Turn the report's page texts into the manifest body (everything but the metadata)."""
    series: dict[str, dict[str, Any]] = {}
    for i, text in enumerate(pages):
        m = TOTAL_TITLE_RE.search(text)
        if not m:
            continue
        name = f"{'gddp' if m.group(1).upper() == 'GROSS' else 'nddp'}_{m.group(2).lower()}"
        try:
            page = parse_total_page(text)
        except ParseError as exc:
            raise ParseError(f"page {i + 1} ({name}): {exc}") from None
        if page is None:
            continue
        years, rows, state = page
        _check_state_total(f"page {i + 1} ({name})", rows, state)
        entry = series.setdefault(name, {"years": [], "values": {d: [] for d in (*DISTRICTS, STATE)}})
        entry["years"].extend(years)
        for district in DISTRICTS:
            entry["values"][district].extend(rows[district])
        entry["values"][STATE].extend(state)

    expected = {"gddp_current", "gddp_constant", "nddp_current", "nddp_constant"}
    if set(series) != expected:
        raise ParseError(f"tables found: {sorted(series)}; expected {sorted(expected)}")
    years = series["gddp_current"]["years"]
    if any(s["years"] != years for s in series.values()):
        raise ParseError("the four tables don't cover the same years")

    # Sector-wise tables come as two pages with the same title; keep the current-price ones we need.
    sector_pages: dict[tuple[str, str], list[str]] = {}
    for text in pages:
        if (m := SECTOR_TITLE_RE.search(re.sub(r"\s+", " ", text))) and m.group(2).upper() == "CURRENT":
            sector_pages.setdefault((m.group(1).upper(), m.group(3)), []).append(text)

    def sector_table(kind: str, year: str) -> dict[str, list[int]]:
        found = sector_pages.get((kind, year), [])
        if len(found) != 2:
            raise ParseError(f"{kind} sector table for {year}: found {len(found)} pages, expected 2")
        try:
            return parse_sector_pages(*found)
        except ParseError as exc:
            raise ParseError(f"{kind} sector table for {year}: {exc}") from None

    per_capita = {d: [] for d in (*DISTRICTS, STATE)}
    for year in years:
        table = sector_table("NET", year)
        for name in per_capita:
            per_capita[name].append(table[name][-1])
    latest = years[-1]
    sectors = sector_table("GROSS", latest)

    return {
        "districts": list(DISTRICTS),
        "years": years,
        "series": {name: series[name]["values"] for name in sorted(expected)},
        "per_capita_income": per_capita,
        "sectors": {
            "year": latest,
            "prices": "current",
            "columns": list(SECTOR_COLUMNS[:-1]),
            "values": {name: values[:-1] for name, values in sectors.items()},
        },
    }


def latest_edition(raw_dir: Path) -> Path:
    editions = sorted(p for p in raw_dir.iterdir() if p.is_dir() and EDITION_RE.match(p.name)) if raw_dir.is_dir() else []
    if not editions:
        raise ParseError(f"no edition folder (YYYY-YY) under {raw_dir}")
    return editions[-1]


def read_pdf_pages(edition_dir: Path) -> tuple[Path, list[str]]:
    pdfs = sorted(edition_dir.glob("*.pdf"))
    if len(pdfs) != 1:
        raise ParseError(f"expected one PDF in {edition_dir}, found {len(pdfs)}")
    import pdfplumber  # only needed here, so the parsing code can be tested without it

    with pdfplumber.open(pdfs[0]) as pdf:
        return pdfs[0], [page.extract_text() or "" for page in pdf.pages]


def build_manifest(edition: str, body: dict[str, Any], converted_at: str) -> dict[str, Any]:
    return {
        "dataset": "district_income",
        "title": "District Income Estimates, Tamil Nadu (Department of Economics and Statistics)",
        "description": (
            "Gross and net district domestic product of Tamil Nadu's 38 districts at current and constant "
            "(2011-12) prices, per person income, and the sector split of each district's output. "
            "Values in ₹ lakh except per person income (₹). The latest year is provisional."
        ),
        "state": STATE,
        "edition": edition,
        "base_year": "2011-12",
        "unit": "₹ lakh",
        "provisional_years": [body["years"][-1]],
        "source": "Department of Economics and Statistics, Government of Tamil Nadu",
        "source_url": SOURCE_URL,
        "converted_at": converted_at,
        "value_count": sum(len(v) for s in body["series"].values() for v in s.values())
        + sum(len(v) for v in body["per_capita_income"].values())
        + sum(len(v) for v in body["sectors"]["values"].values()),
        **body,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--edition", help="edition folder under raw/ (YYYY-YY); default the newest")
    parser.add_argument("--output-dir", type=Path, default=MANIFESTS_DIR)
    args = parser.parse_args(argv)

    try:
        edition_dir = RAW_DIR / args.edition if args.edition else latest_edition(RAW_DIR)
        pdf, pages = read_pdf_pages(edition_dir)
        body = parse_report(pages)
    except ParseError as exc:
        print(f"ERROR: district income: {exc}", file=sys.stderr)
        return 1
    manifest = build_manifest(edition_dir.name, body, kolkata_now().isoformat(timespec="seconds"))
    out = args.output_dir / "district_income.json"
    changed = write_json_if_changed(out, manifest, volatile_top_level_keys={"converted_at"})
    print(
        f"District income {edition_dir.name} ({pdf.name}): {len(body['years'])} years "
        f"({body['years'][0]} to {body['years'][-1]}), {manifest['value_count']} values "
        f"({'updated' if changed else 'unchanged'}) -> {out.name}"
    )
    record_sync(JOB_DISTRICT_INCOME, extra={"edition": edition_dir.name, "values": manifest["value_count"]})
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
