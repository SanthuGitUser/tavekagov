"""
OCR for the image-only Form 20 PDFs (scanned result sheets, AC 151-159 in 2026).

The scans are skewed photocopies, so each page is straightened, the table's ruled
lines are found, and every cell is cut out and laid on a blank canvas with wide gaps
before Tesseract reads it (read as a page, numbers in neighbouring cells run
together). Each page is read four ways (scaling, stroke clean-up), and for each booth row
the cell readings are combined so that the candidate votes sum to the "total valid
votes" cell and valid + rejected = total. Rows with no consistent reading are left
out rather than guessed, so a seat's booth file may miss a few booths.

Needs Tesseract (https://github.com/UB-Mannheim/tesseract/wiki on Windows), plus
`pip install opencv-python-headless pymupdf pytesseract`. Not part of the nightly
sync: the scans do not change, so this is run once by hand.

Usage:
  python form20_ocr.py --ac 151 152 153 154 155 156 157 158 159
"""

from __future__ import annotations

import argparse
import itertools
import os
import shutil
import sys
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from typing import TYPE_CHECKING, Any

from form20_parser import _find_sum_span, apply_official_names

if TYPE_CHECKING:
    import numpy as np

_HERE = Path(__file__).resolve().parent
_MANIFESTS_DIR = _HERE / "manifests"
_TESSERACT_WINDOWS = Path(r"C:\Program Files\Tesseract-OCR\tesseract.exe")

# (scale, padding, erase long strokes) per reading; all binarise each cell with Otsu.
# Erasing strokes rescues cells cut by a fold crease but can eat a tall "1", so it is
# one reading among several rather than the rule.
_VARIANTS = ((1.0, 7, False), (1.5, 7, False), (2.0, 9, False), (1.5, 7, True))
_MAX_COMBINATIONS = 20000


def _tesseract() -> Any:
    import pytesseract

    if not shutil.which("tesseract") and _TESSERACT_WINDOWS.is_file():
        pytesseract.pytesseract.tesseract_cmd = str(_TESSERACT_WINDOWS)
    return pytesseract


def _render(pdf_path: Path, page: int, dpi: int = 300) -> np.ndarray:
    import fitz
    import numpy as np

    with fitz.open(pdf_path) as document:
        pix = document[page].get_pixmap(dpi=dpi, colorspace=fitz.csGRAY)
        return np.frombuffer(pix.samples, np.uint8).reshape(pix.height, pix.width).copy()


def _line_mask(bw: np.ndarray, horizontal: bool, frac: float) -> np.ndarray:
    import cv2
    import numpy as np

    h, w = bw.shape
    size = (max(1, int(w * frac)), 1) if horizontal else (1, max(1, int(h * frac)))
    return cv2.morphologyEx(bw, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, size))


def _deskew(gray: np.ndarray) -> np.ndarray:
    import cv2
    import numpy as np

    bw = (gray < 140).astype(np.uint8) * 255
    found = cv2.HoughLinesP(
        _line_mask(bw, True, 0.04), 1, np.pi / 1800, 200, minLineLength=gray.shape[1] // 10, maxLineGap=20
    )
    if found is None:
        return gray
    angle = float(np.median([np.degrees(np.arctan2(y2 - y1, x2 - x1)) for x1, y1, x2, y2 in found[:, 0]]))
    matrix = cv2.getRotationMatrix2D((gray.shape[1] / 2, gray.shape[0] / 2), angle, 1)
    return cv2.warpAffine(gray, matrix, (gray.shape[1], gray.shape[0]), borderValue=255)


def _peaks(profile: np.ndarray, minimum: float, gap: int = 12) -> list[int]:
    import numpy as np

    groups: list[list[int]] = []
    for index in np.where(profile > minimum)[0]:
        if groups and index - groups[-1][-1] <= gap:
            groups[-1].append(int(index))
        else:
            groups.append([int(index)])
    return [int(np.mean(group)) for group in groups]


def _grid(gray: np.ndarray) -> tuple[list[tuple[int, int]], list[tuple[int, int]]]:
    import numpy as np

    bw = (gray < 140).astype(np.uint8) * 255
    ys = _peaks(_line_mask(bw, True, 0.04).sum(1) / 255, gray.shape[1] * 0.25)
    xs = _peaks(_line_mask(bw, False, 0.03).sum(0) / 255, gray.shape[0] * 0.05)
    bands = [(y0, y1) for y0, y1 in zip(ys, ys[1:]) if 25 < y1 - y0 < 110]
    return bands, list(zip(xs, xs[1:]))


def _read_cells(
    gray: np.ndarray, bands: list, cols: list, scale: float, pad: int, erase: bool
) -> list[list[str]]:
    import cv2
    import numpy as np

    cell_w = max(x1 - x0 for x0, x1 in cols)
    cell_h = max(y1 - y0 for y0, y1 in bands)
    gap_x, gap_y = 70, 40
    canvas = np.full((len(bands) * (cell_h + gap_y) + gap_y, len(cols) * (cell_w + gap_x) + gap_x), 255, np.uint8)
    for r, (y0, y1) in enumerate(bands):
        for c, (x0, x1) in enumerate(cols):
            cell = gray[y0 + pad : y1 - pad, x0 + pad : x1 - pad]
            if cell.size == 0:
                continue
            threshold, _ = cv2.threshold(cell, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
            if (cell < threshold).mean() < 0.4:
                cell = np.where(cell < min(threshold, 150), 0, 255).astype(np.uint8)
                # Strokes spanning most of the cell are rule remnants or a fold crease.
                if erase:
                    dark = cell == 0
                    cell[:, dark.mean(axis=0) > 0.7] = 255
                    cell[dark.mean(axis=1) > 0.7, :] = 255
            else:
                cell = np.full_like(cell, 255)
            oy, ox = gap_y + r * (cell_h + gap_y), gap_x + c * (cell_w + gap_x)
            canvas[oy : oy + cell.shape[0], ox : ox + cell.shape[1]] = cell
    if scale != 1.0:
        canvas = cv2.resize(canvas, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
        canvas = np.where(canvas < 150, 0, 255).astype(np.uint8)
    tess = _tesseract()
    data = tess.image_to_data(
        canvas, config="--psm 6 -c tessedit_char_whitelist=0123456789", output_type=tess.Output.DICT
    )
    grid = [[""] * len(cols) for _ in bands]
    slot_w, slot_h = (cell_w + gap_x) * scale, (cell_h + gap_y) * scale
    for text, left, top, width, height in zip(data["text"], data["left"], data["top"], data["width"], data["height"]):
        text = text.strip()
        if not text.isdigit():
            continue
        r = int((top + height / 2 - gap_y * scale / 2) // slot_h)
        c = int((left + width / 2 - gap_x * scale / 2) // slot_w)
        if 0 <= r < len(bands) and 0 <= c < len(cols):
            grid[r][c] += text
    return grid


def read_page(pdf_path: Path, page: int) -> list[list[list[str]]]:
    """Each variant's reading of the page: [variant][row][col]."""
    gray = _deskew(_render(pdf_path, page))
    bands, cols = _grid(gray)
    if not bands or len(cols) < 6:
        return []
    return [_read_cells(gray, bands, cols, scale, pad, erase) for scale, pad, erase in _VARIANTS]


def _options(readings: list[str]) -> list[int]:
    """Distinct values the variants read for a cell, most common first; a blank may be a faint 0."""
    counted = Counter(r for r in readings if r)
    values = [int(v) for v, _ in counted.most_common(3)]
    if any(not r for r in readings) and 0 not in values:
        values.append(0)
    return values or [0]


def reconcile_row(variants: list[list[str]], start: int, end: int) -> list[int] | None:
    """Cell values for one row that make the candidate columns sum to the valid-votes cell.

    Columns are start..end-1 (candidates, NOTA included when it is among them), end
    (valid votes), end+1 (rejected) and end+2 (total). Among consistent readings the one
    closest to the variants' majority wins.
    """
    width = min(len(v) for v in variants)
    if end + 2 >= width:
        return None
    options = [_options([v[c] for v in variants]) for c in range(width)]
    cols = list(range(start, end + 3))
    ambiguous = [c for c in cols if len(options[c]) > 1]
    combos = 1
    for c in ambiguous:
        combos *= len(options[c])
    if combos > _MAX_COMBINATIONS:
        return None
    best: tuple[int, list[int]] | None = None
    for choice in itertools.product(*(range(len(options[c])) for c in ambiguous)):
        picked = dict(zip(ambiguous, choice))
        values = [options[c][picked.get(c, 0)] for c in range(width)]
        valid = values[end]
        if sum(values[start:end]) != valid:
            continue
        # A misread total costs more than any other reading, but does not void the row:
        # the total is then rebuilt from valid + rejected.
        cost = sum(choice)
        if values[end + 2] != valid + values[end + 1]:
            values[end + 2] = valid + values[end + 1]
            cost += 1000
        if best is None or cost < best[0]:
            best = (cost, values)
    if best:
        return best[1]
    return _restore_lost_digit(options, start, end)


def _restore_lost_digit(options: list[list[int]], start: int, end: int) -> list[int] | None:
    """Repair a row whose only fault is one cell that lost a digit (e.g. under a crease).

    Only when exactly one cell can take the value the sum needs, and that value is the
    cell's reading with one digit added at the front or the back ("86" -> "186").
    """
    values = [o[0] for o in options]
    valid = values[end]
    fixes = []
    for col in range(start, end):
        needed = valid - (sum(values[start:end]) - values[col])
        read, want = str(values[col]), str(needed)
        if needed > 0 and len(want) == len(read) + 1 and (want.endswith(read) or want.startswith(read)):
            fixes.append((col, needed))
    if len(fixes) != 1:
        return None
    col, needed = fixes[0]
    values[col] = needed
    if values[end + 2] != valid + values[end + 1]:
        values[end + 2] = valid + values[end + 1]
    return values


def parse_scanned_pdf(pdf_path: Path, workers: int = 4) -> dict[str, Any]:
    import fitz

    with fitz.open(pdf_path) as document:
        pages = len(document)
    with ProcessPoolExecutor(max_workers=workers) as pool:
        readings = list(pool.map(read_page, [pdf_path] * pages, range(pages)))
    return assemble(readings)


def _drop_blank_columns(variants: list[list[list[str]]]) -> list[list[list[str]]]:
    """Fold away columns that are blank in most booth rows.

    A fold crease in a scan reads as an extra ruled line and splits a column in two;
    real vote columns always hold a number, even if only 0. A number cut by the crease
    ends up partly in the sliver, so the sliver is joined to its left and to its right
    neighbour, each as a further reading, and the vote sums pick the right one.
    """
    width = min(len(row) for v in variants for row in v)
    rows = [r for r in range(len(variants[0])) if any(v[r][1].isdigit() for v in variants)]
    if len(rows) < 3:
        return variants
    sparse = [
        c
        for c in range(width)
        if sum(1 for r in rows if any(v[r][c] for v in variants)) < 0.3 * len(rows)
    ]
    if not sparse:
        return variants
    first = sparse[0]
    keep = [c for c in range(width) if c not in sparse]
    out: list[list[list[str]]] = []
    for target in (first - 1, first + 1):
        if target not in keep:
            continue
        for v in variants:
            merged = []
            for row in v:
                cells = list(row[:width])
                if target < first:
                    cells[target] = cells[target] + cells[first]
                else:
                    cells[target] = cells[first] + cells[target]
                merged.append([cells[c] for c in keep])
            out.append(merged)
    return out or [[[row[c] for c in keep] for row in v] for v in variants]


def assemble(readings: list[list[list[list[str]]]]) -> dict[str, Any]:
    """Booths from every page's variant readings (see read_page)."""
    pages = [_drop_blank_columns(v) for v in readings if v]
    spans: Counter[tuple[int, int]] = Counter()
    for variants in pages:
        majority = [
            [Counter(v[r][c] for v in variants).most_common(1)[0][0] or "0" for c in range(len(variants[0][r]))]
            for r in range(len(variants[0]))
        ]
        data_rows = [row for row in majority if len(row) > 3 and row[1].isdigit() and int(row[1]) > 0]
        found = _find_sum_span(data_rows)
        if found and not found[2]:
            spans[(found[0], found[1])] += 1
    # One layout per seat; a short last page (totals, postal ballots) can suggest another.
    span = spans.most_common(1)[0][0] if spans else None
    booths: dict[int, dict[str, Any]] = {}
    rows_seen = 0
    last_serial = 0
    for variants in pages:
        if span is None:
            break
        start, end = span
        for r in range(len(variants[0])):
            row_variants = [v[r] for v in variants]
            # The serial and polling-station columns hold the same number on these sheets,
            # so both vote on it.
            serials = [int(v[c]) for v in row_variants for c in (0, 1) if len(v) > 1 and v[c].isdigit()]
            if not serials:
                continue
            rows_seen += 1
            values = reconcile_row(row_variants, start, end)
            if values is None:
                continue
            # Booths run in order, so a serial far from the row's position is a misreading.
            near = [n for n in serials if abs(n - last_serial - 1) <= 25]
            if not near:
                continue
            serial = Counter(near).most_common(1)[0][0]
            if values[end] == 0 and values[start - 1] == 0:
                continue  # an empty or ruled-off row, not a booth
            if start >= 3 and values[end] > values[start - 1]:
                continue  # more votes than electors: the postal-ballot row or a misreading
            last_serial = max(last_serial, serial)
            electors = values[start - 1] if start >= 3 and values[start - 1] else None
            booths.setdefault(
                serial,
                {
                    "polling_station_serial": serial,
                    "location": None,
                    "electors": electors,
                    "votes": values[start:end],
                    "valid_votes": values[end],
                    "rejected_votes": values[end + 1],
                    "nota": 0,
                    "total": values[end + 2] or values[end] + values[end + 1],
                    "tendered_votes": values[end + 3] if end + 3 < len(values) else 0,
                },
            )
    ordered = [booths[s] for s in sorted(booths)]
    columns = (span[1] - span[0]) if span else 0
    return {
        "layout": "ocr",
        "candidates": [f"Candidate {i + 1}" for i in range(columns)],
        "booths": ordered,
        "booth_count": len(ordered),
        "rows_seen": rows_seen,
    }


def split_nota(parsed: dict[str, Any], official: list[dict[str, Any]]) -> bool:
    """Move the NOTA column out of the candidate votes, using the official NOTA total.

    Scanned sheets list NOTA as the last vote column. It is split out only when the
    column count is the official candidates plus NOTA.
    """
    people = [c for c in official if (c.get("name") or "").strip() and (c.get("party") or "").strip().lower() != "total"]
    if not any((c.get("name") or "").strip().upper() == "NOTA" for c in people):
        return False
    if len(parsed["candidates"]) != len(people):
        return False
    for booth in parsed["booths"]:
        booth["nota"] = booth["votes"][-1]
        booth["votes"] = booth["votes"][:-1]
    parsed["candidates"] = parsed["candidates"][:-1]
    return True


def main() -> int:
    import json

    sys.path.insert(0, str(_HERE))
    from import_form20_once import load_official_candidates, write_json

    parser = argparse.ArgumentParser(description="OCR image-only Form 20 PDFs.")
    parser.add_argument("--ac", type=int, nargs="+", required=True)
    parser.add_argument("--pdf-dir", type=Path, help="Folder with ACnnn.pdf files (else downloaded).")
    parser.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 2) - 1))
    args = parser.parse_args()

    output_dir = _MANIFESTS_DIR / "tn_assembly_2026_form20"
    manifest_path = output_dir / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    official = load_official_candidates(_MANIFESTS_DIR / "tn_assembly_2026_final_round.json")
    by_ac = {row["ac_number"]: row for row in manifest.get("constituencies") or []}
    errors = {row["ac_number"]: row for row in manifest.get("errors") or [] if isinstance(row, dict)}

    links: dict[int, str] = {}
    if args.pdf_dir is None:
        from curl_cffi import requests

        from import_form20_once import GENERAL_INDEX, _DEFAULT_HEADERS, fetch_index_links

        session = requests.Session()
        session.headers.update(_DEFAULT_HEADERS)
        links = fetch_index_links(session, GENERAL_INDEX, (15, 120))

    exit_code = 0
    for ac in args.ac:
        if args.pdf_dir is not None:
            pdf_path = args.pdf_dir / f"AC{ac:03d}.pdf"
            source_url = by_ac.get(ac, {}).get("source_url") or ""
        else:
            source_url = links[ac]
            response = session.get(source_url, timeout=(15, 300), impersonate="chrome120")
            response.raise_for_status()
            pdf_path = output_dir / f".ocr-AC{ac:03d}.pdf"
            pdf_path.write_bytes(response.content)
        try:
            parsed = parse_scanned_pdf(pdf_path, workers=args.workers)
        finally:
            if args.pdf_dir is None:
                pdf_path.unlink(missing_ok=True)
        seat_official = official.get(ac) or []
        split_nota(parsed, seat_official)
        renamed = apply_official_names(parsed, seat_official)
        print(
            f"AC {ac}: {parsed['booth_count']} booths kept of {parsed['rows_seen']} rows read, "
            f"{len(parsed['candidates'])} candidates, official names: {renamed}",
            flush=True,
        )
        if not parsed["booths"] or not renamed:
            print(f"AC {ac}: OCR result did not match the official count; not written", file=sys.stderr)
            exit_code = 1
            continue
        write_json(
            output_dir / "ac" / f"{ac:03d}.json",
            {
                "ac_number": ac,
                "election_id": "tn-assembly-2026-form20",
                "source_url": source_url,
                "layout": "ocr",
                "candidates": parsed["candidates"],
                "booth_count": parsed["booth_count"],
                "booths": parsed["booths"],
            },
        )
        by_ac[ac] = {
            "ac_number": ac,
            "source_url": source_url,
            "booth_count": parsed["booth_count"],
            "candidate_count": len(parsed["candidates"]),
            "layout": "ocr",
        }
        errors.pop(ac, None)

    manifest["constituencies"] = [by_ac[k] for k in sorted(by_ac)]
    manifest["errors"] = [errors[k] for k in sorted(errors)]
    manifest["count"] = len(manifest["constituencies"])
    write_json(manifest_path, manifest)
    return exit_code


if __name__ == "__main__":
    raise SystemExit(main())
