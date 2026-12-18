"""
Import the 2021 Assembly election winners, runners-up and turnout (one-time).

The ECI result pages for 2021 are offline, so this reads the "By constituency"
table of the Wikipedia article (CC BY-SA 4.0) and writes
manifests/tn_assembly_2021_summary.json. The import fails if a seat is missing;
rows whose printed margin differs from winner minus runner-up votes are listed,
and the manifest always stores the calculated margin.

Usage:
  python import_2021_results_once.py
  python import_2021_results_once.py --input page.wikitext
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

_HERE = Path(__file__).resolve().parent
_OUTPUT = _HERE / "manifests" / "tn_assembly_2021_summary.json"
PAGE = "2021_Tamil_Nadu_Legislative_Assembly_election"
SOURCE_URL = f"https://en.wikipedia.org/wiki/{PAGE}"
RAW_URL = f"https://en.wikipedia.org/w/index.php?title={PAGE}&action=raw"
SEATS = 234

# Corrections to the table: (seat, side) -> fields.
_FIXES: dict[tuple[int, str], dict[str, Any]] = {
    # E. R. Eswaran (KMDK) stood on the DMK's symbol. Other allies on that symbol are
    # already listed as DMK, as the ECI does.
    (96, "winner"): {"party": "Dravida Munnetra Kazhagam"},
    # The seat's own article has 90,595 votes, which fits the printed vote shares.
    (132, "winner"): {"votes": 90595, "share": 46.86},
    (132, "runner_up"): {"share": 37.68},
    # S. Gunasekaran stood for the CPI (his own article is titled so), not the CPI(M).
    (186, "runner_up"): {"party": "Communist Party of India"},
}


_PARTY_RE = re.compile(r"\{\{\s*(?:full )?party name with colou?r\s*\|\s*([^|}]+)", re.I)
_REF_RE = re.compile(r"<ref[^>/]*/>|<ref.*?</ref>", re.I | re.S)
_LINK_RE = re.compile(r"\[\[(?:[^\]|]*\|)?([^\]]*)\]\]")
_STYLE_RE = re.compile(r"^\s*(?:(?:style|rowspan|colspan|align|bgcolor|class|data-sort-value)\s*=\s*(?:\"[^\"]*\"|\S+)\s*)+\|", re.I)


def _text(cell: str) -> str:
    cell = _LINK_RE.sub(r"\1", _STYLE_RE.sub("", cell))
    cell = re.sub(r"\{\{[^{}]*\}\}|<[^>]+>|'{2,}", "", cell)
    return re.sub(r"\s+", " ", cell).strip()


def _int(cell: str) -> int:
    return int(re.sub(r"[^\d]", "", _text(cell)))


def _party(cell: str) -> str:
    m = _PARTY_RE.search(cell) or re.search(r"\[\[([^\]|]+)", cell)
    return m.group(1).strip() if m else _text(cell)


def _cells(row: str) -> list[str]:
    """Cells start on a new line with "|" or "!", or anywhere after "||"."""
    row = re.split(r"\n\|\}", row)[0]  # end of the table
    cells = [c.strip() for c in re.split(r"(?:^|\n)[|!]|\|\|", row)[1:]]
    # A party shown as a colour swatch plus a link has an extra, empty swatch cell.
    return [c for c in cells if not re.fullmatch(r"style\s*=\s*\"[^\"]*\"\s*\|", c)]


def parse_results(wikitext: str) -> list[dict[str, Any]]:
    """The seats of the detailed results table (the one with votes and turnout)."""
    text = _REF_RE.sub("", wikitext)
    section = re.search(r"^=+\s*By constituency\s*=+\s*$(.*?)(?=^==[^=])", text, re.M | re.S)
    if not section:
        raise ValueError("'By constituency' section not found")
    seats: list[dict[str, Any]] = []
    for row in re.split(r"^\|-.*$", section.group(1), flags=re.M):
        cells = _cells(row)
        at = next((i for i, c in enumerate(cells) if re.fullmatch(r"\d{1,3}", c)), None)
        if at is None:
            continue
        cells = cells[at:]
        if len(cells) != 12:
            raise ValueError(f"Row with {len(cells)} cells: {cells}")
        seats.append(
            {
                "ac_number": _int(cells[0]),
                "name": re.sub(r"\s*\((?:SC|ST)\)$", "", _text(cells[1])),
                "turnout": float(_text(cells[2]).rstrip("%")),
                "winner": {"name": _text(cells[3]), "party": _party(cells[4]),
                           "votes": _int(cells[5]), "share": float(_text(cells[6]).rstrip("%"))},
                "runner_up": {"name": _text(cells[7]), "party": _party(cells[8]),
                              "votes": _int(cells[9]), "share": float(_text(cells[10]).rstrip("%"))},
                "printed_margin": _int(cells[11]),
            }
        )
    return sorted(seats, key=lambda s: s["ac_number"])


def finish(seats: list[dict[str, Any]]) -> list[str]:
    """Replace the printed margin with the calculated one; return the differences."""
    if [s["ac_number"] for s in seats] != list(range(1, SEATS + 1)):
        raise ValueError(f"Expected seats 1-{SEATS}, got {len(seats)} row(s)")
    notes = []
    for s in seats:
        for side in ("winner", "runner_up"):
            s[side].update(_FIXES.get((s["ac_number"], side), {}))
        margin = s["winner"]["votes"] - s["runner_up"]["votes"]
        printed = s.pop("printed_margin")
        if margin <= 0:
            raise ValueError(f"AC {s['ac_number']}: winner has no lead")
        if margin != printed:
            notes.append(f"AC {s['ac_number']} {s['name']}: printed margin {printed}, votes give {margin}")
        s["margin"] = margin
    return notes


def main() -> int:
    parser = argparse.ArgumentParser(description="Import 2021 Assembly results from Wikipedia.")
    parser.add_argument("--input", help="Saved wikitext to read instead of downloading.")
    args = parser.parse_args()
    if args.input:
        wikitext = Path(args.input).read_text(encoding="utf-8")
    else:
        sys.path.insert(0, str(_HERE.parent / "Sync-Config"))
        from http_client import DEFAULT_CONNECT_READ_TIMEOUT, build_retry_session

        session = build_retry_session(headers={"User-Agent": "tn-open-data-import/1.0"})
        resp = session.get(RAW_URL, timeout=DEFAULT_CONNECT_READ_TIMEOUT)
        resp.raise_for_status()
        wikitext = resp.text
    seats = parse_results(wikitext)
    for note in finish(seats):
        print("  " + note)
    manifest = {
        "election_id": "tn-assembly-2021",
        "election_label": "Assembly election April 2021",
        "source_url": SOURCE_URL,
        "licence": "CC BY-SA 4.0",
        "fetchedAt": datetime.now(ZoneInfo("Asia/Kolkata")).isoformat(),
        "count": len(seats),
        "results": seats,
    }
    _OUTPUT.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    print(f"Wrote {len(seats)} seats to {_OUTPUT.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
