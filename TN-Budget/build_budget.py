"""
Build manifests/budget.json from the figures typed in from the state's budget documents.

The Appropriation Act is a scan and the Citizen's Guide is a designed brochure, so their
figures are entered by hand in raw/<year>/ (see README.md). Last year's and the interim
budget's figures come from read_demand_books.py. This script checks them all against the totals printed in the documents and refuses to write anything that doesn't add up.

Usage:
  python build_budget.py            # newest folder in raw/
  python build_budget.py --check    # fail if the manifest is out of date
"""

from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path
from typing import Any

_HERE = Path(__file__).resolve().parent
_RAW = _HERE / "raw"
_OUTPUT = _HERE / "manifests" / "budget.json"
KINDS = ("revenue", "capital", "loan")
COLUMNS = tuple(f"{source}_{kind}" for source in ("voted", "charged") for kind in KINDS)
CRORE = 10_000_000
DEBT_REPAYMENT = "Public Debt Repayment"
#: Earlier figures shown next to this year's, as columns of demand_books.csv.
COMPARISONS = ("last_year", "interim")


def _crore(rupees: int) -> float:
    return round(rupees / CRORE, 2)


def read_csv(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def check_act(rows: list[dict[str, str]], totals: dict[str, int]) -> None:
    """Every column must add up to the total printed in the Act, to the rupee."""
    for column in COLUMNS:
        found = sum(int(r[column]) for r in rows)
        if found != totals[column]:
            raise ValueError(f"{column}: rows add up to {found}, the Act says {totals[column]}")
    numbers = [int(r["demand"]) for r in rows if r["demand"]]
    if numbers != list(range(1, len(numbers) + 1)):
        raise ValueError("Demand numbers are not consecutive")


def read_books(path: Path, rows: list[dict[str, str]]) -> dict[tuple[str, str], dict[str, int]]:
    """Demand totals in rupees by (name, kind). This year's column must equal the Act's amounts."""
    books = {
        (b["name"], b["kind"]): {c: int(b[c]) * 1000 for c in (*COMPARISONS, "budget")}
        for b in read_csv(path)
    }
    expected = {(r["name"], k): int(r[f"voted_{k}"]) + int(r[f"charged_{k}"]) for r in rows for k in KINDS}
    for key in books.keys() | expected.keys():
        found = books.get(key, {}).get("budget", 0)
        if found != expected.get(key, 0):
            raise ValueError(f"{key}: the demand book says {found}, the Act {expected.get(key, 0)}")
    return books


def _amounts(rupees: dict[str, int]) -> dict[str, float]:
    return {"total": _crore(sum(rupees.values())), **{k: _crore(v) for k, v in rupees.items()}}


def check_summary(summary: dict[str, Any]) -> None:
    glance = {r["label"]: r["values"] for r in summary["glance"]["rows"]}
    for i, column in enumerate(summary["glance"]["columns"]):
        receipts, spending, deficit, capital, loans, fiscal = (values[i] for values in glance.values())
        # Figures are printed in whole crore, so sums can be out by one or two.
        if abs(spending - receipts - deficit) > 2:
            raise ValueError(f"{column}: revenue deficit doesn't match receipts and expenditure")
        # Small capital receipts, which the guide doesn't list, also reduce the fiscal deficit.
        if abs(deficit + capital + loans - fiscal) > 100:
            raise ValueError(f"{column}: fiscal deficit doesn't match its parts")
    for key, label in (("revenue_sources", "Revenue receipts"), ("revenue_spending", "Revenue expenditure")):
        if abs(sum(r["value"] for r in summary[key]) - glance[label][-1]) > 2:
            raise ValueError(f"{key} don't add up to {label.lower()}")


def build(raw: Path) -> dict[str, Any]:
    summary = json.loads((raw / "summary.json").read_text(encoding="utf-8"))
    rows = read_csv(raw / "demands.csv")
    check_act(rows, summary.pop("act_totals"))
    check_summary(summary)
    books = read_books(raw / "demand_books.csv", rows)
    demands = []
    repayment = 0.0
    for r in rows:
        amounts = {k: int(r[f"voted_{k}"]) + int(r[f"charged_{k}"]) for k in KINDS}
        if r["name"] == DEBT_REPAYMENT:
            repayment = _crore(sum(amounts.values()))
            continue
        demands.append(
            {
                "demand": int(r["demand"]) if r["demand"] else None,
                "name": r["name"],
                "department": r["department"] or None,
                **_amounts(amounts),
                **{
                    c: _amounts({k: books.get((r["name"], k), {}).get(c, 0) for k in KINDS})
                    for c in COMPARISONS
                },
            }
        )
    demands.sort(key=lambda d: -d["total"])
    schemes = [
        {
            "kind": s["kind"],
            "category": s["category"],
            "name": s["name"],
            "crore": int(s["crore"]) if s["crore"] else None,
            "note": s["note"] or None,
        }
        for s in read_csv(raw / "schemes.csv")
    ]
    return {
        **summary,
        "unit": "₹ crore",
        "demands_total": round(sum(d["total"] for d in demands), 2),
        "debt_repayment": repayment,
        "count": len(demands),
        "demands": demands,
        "schemes": schemes,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Build the budget manifest from raw/<year>/.")
    parser.add_argument("--check", action="store_true", help="Only check the manifest is up to date.")
    args = parser.parse_args()
    raw = max(p for p in _RAW.iterdir() if p.is_dir())
    text = json.dumps(build(raw), indent=2, ensure_ascii=False) + "\n"
    if args.check:
        if not _OUTPUT.exists() or _OUTPUT.read_text(encoding="utf-8") != text:
            raise SystemExit("budget.json is out of date: run python TN-Budget/build_budget.py")
        print("budget.json is up to date")
        return 0
    _OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    _OUTPUT.write_text(text, encoding="utf-8", newline="\n")
    print(f"Wrote {_OUTPUT.name} for {raw.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
