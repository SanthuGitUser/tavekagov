"""Tests for TN-Constituencies/build_constituencies.py."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

_DIR = Path(__file__).resolve().parent.parent / "TN-Constituencies"
sys.path.insert(0, str(_DIR))

import build_constituencies as bc  # noqa: E402
import check_wikipedia as cw  # noqa: E402


@pytest.mark.parametrize(
    ("raw", "tidy"),
    [
        ("S.VIJAYAKUMAR", "S. Vijayakumar"),
        ("VEERAMANI K.C.", "K.C. Veeramani"),
        ("DR.PRABHU. TK", "T.K. Prabhu"),
        ("MUKKUR N. SUBRAMANIAN", "Mukkur N. Subramanian"),
        ("P .MATHANRAJA", "P. Mathanraja"),
        ("Thiru K A. Sengottaiyan", "K.A. Sengottaiyan"),
        ("VANNI ARASU", "Vanni Arasu"),
    ],
)
def test_tidy_name(raw, tidy):
    assert bc.tidy_name(raw) == tidy


def test_manifest_is_up_to_date():
    manifest, unmatched = bc.build()
    assert json.loads(bc.OUTPUT.read_text(encoding="utf-8")) == manifest
    assert unmatched == []


def test_later_election_and_vacancy_replace_the_may_winner():
    seats = {c["ac_number"]: c for c in bc.build()[0]["constituencies"]}
    assert seats[35]["party"] == "TVK"  # AIADMK in May, TVK in the October bye-election
    assert seats[141]["member_name"] == "Vacant"
    assert seats[141]["party"] is None
    assert seats[12]["member_name"] == "C. Joseph Vijay"


def test_reservations_match_the_delimitation_order():
    reserved = [c["reserved_category"] for c in bc.build()[0]["constituencies"]]
    assert (reserved.count("SC"), reserved.count("ST")) == (44, 2)


def test_same_named_ministers_are_told_apart_by_initials():
    members = {1: "KUMAR. R", 2: "KUMAR. S", 3: "RAVI"}
    assert bc.minister_seats(["Dr Kumar. R", "Thiru Nobody"], members) == ({1}, ["Thiru Nobody"])


def _wikipedia(**changes: dict) -> str:
    """A members table that agrees with our manifest, except for the seats in `changes`."""
    codes = {code: name for name, code in bc.PARTY_CODES.items()}
    rows = []
    for seat in json.loads(bc.OUTPUT.read_text(encoding="utf-8"))["constituencies"]:
        seat = {**seat, **changes.get(f"ac{seat['ac_number']}", {})}
        head = f"|[[{seat['district']} district|x]]\n|{seat['ac_number']}\n|[[S{seat['ac_number']} Assembly constituency|x]]\n"
        if seat["vacancy"]:
            rows.append(head + "|colspan=\"5\"|''[[Casual vacancy|Vacant]]''\n|note")
        else:
            party = codes.get(seat["party"], seat["party"])
            rows.append(head + f"|[[Someone]]\n|{{{{Party name with color|{party}}}}}\n|note")
    return "== Members ==\n{|\n!District\n|-\n" + "\n|-\n".join(rows) + "\n|}"


def _compare(text: str) -> list[str]:
    return cw.differences(text, json.loads(bc.OUTPUT.read_text(encoding="utf-8"))["constituencies"])


def test_wikipedia_check_is_quiet_when_nothing_changed():
    assert _compare(_wikipedia()) == []


def test_wikipedia_check_reports_vacancies_and_moves():
    gone = {"since": "2027-01-01", "reason": "x"}
    found = _compare(
        _wikipedia(
            ac1={"vacancy": gone},
            ac141={"vacancy": None, "party": "TVK"},
            ac3={"party": "TVK"},
            ac5={"district": "Chennai"},
        )
    )
    assert [f.split(" on Wikipedia")[0] for f in found] == [
        "Gummidipoondi (AC 1) is vacant",
        "Tiruttani (AC 3) is TVK",
        "Poonamallee (AC 5) is in Chennai",
        "Tiruchirappalli (East) (AC 141) is filled",
    ]


def test_merged_cells_are_repeated_and_the_last_row_wins():
    text = _wikipedia()
    start = text.index("|[[Tiruvallur district|x]]\n|1\n")
    end = text.index("|-", start)
    two_rows = (
        "|rowspan=2|[[Tiruvallur district|x]]\n|rowspan=2|1\n|rowspan=2|[[S1 Assembly constituency|x]]\n"
        "|[[Old]]\n|{{Party name with color|Tamilaga Vettri Kazhagam}}\n|\n"
        "|-\n|colspan=\"5\"|''Vacant''\n|resigned\n"
    )
    seats = cw.parse_members(text[:start] + two_rows + text[end:])
    assert seats[1] == {"district": "Tiruvallur", "party": None, "vacant": True}


def test_wikipedia_check_refuses_a_changed_layout():
    with pytest.raises(ValueError, match="layout"):
        cw.parse_members("== Members ==\n{|\n|-\n|a\n|}")
