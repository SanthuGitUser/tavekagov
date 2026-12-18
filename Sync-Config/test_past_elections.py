"""Tests for the one-time import of the 2021 results from Wikipedia."""

from __future__ import annotations

import importlib.util
from pathlib import Path

import pytest

_ROOT = Path(__file__).resolve().parent.parent


def _load(rel: str):
    path = _ROOT / rel
    spec = importlib.util.spec_from_file_location(path.stem, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


results = _load("TN-Election-Results/import_2021_results_once.py")

_WIKITEXT = """
=== By constituency ===
{| class="wikitable"
! No.
! Name
|-
| rowspan="2" | [[Thiruvallur district|Thiruvallur]]
| 1
| [[Ponneri Assembly constituency|Ponneri]] (SC)<ref name="x">note | pipe</ref>
|78.68
|[[Durai Chandrasekar]]
|{{party name with color|Indian National Congress}}

|94,528
|44.94
|P. Balaraman
| {{party name with color|All India Anna Dravida Munnetra Kazhagam|shortname=ADMK}}
 || 84,839 ||40.33
|style="background:{{party color|Indian National Congress}} ; color:white;"|9,689
|-
! 2
| [[Harur Assembly constituency|Harur]]
|79.39
|V. Sampathkumar
|{{party name with color|All India Anna Dravida Munnetra Kazhagam|shortname=ADMK}}
|99,061
|49.89
|A. Kumar
|style="background:{{party color|Communist Party of India (Marxist)}}"|
|[[Communist Party of India (Marxist)|CPI(M)]]
|68,699
|34.60
|30,362
|}

== Next ==
"""


def test_parse_results_handles_mixed_cell_styles():
    first, second = results.parse_results(_WIKITEXT)
    assert (first["ac_number"], first["name"], first["turnout"]) == (1, "Ponneri", 78.68)
    assert first["winner"] == {
        "name": "Durai Chandrasekar", "party": "Indian National Congress", "votes": 94528, "share": 44.94,
    }
    assert first["runner_up"]["votes"] == 84839 and first["printed_margin"] == 9689
    assert second["runner_up"]["party"] == "Communist Party of India (Marxist)"


def test_finish_rejects_an_incomplete_table():
    with pytest.raises(ValueError, match="Expected seats"):
        results.finish(results.parse_results(_WIKITEXT))
