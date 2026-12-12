"""Tests for TN-District-Income/tn_district_inflation.py using page text laid out like the DES PDF."""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

import pytest

_DIR = Path(__file__).resolve().parent.parent / "TN-District-Income"
for _name in ("tn_district_income", "tn_district_inflation"):
    _spec = importlib.util.spec_from_file_location(_name, _DIR / f"{_name}.py")
    _mod = importlib.util.module_from_spec(_spec)
    sys.modules[_name] = _mod
    _spec.loader.exec_module(_mod)
infl = sys.modules["tn_district_inflation"]

# The 32 pre-2019 districts, spelt as in the DES tables.
OLD_DISTRICTS = [
    "Thiruvallur", "Chennai", "Kancheepuram", "Vellore", "Dharmapuri", "Krishnagiri", "Tiruvannamalai",
    "Villupuram", "Salem", "Namakkal", "Erode", "The Nilgiris", "Coimbatore", "Tiruppur", "Dindugul", "Karur",
    "Trichy", "Perambalur", "Ariyalur", "Cuddalore", "Nagapattinam", "Thiruvarur", "Thanjavur", "Pudukkottai",
    "Sivagangai", "Madurai", "Theni", "Virudhunagar", "Ramanathapuram", "Thoothukudi", "Tirunelveli", "Kanniyakumari",
]  # fmt: skip


def page(kind: str, months: list[str], drop: str | None = None) -> str:
    lines = [
        f"Tamil Nadu District wise year-on-year {kind} Inflation Rates (%)",
        "(Base Year : 2019-20=100)",
        "Sl.No Name of the District " + " ".join(months),
    ]
    for i, name in enumerate(OLD_DISTRICTS, 1):
        if name == drop:
            continue
        values = ["-"] * len(months) if (kind == "Rural" and name == "Chennai") else [f"{i / 10 + j:.2f}" for j in range(len(months))]
        lines.append(f"{i} {name} " + " ".join(values))
    lines.append("Tamilnadu " + " ".join("5.00" for _ in months))
    lines.append("Source: Compiled and Released by DES , Chennai.")
    return "\n".join(lines)


def report() -> list[str]:
    pages = []
    for months in (["Nov'25", "Dec'25"], ["Jan'26", "Feb'26"]):
        pages += [page(k, months) for k in ("Rural", "Urban", "Combined")]
    return pages


def test_reads_all_months_for_every_kind():
    body = infl.parse_report(report())
    assert body["months"] == ["2025-11", "2025-12", "2026-01", "2026-02"]
    assert len(body["districts"]) == 32
    assert "Tiruchirappalli" in body["districts"] and "Dindigul" in body["districts"]
    assert body["series"]["combined"]["Tamil Nadu"] == [5.0] * 4
    assert body["series"]["rural"]["Chennai"] == [None] * 4
    assert body["series"]["urban"]["Tiruvallur"] == [0.1, 1.1, 0.1, 1.1]


def test_stops_when_a_district_is_missing():
    pages = report()
    pages[2] = page("Combined", ["Nov'25", "Dec'25"], drop="Karur")
    with pytest.raises(infl.ParseError, match="31 districts"):
        infl.parse_report(pages)


def test_finds_the_inflation_link_on_the_downloads_page():
    html = (
        '<a href="/sites/default/files/2026-08/CPI%20%28RUC%29%20-%20State%20series%20Index%20Jan%202023.pdf">x</a>'
        '<a href="/sites/default/files/2026-08/CPI%20%28RUC%29%20State%20series%20Inflation%20from%20Jan%2023.pdf">y</a>'
    )
    assert infl.find_pdf_link(html) == (
        "https://des.tn.gov.in/sites/default/files/2026-08/CPI%20%28RUC%29%20State%20series%20Inflation%20from%20Jan%2023.pdf"
    )
    assert infl.find_pdf_link('<a href="/x/WPI.pdf">z</a>') is None
