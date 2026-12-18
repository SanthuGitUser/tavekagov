#!/usr/bin/env python3
"""
Compare our seats and MLAs with Wikipedia's members table, and say what to update.

Wikipedia is quick to record deaths, resignations and bye-elections. This only reports
differences (it never changes data), because an edit there can be wrong: check the news,
then update vacancies.csv or the election results. Run every morning by
Sync-Config/check_sync_alerts.py, which opens a GitHub issue when something differs.

  python TN-Constituencies/check_wikipedia.py
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

_DIR = Path(__file__).resolve().parent
for _path in (_DIR, _DIR.parent / "Sync-Config"):
    if str(_path) not in sys.path:
        sys.path.insert(0, str(_path))

from build_constituencies import OUTPUT, PARTY_CODES  # noqa: E402

PAGE = "https://en.wikipedia.org/wiki/17th_Tamil_Nadu_Assembly"
RAW_URL = "https://en.wikipedia.org/w/index.php?title=17th_Tamil_Nadu_Assembly&action=raw"

#: Wikipedia's district names that differ from tn.gov.in's, which the site uses.
DISTRICT_NAMES = {"Kanchipuram": "Kancheepuram", "Nilgiris": "The Nilgiris", "Kanyakumari": "Kanniyakumari"}

#: Seats whose party differs on purpose: we show the party the member was elected for.
#: 167 Mannargudi: S. Kamaraj, elected for AMMK, was expelled and sits as an independent.
PARTY_EXCEPTIONS = {167}

_NOISE = re.compile(r"<!--.*?-->|<ref[^>]*/>|<ref.*?</ref>|<section[^>]*/>", re.DOTALL)
_SPAN = re.compile(r"(row|col)span\s*=\s*\"?(\d+)")
_PARTY = re.compile(r"\{\{\s*(?:Full )?[Pp]arty name with colou?r\s*\|([^|}]*)")


def _table_rows(text: str) -> list[list[str]]:
    """The members table as full rows, with cells that span several rows repeated."""
    table = text[text.index("== Members ==") :]
    table = _NOISE.sub("", table[table.index("{|") : table.index("\n|}")])
    rows: list[list[str]] = []
    spans: dict[int, tuple[int, str]] = {}  # column -> (rows still covered, cell)
    for chunk in re.split(r"^\|-.*$", table, flags=re.MULTILINE)[1:]:
        cells = re.split(r"^\||\|\|", chunk, flags=re.MULTILINE)[1:]
        if not cells:
            continue
        row: list[str] = []
        pending = list(cells)
        while pending or spans.get(len(row), (0, ""))[0]:
            col = len(row)
            left, held = spans.get(col, (0, ""))
            if left:
                spans[col] = (left - 1, held)
                row.append(held)
                continue
            cell = pending.pop(0).strip()
            found = {kind: int(n) for kind, n in _SPAN.findall(cell)}
            # The party template fills two columns (colour and name).
            width = found.get("col", 2 if _PARTY.search(cell) else 1)
            for offset in range(width):
                spans[col + offset] = (found.get("row", 1) - 1, cell)
                row.append(cell)
        rows.append(row)
    return rows


def _vacancy_list(text: str) -> set[str]:
    """Seats under "Vacant" in the party summary, which is often updated before the members table."""
    summary = text[: text.index("== Members ==")]
    block = re.search(r"\|Vacant\]\]'''.*?^\|-", summary, flags=re.DOTALL | re.MULTILINE)
    return set(re.findall(r"\[\[([^|\]]+ Assembly constituency)", block.group(0))) if block else set()


def parse_members(text: str) -> dict[int, dict[str, Any]]:
    """{seat number: district, party code (None when vacant) and vacant}. A seat's last row is current."""
    listed_vacant = _vacancy_list(text)
    seats: dict[int, dict[str, Any]] = {}
    for row in _table_rows(text):
        number = re.search(r"(\d+)\s*$", row[1]) if len(row) > 4 else None
        district = re.search(r"\[\[([^|\]]+?) district", row[0])
        if not number or not district:
            continue
        party = _PARTY.search(row[4])
        name = district.group(1)
        link = re.search(r"\[\[([^|\]]+)", row[2])
        seats[int(number.group(1))] = {
            "district": DISTRICT_NAMES.get(name, name),
            "party": PARTY_CODES.get(party.group(1).strip(), party.group(1).strip()) if party else None,
            "vacant": "vacan" in row[3].lower() or bool(link and link.group(1) in listed_vacant),
        }
    if sorted(seats) != list(range(1, 235)):
        raise ValueError(f"read {len(seats)} of 234 seats; the table's layout may have changed")
    return seats


def differences(text: str, constituencies: list[dict[str, Any]]) -> list[str]:
    """What Wikipedia says differently about each seat, in plain words."""
    wiki = parse_members(text)
    found = []
    for ours in constituencies:
        theirs = wiki[ours["ac_number"]]
        seat = f"{ours['name'].title()} (AC {ours['ac_number']})"
        if theirs["vacant"] and not ours["vacancy"]:
            found.append(f"{seat} is vacant on Wikipedia; we show {ours['member_name']}")
        elif ours["vacancy"] and not theirs["vacant"]:
            found.append(f"{seat} is filled on Wikipedia ({theirs['party']}); we show it as vacant")
        elif not ours["vacancy"] and theirs["party"] != ours["party"] and ours["ac_number"] not in PARTY_EXCEPTIONS:
            found.append(f"{seat} is {theirs['party']} on Wikipedia; we show {ours['party']}")
        if theirs["district"] != ours["district"]:
            found.append(f"{seat} is in {theirs['district']} on Wikipedia; we show {ours['district']}")
    return found


def check() -> list[str]:
    from http_client import build_retry_session

    session = build_retry_session(
        headers={"User-Agent": "tn-open-data-check/1.0"}, total_retries=1, backoff_factor=1
    )
    response = session.get(RAW_URL, timeout=(15, 30))
    response.raise_for_status()
    return differences(response.text, json.loads(OUTPUT.read_text(encoding="utf-8"))["constituencies"])


if __name__ == "__main__":
    for line in check() or ["Seats and MLAs agree with Wikipedia."]:
        print(line)
