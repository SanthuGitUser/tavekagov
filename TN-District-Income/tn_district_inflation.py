"""
District-wise consumer price inflation for Tamil Nadu, from the Department of Economics and Statistics.

DES compiles a state consumer price index (base 2019-20 = 100) and publishes year-on-year
inflation for each district, rural, urban and combined, as a PDF linked from its downloads page
(https://des.tn.gov.in/node/346, "CPI (RUC) State series Inflation"). This script finds that
link, downloads the PDF into raw/inflation/ when it is new, and writes
manifests/district_inflation.json.

The tables cover the 32 districts that existed before the 2019-20 splits; Chengalpattu,
Tirupathur, Ranipet, Kallakurichi, Tenkasi and Mayiladuthurai are not published separately.

The DES site is often slow or down: if the page or PDF can't be fetched, the newest PDF already
in raw/inflation/ is converted instead, and the run still succeeds.

Usage:
  python tn_district_inflation.py               # check for a newer PDF, then convert
  python tn_district_inflation.py --offline     # convert the newest saved PDF only
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path
from typing import Any
from urllib.parse import unquote, urljoin

_REPO_ROOT = Path(__file__).resolve().parent.parent
_SYNC_CONFIG = _REPO_ROOT / "Sync-Config"
for _path in (str(_SYNC_CONFIG), str(Path(__file__).resolve().parent)):
    if _path not in sys.path:
        sys.path.insert(0, _path)

from http_client import build_retry_session  # noqa: E402
from sync_state import JOB_DISTRICT_INFLATION, kolkata_now, record_sync  # noqa: E402
from tn_district_income import ParseError, canonical_district  # noqa: E402
from write_utils import write_json_if_changed  # noqa: E402

BASE_DIR = Path(__file__).resolve().parent
RAW_DIR = BASE_DIR / "raw" / "inflation"
MANIFESTS_DIR = BASE_DIR / "manifests"
DOWNLOADS_PAGE = "https://des.tn.gov.in/node/346"
STATE = "Tamil Nadu"
USER_AGENT = "tavekagov-sync (open data)"
MAX_PDF_BYTES = 30 * 1024 * 1024
DES_TIMEOUT = (20, 90)

# The download link: ".../CPI (RUC) State series Inflation from Jan 23 to May 2026.pdf"
LINK_RE = re.compile(r'href="([^"]+\.pdf)"', re.I)
INFLATION_LINK_RE = re.compile(r"state\s*series.*inflation", re.I)
KIND_RE = re.compile(r"\b(Rural|Urban|Combined)\s+inflation", re.I)
MONTH_RE = re.compile(r"\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)'(\d{2})\b")
MONTHS = {m: i for i, m in enumerate(("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"), 1)}
VALUE = r"(?:-?\d+(?:\.\d+)?|-)"
ROW_RE = re.compile(rf"^\d+\s+([A-Za-z][A-Za-z .]*?)\s+((?:{VALUE}\s*)+)$")
STATE_ROW_RE = re.compile(rf"^Tamil\s*nadu\s+((?:{VALUE}\s*)+)$", re.I)
DISTRICT_COUNT = 32


def _values(text: str) -> list[float | None]:
    return [None if v == "-" else float(v) for v in text.split()]


def parse_page(text: str) -> tuple[str, list[str], dict[str, list[float | None]]] | None:
    """One page: (rural|urban|combined, ["2026-01", ...], {district or STATE: values}); None if not a table."""
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    kind = next((m.group(1).lower() for ln in lines[:3] if (m := KIND_RE.search(ln))), None)
    header = next((ln for ln in lines if "Name of the District" in ln), None)
    if kind is None or header is None:
        return None
    months = [f"20{y}-{MONTHS[m]:02d}" for m, y in MONTH_RE.findall(header)]
    rows: dict[str, list[float | None]] = {}
    for line in lines:
        if m := STATE_ROW_RE.match(line):
            name, values = STATE, _values(m.group(1))
        elif m := ROW_RE.match(line):
            name, values = canonical_district(m.group(1)), _values(m.group(2))
        else:
            continue
        if len(values) != len(months):
            raise ParseError(f"{kind} {months[0] if months else '?'}: {name} has {len(values)} values for {len(months)} months")
        rows[name] = values
    if STATE not in rows or len(rows) != DISTRICT_COUNT + 1:
        raise ParseError(f"{kind} {months[0] if months else '?'}: {len(rows) - 1} districts, expected {DISTRICT_COUNT} and a Tamil Nadu row")
    return kind, months, rows


def parse_report(pages: list[str]) -> dict[str, Any]:
    series: dict[str, dict[str, dict[str, float | None]]] = {"rural": {}, "urban": {}, "combined": {}}
    for i, text in enumerate(pages):
        try:
            page = parse_page(text)
        except ParseError as exc:
            raise ParseError(f"page {i + 1}: {exc}") from None
        if page is None:
            continue
        kind, months, rows = page
        for name, values in rows.items():
            series[kind].setdefault(name, {}).update(zip(months, values))
    months = sorted({m for by_name in series.values() for values in by_name.values() for m in values})
    if not months:
        raise ParseError("no inflation tables found")
    districts = sorted(n for n in series["combined"] if n != STATE)
    for kind, by_name in series.items():
        if sorted(n for n in by_name if n != STATE) != districts:
            raise ParseError(f"{kind} tables list different districts from the combined tables")
        for name, values in by_name.items():
            if missing := [m for m in months if m not in values]:
                raise ParseError(f"{kind}, {name}: no value for {', '.join(missing[:3])}")
    return {
        "months": months,
        "districts": districts,
        "series": {kind: {name: [by_name[name][m] for m in months] for name in (*districts, STATE)} for kind, by_name in series.items()},
    }


def find_pdf_link(page_html: str) -> str | None:
    for href in LINK_RE.findall(page_html):
        if INFLATION_LINK_RE.search(unquote(href)):
            return urljoin(DOWNLOADS_PAGE, href)
    return None


def download_latest(raw_dir: Path) -> Path | None:
    """Save the PDF linked from the DES page if it isn't saved yet; None if DES can't be reached."""
    # DES is often down: fail fast and fall back to the saved PDF instead of stalling the sync.
    session = build_retry_session(headers={"User-Agent": USER_AGENT}, total_retries=2, backoff_factor=2)
    try:
        page = session.get(DOWNLOADS_PAGE, timeout=DES_TIMEOUT)
        page.raise_for_status()
        url = find_pdf_link(page.text)
        if url is None:
            print("WARNING: district inflation: no inflation PDF linked on the DES downloads page", file=sys.stderr)
            return None
        name = re.sub(r"[^A-Za-z0-9._-]+", "_", unquote(url.rsplit("/", 1)[-1]))
        target = raw_dir / name
        if target.exists():
            return target
        pdf = session.get(url, timeout=DES_TIMEOUT)
        pdf.raise_for_status()
        if not pdf.content.startswith(b"%PDF") or len(pdf.content) > MAX_PDF_BYTES:
            print(f"WARNING: district inflation: {url} is not a PDF of a sensible size", file=sys.stderr)
            return None
        raw_dir.mkdir(parents=True, exist_ok=True)
        target.write_bytes(pdf.content)
        print(f"District inflation: saved {target.name}")
        return target
    except Exception as exc:  # DES is often unreachable; fall back to the saved PDF
        print(f"WARNING: district inflation: DES not reachable ({exc}); using the saved PDF", file=sys.stderr)
        return None


def newest_saved(raw_dir: Path) -> Path | None:
    pdfs = sorted(raw_dir.glob("*.pdf"), key=lambda p: p.stat().st_mtime) if raw_dir.is_dir() else []
    return pdfs[-1] if pdfs else None


def read_pages(pdf: Path) -> list[str]:
    import pdfplumber

    with pdfplumber.open(pdf) as doc:
        return [page.extract_text() or "" for page in doc.pages]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--offline", action="store_true", help="don't contact DES; convert the newest saved PDF")
    parser.add_argument("--output-dir", type=Path, default=MANIFESTS_DIR)
    args = parser.parse_args(argv)

    pdf = None if args.offline else download_latest(RAW_DIR)
    pdf = pdf or newest_saved(RAW_DIR)
    if pdf is None:
        print(f"ERROR: district inflation: no PDF in {RAW_DIR} and DES not reachable", file=sys.stderr)
        return 1
    try:
        body = parse_report(read_pages(pdf))
    except ParseError as exc:
        print(f"ERROR: district inflation ({pdf.name}): {exc}", file=sys.stderr)
        return 1
    manifest = {
        "dataset": "district_inflation",
        "title": "District-wise consumer price inflation, Tamil Nadu (Department of Economics and Statistics)",
        "description": (
            "Year-on-year change in the state consumer price index (base 2019-20 = 100) for each district, "
            "rural, urban and combined, per cent. Covers the 32 districts that existed before 2019-20."
        ),
        "state": STATE,
        "base_year": "2019-20",
        "unit": "per cent",
        "source": "Department of Economics and Statistics, Government of Tamil Nadu",
        "source_url": DOWNLOADS_PAGE,
        "source_file": pdf.name,
        "converted_at": kolkata_now().isoformat(timespec="seconds"),
        **body,
    }
    out = args.output_dir / "district_inflation.json"
    changed = write_json_if_changed(out, manifest, volatile_top_level_keys={"converted_at"})
    print(
        f"District inflation ({pdf.name}): {len(body['districts'])} districts, {body['months'][0]} to "
        f"{body['months'][-1]} ({'updated' if changed else 'unchanged'}) -> {out.name}"
    )
    record_sync(JOB_DISTRICT_INFLATION, extra={"latest_month": body["months"][-1]})
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
