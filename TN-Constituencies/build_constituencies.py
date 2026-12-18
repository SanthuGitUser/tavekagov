#!/usr/bin/env python3
"""
Build manifests/tn_constituencies.json: each Assembly seat and its sitting MLA.

Works offline, from files already in this repo:
  - seats.csv: official seat names and SC/ST reservations
  - vacancies.csv: seats now empty, kept by hand. Add a row when an MLA dies or resigns;
    delete it once the bye-election result is in TN-Election-Results.
  - TN-Election-Results: the MLA is the May 2026 winner, or the bye-election winner
  - TN-GOV_Council-Of-Ministers: which MLAs are ministers

The Assembly's own website is not used: its terms ask for permission before copying, and
its robots.txt bars automated access.

  python TN-Constituencies/build_constituencies.py
"""

from __future__ import annotations

import csv
import json
import re
import sys
from pathlib import Path
from typing import Any

_DIR = Path(__file__).resolve().parent
_ROOT = _DIR.parent
for _path in (_ROOT / "Sync-Config", _ROOT / "TN-Map"):
    if str(_path) not in sys.path:
        sys.path.insert(0, str(_path))

from build_constituency_counts import AC_TO_DISTRICT  # noqa: E402
from write_utils import write_json_if_changed  # noqa: E402

RESULTS = _ROOT / "TN-Election-Results" / "manifests"
#: Oldest first: a later election replaces the earlier winner.
ELECTIONS = ("tn_assembly_2026_final_round.json", "tn_assembly_2026_bye_final_round.json")
MINISTERS = _ROOT / "TN-GOV_Council-Of-Ministers" / "manifests" / "tn_ministers.json"
OUTPUT = _DIR / "manifests" / "tn_constituencies.json"

#: Same codes as web/src/lib/partyCodes.ts.
PARTY_CODES = {
    "Tamilaga Vettri Kazhagam": "TVK",
    "Dravida Munnetra Kazhagam": "DMK",
    "All India Anna Dravida Munnetra Kazhagam": "AIADMK",
    "Indian National Congress": "INC",
    "Bharatiya Janata Party": "BJP",
    "Pattali Makkal Katchi": "PMK",
    "Viduthalai Chiruthaigal Katchi": "VCK",
    "Communist Party of India (Marxist)": "CPI(M)",
    "Communist Party of India": "CPI",
    "Indian Union Muslim League": "IUML",
    "Desiya Murpokku Dravida Kazhagam": "DMDK",
    "Amma Makkal Munnettra Kazagam": "AMMK",
}

#: Names the general rule gets wrong.
NAME_FIXES = {
    "ECR P SARAVANAN": "ECR P. Saravanan",
    "SHANMUGAM C VE": "C.Ve. Shanmugam",
    "JEGANATHMISHRA PLA": "P.L.A. Jeganathmishra",
    "VIJAYAKUMAR (A) NAVALPATTU S. VIJI": "Vijayakumar (alias) Navalpattu S. Viji",
}
#: Ministers whose names alone don't point to one seat (two V. Sampath Kumars; a different spelling).
MINISTER_SEATS = {"V. Sampath Kumar": 118, "K. Jagadeshwari": 202}

_TITLES = re.compile(r"^(?:(?:thiru|tmt|selvi|dr|advocate)\b[.\s]*)+", re.IGNORECASE)


def _is_initials(token: str) -> bool:
    """One or two letters, or three without a vowel: "K", "TK", "NSN"."""
    return len(token) <= 2 or (len(token) == 3 and not re.search("[aeiouy]", token, re.IGNORECASE))


def _tokens(raw: str) -> list[str]:
    return [t for t in re.split(r"[.\s,]+", _TITLES.sub("", raw.strip())) if t]


def tidy_name(raw: str) -> str:
    """Counting-sheet names in one style, initials first: "VIGNESH K" -> "K. Vignesh"."""
    if raw in NAME_FIXES:
        return NAME_FIXES[raw]
    tokens = _tokens(raw)
    end = len(tokens)
    while end > 1 and _is_initials(tokens[end - 1]):
        end -= 1
    name = ""
    for token in tokens[end:] + tokens[:end]:
        if _is_initials(token):
            # Initials run together: "K.C. Veeramani".
            name = name if name.endswith(".") or not name else name + " "
            name += "".join(f"{letter}." for letter in token.upper())
        else:
            name += (" " if name else "") + token.capitalize()
    return name


def winner(result: dict[str, Any]) -> dict[str, Any]:
    """The candidate with the most votes in the last round, skipping the total row."""
    rows = result["rounds"][-1]["candidates"]
    return max((c for c in rows if "total" not in (c["name"].lower(), c["party"].lower())), key=lambda c: c["total"])


def minister_seats(names: list[str], members: dict[int, str]) -> tuple[set[int], list[str]]:
    """Seats held by the named ministers, and the names that match no seat or several."""

    def key(name: str) -> str:
        return "".join(t for t in _tokens(name) if not _is_initials(t)).lower()

    def initials(name: str) -> list[str]:
        return sorted("".join(t for t in _tokens(name) if _is_initials(t)).upper())

    seats: set[int] = set()
    unmatched: list[str] = []
    for name in names:
        found = [ac for ac, member in members.items() if key(member) == key(name)]
        if len(found) > 1:
            found = [ac for ac in found if initials(members[ac]) == initials(name)]
        if len(found) != 1 and MINISTER_SEATS.get(tidy_name(name)) in members:
            found = [MINISTER_SEATS[tidy_name(name)]]
        if len(found) == 1:
            seats.add(found[0])
        else:
            unmatched.append(name)
    return seats, unmatched


def _read_csv(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8", newline="") as handle:
        return list(csv.DictReader(handle))


def build() -> tuple[dict[str, Any], list[str]]:
    """The manifest, and the ministers who could not be matched to a seat."""
    winners: dict[int, dict[str, Any]] = {}
    for name in ELECTIONS:
        for result in json.loads((RESULTS / name).read_text(encoding="utf-8"))["results"]:
            winners[result["ac_number"]] = winner(result)
    vacancies = {int(v["ac_number"]): v for v in _read_csv(_DIR / "vacancies.csv")}
    members = {ac: w["name"] for ac, w in winners.items() if ac not in vacancies}
    ministers = json.loads(MINISTERS.read_text(encoding="utf-8"))["ministers"]
    in_council, unmatched = minister_seats([m["name"] for m in ministers], members)

    constituencies = []
    for seat in _read_csv(_DIR / "seats.csv"):
        ac = int(seat["ac_number"])
        vacancy = vacancies.get(ac)
        constituencies.append(
            {
                "ac_number": ac,
                "name": seat["name"],
                "district": AC_TO_DISTRICT[ac],
                "reserved_category": seat["reserved_category"] or None,
                "member_name": "Vacant" if vacancy else tidy_name(winners[ac]["name"]),
                "party": None if vacancy else PARTY_CODES[winners[ac]["party"]],
                "is_minister": ac in in_council,
                "vacancy": {"since": vacancy["since"], "reason": vacancy["reason"]} if vacancy else None,
            }
        )
    if [c["ac_number"] for c in constituencies] != list(range(1, 235)):
        raise ValueError("seats.csv must list seats 1 to 234 in order")
    return {"count": len(constituencies), "constituencies": constituencies}, unmatched


def main() -> int:
    manifest, unmatched = build()
    write_json_if_changed(OUTPUT, manifest)
    vacant = sum(1 for c in manifest["constituencies"] if c["vacancy"])
    print(f"Wrote {OUTPUT}: {manifest['count']} seats, {vacant} vacant.")
    if unmatched:
        print(f"WARNING: ministers not matched to a seat: {', '.join(unmatched)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
