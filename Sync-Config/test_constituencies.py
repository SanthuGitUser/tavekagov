"""Tests for TN-Constituencies/build_constituencies.py."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

_DIR = Path(__file__).resolve().parent.parent / "TN-Constituencies"
sys.path.insert(0, str(_DIR))

import build_constituencies as bc  # noqa: E402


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
