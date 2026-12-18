"""
Read each demand's totals from the Finance Department's demand books into
raw/<year>/demand_books.csv (₹ thousand, gross).

Every revised-budget book prints four columns: last-but-one year's accounts, last year's
revised estimate, this year's interim budget and this year's revised budget. Save the books as
001.pdf ... 057.pdf (56 is Debt Charges, 57 Public Debt Repayment), then:

  python read_demand_books.py <folder with the PDFs> raw/2026-27

Needs PyMuPDF (pip install pymupdf). build_budget.py checks the result against the Act.
"""

from __future__ import annotations

import argparse
import csv
import re
from pathlib import Path
from typing import Any

COLUMNS = ("accounts", "last_year", "interim", "budget")
_TOTAL = re.compile(r"(REVENUE|CAPITAL|LOAN) SECTION GROSS")
_NUMBER = re.compile(r"^(-?[\d,]+|\.\.\.)$")
#: Figures start right of this position; heads of account further left are also numbers.
_FIGURES_FROM = 385
#: The summary is at the front; later pages repeat the same totals for each office.
_SUMMARY_PAGES = 60

Word = tuple[Any, ...]


def lines(words: list[Word]) -> list[list[Word]]:
    """Words (x0, y0, x1, y1, text, ...) grouped into printed lines, left to right."""
    out: list[list[Word]] = []
    top = None
    for word in sorted(words, key=lambda w: ((w[1] + w[3]) / 2, w[0])):
        middle = (word[1] + word[3]) / 2
        if top is None or middle - top > 3:
            out.append([])
            top = middle
        out[-1].append(word)
    return [sorted(line) for line in out]


def section_total(line: list[Word]) -> tuple[str, list[int]] | None:
    """("revenue", [four amounts]) for a "REVENUE SECTION GROSS TOTAL" line with figures."""
    match = _TOTAL.search(" ".join(w[4] for w in line if w[4].isascii()))
    values = [
        0 if w[4] == "..." else int(w[4].replace(",", ""))
        for w in line
        if w[2] > _FIGURES_FROM and _NUMBER.match(w[4])
    ]
    return (match[1].lower(), values) if match and values else None


def read_book(path: Path) -> dict[str, list[int]]:
    import fitz  # PyMuPDF; only needed here, not to build or test.

    totals: dict[str, list[int]] = {}
    with fitz.open(path) as book:
        for page in book.pages(0, min(_SUMMARY_PAGES, book.page_count)):
            if "SECTION" not in page.get_text():
                continue
            for line in lines(page.get_text("words")):
                found = section_total(line)
                if found and found[0] not in totals:
                    if len(found[1]) != len(COLUMNS):
                        raise ValueError(f"{path.name}: expected four figures, got {found}")
                    totals[found[0]] = found[1]
    return totals


def main() -> int:
    parser = argparse.ArgumentParser(description="Read demand totals from the demand books.")
    parser.add_argument("books", type=Path)
    parser.add_argument("raw", type=Path, help="raw/<year>, which already has demands.csv")
    args = parser.parse_args()
    with (args.raw / "demands.csv").open(encoding="utf-8", newline="") as f:
        names = [r["name"] for r in csv.DictReader(f)]
    with (args.raw / "demand_books.csv").open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["name", "kind", *COLUMNS])
        for number, name in enumerate(names, 1):
            for kind, values in read_book(args.books / f"{number:03}.pdf").items():
                writer.writerow([name, kind, *values])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
