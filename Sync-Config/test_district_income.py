"""Tests for TN-District-Income/tn_district_income.py using made-up page text laid out like the DES report."""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

import pytest

_SCRIPT = Path(__file__).resolve().parent.parent / "TN-District-Income" / "tn_district_income.py"
_spec = importlib.util.spec_from_file_location("tn_district_income", _SCRIPT)
di = importlib.util.module_from_spec(_spec)
sys.modules[_spec.name] = di
_spec.loader.exec_module(di)

# The report's own spellings for a few districts, to exercise the name mapping.
REPORT_NAMES = {"Tiruvallur": "Thiruvallur", "The Nilgiris": "The Nilgris", "Pudukkottai": "Pudukkotai", "Sivaganga": "Sivagangai"}
YEARS = ["2022-23", "2023-24"]


def _name(district: str) -> str:
    return REPORT_NAMES.get(district, district)


def total_page(kind: str, prices: str, years=YEARS, districts=di.DISTRICTS, state_bump=0) -> str:
    lines = [
        "Table-1",
        f"STATEMENT SHOWING THE {kind} DISTRICT DOMESTIC PRODUCT AT {prices} PRICES; BASE YEAR 2011-12",
        "State: Tamil Nadu Rs.in lakhs",
        "Sl.No District " + " ".join(f"{y} (P)" if y == years[-1] else y for y in years),
        "1 2 " + " ".join(str(i + 3) for i in range(len(years))),
    ]
    for i, d in enumerate(districts, 1):
        lines.append(f"{i} {_name(d)} " + " ".join(str(100 * i + j) for j in range(len(years))))
    state = [sum(100 * i + j for i in range(1, len(districts) + 1)) + state_bump for j in range(len(years))]
    lines.append("STATE " + " ".join(map(str, state)))
    return "\n".join(lines)


def sector_row(i: int) -> list[int]:
    parts = [i, 2 * i, 3, 4]  # agriculture, livestock, forestry, fishing
    allied = sum(parts)
    mining = 5
    primary = allied + mining
    secondary_parts = [10 * i, 6, 7]
    secondary = sum(secondary_parts)
    tertiary_parts = [i, 1, 2, 3, 4, 5, 6, 7, 8]
    tertiary = sum(tertiary_parts)
    gva = primary + secondary + tertiary
    return [*parts, allied, mining, primary, *secondary_parts, secondary, mining + secondary, *tertiary_parts, tertiary, gva, gva + 9, 1000 * i]


def sector_pages(kind: str, year: str) -> tuple[str, str]:
    rows = [sector_row(i) for i in range(1, len(di.DISTRICTS) + 1)]
    state = [sum(col) for col in zip(*rows)]
    state[-1] = 99999  # per person income is a ratio, not a sum
    title = f"STATEMENT SHOWING THE SECTORWISE {kind} DISTRICT DOMESTIC PRODUCT AT CURRENT PRICES FOR THE YEAR {year}(P)"
    first = [title, "(Rs. in lakhs)", "Sl. District No erutlucirgA", "1 2 3 4 5 6 7 8 9 10 11 12 13 14"]
    first += [f"{i} {_name(d)} " + " ".join(map(str, r[:12])) for i, (d, r) in enumerate(zip(di.DISTRICTS, rows), 1)]
    first.append("STATE " + " ".join(map(str, state[:12])))
    second = ["State: Tamil Nadu (Rs. in lakhs)", "Sl.", "District No", "1 2"]
    second += [f"{i} {_name(d)}" for i, d in enumerate(di.DISTRICTS, 1)] + ["STATE", "Table-2", title.replace("(P)", " (P)")]
    second.append(" ".join(str(n) for n in range(15, 28)))
    second += [" ".join(map(str, r[12:])) for r in rows] + [" ".join(map(str, state[12:])), "90"]
    return "\n".join(first), "\n".join(second)


def report_pages() -> list[str]:
    pages = ["DISTRICT INCOME ESTIMATES", total_page("GROSS", "CURRENT", years=["2011-12"], districts=di.DISTRICTS[:32])]
    for kind in ("GROSS", "NET"):
        for prices in ("CURRENT", "CONSTANT"):
            pages.append(total_page(kind, prices))
    for year in YEARS:
        pages.extend(sector_pages("NET", year))
    pages.extend(sector_pages("GROSS", YEARS[-1]))
    return pages


def test_maps_report_spellings_to_site_names():
    assert di.canonical_district("Thiruvallur") == "Tiruvallur"
    assert di.canonical_district("The Nilgris") == "The Nilgiris"
    assert di.canonical_district("Thirupathur") == "Tirupathur"
    assert di.canonical_district("Tirupattur") == "Tirupathur"
    assert di.canonical_district("Villupuram") == "Viluppuram"
    with pytest.raises(di.ParseError):
        di.canonical_district("Atlantis")


def test_old_district_pages_are_skipped():
    assert di.parse_total_page(total_page("GROSS", "CURRENT", districts=di.DISTRICTS[:32])) is None


def test_reads_every_table_of_a_report():
    body = di.parse_report(report_pages())
    assert body["years"] == YEARS
    assert set(body["series"]) == {"gddp_current", "gddp_constant", "nddp_current", "nddp_constant"}
    assert body["series"]["gddp_current"]["Tiruvallur"] == [3300, 3301]  # 33rd row (alphabetical)
    assert body["series"]["gddp_current"]["Tamil Nadu"][0] == sum(100 * i for i in range(1, 39))
    assert body["per_capita_income"]["Chennai"] == [3000, 3000]
    assert body["per_capita_income"]["Tamil Nadu"] == [99999, 99999]
    sectors = body["sectors"]
    assert sectors["year"] == "2023-24"
    assert len(sectors["columns"]) == 24 and sectors["columns"][-1] == "Gross domestic product"
    assert sectors["values"]["The Nilgiris"] == sector_row(di.DISTRICTS.index("The Nilgiris") + 1)[:-1]


def test_stops_when_districts_do_not_add_up_to_the_state_row():
    pages = report_pages()
    pages[2] = total_page("GROSS", "CURRENT", state_bump=10_000)
    with pytest.raises(di.ParseError, match="add up"):
        di.parse_report(pages)


def test_stops_when_a_sector_subtotal_is_wrong():
    first, second = sector_pages("GROSS", "2023-24")
    first = first.replace("\n1 Ariyalur 1 2 3 4 10 ", "\n1 Ariyalur 1 2 3 4 99 ")
    with pytest.raises(di.ParseError, match="Agriculture & allied"):
        di.parse_sector_pages(first, second)


def test_manifest_counts_values():
    body = di.parse_report(report_pages())
    manifest = di.build_manifest("2023-24", body, "2026-12-12T00:00:00+05:30")
    assert manifest["provisional_years"] == ["2023-24"]
    assert manifest["value_count"] == 4 * 39 * 2 + 39 * 2 + 39 * 24
