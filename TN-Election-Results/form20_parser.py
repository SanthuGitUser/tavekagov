"""Parse Tamil Nadu CEO Form 20 PDF tables (polling-station-wise results)."""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any


def _cell(value: Any) -> str | None:
    if value is None:
        return None
    text = re.sub(r"\s+", " ", str(value).strip())
    return text or None


def _parse_int(value: Any) -> int:
    text = _cell(value)
    if not text:
        return 0
    digits = re.sub(r"[^\d]", "", text)
    return int(digits) if digits else 0


def _unmirror_text(text: str) -> str:
    return "\n".join(line[::-1] for line in text.split("\n"))


def _fold(text: str) -> str:
    """Compact uppercase letters/digits for fuzzy header matching (handles mirrored PDF text)."""
    combined = f"{text}\n{_unmirror_text(text)}"
    return re.sub(r"[^A-Z0-9]", "", combined.upper())


def _contains(text: str | None, *fragments: str) -> bool:
    if not text:
        return False
    folded = _fold(text)
    return all(fragment in folded for fragment in fragments)


def _is_total_row(first_cell: str | None) -> bool:
    if not first_cell:
        return False
    folded = _fold(first_cell)
    return "TOTAL" in folded and "POLL" in folded


def _is_serial_header(first_cell: str | None) -> bool:
    if not first_cell:
        return False
    return _contains(first_cell, "SERIAL", "POLL")


def _is_form20_banner(first_cell: str | None) -> bool:
    if not first_cell:
        return False
    return _contains(first_cell, "FORM", "20") or _contains(first_cell, "FINAL", "RESULT")


def _is_index_number_row(row: list[Any], start_col: int = 0) -> bool:
    cells = [_cell(c) for c in row[start_col:] if _cell(c)]
    if len(cells) < 5:
        return False
    if not all(cell.isdigit() for cell in cells):
        return False
    numbers = [int(cell) for cell in cells]
    return numbers == list(range(1, len(numbers) + 1))


def _is_candidate_meta_row(row: list[Any], vote_start: int) -> bool:
    first = _cell(row[0]) if row else None
    if first and first.isdigit():
        return False
    chunk = [_cell(c) for c in row[vote_start:-5] if _cell(c)]
    if len(chunk) < 3:
        return False
    digitish = sum(1 for c in chunk if c.isdigit())
    return digitish < len(chunk) / 2


def _is_skip_label_row(first_cell: str | None) -> bool:
    if not first_cell:
        return False
    folded = _fold(first_cell)
    if folded in {"SLNO", "SERIALNO"}:
        return True
    return _contains(first_cell, "NAME", "CANDIDATE") or _contains(first_cell, "ROUND", "WISE")


@dataclass(frozen=True)
class _TableLayout:
    kind: str
    header_row: int
    ps_col: int
    vote_start: int


def _find_header_row(table: list[list[Any]]) -> _TableLayout | None:
    scan_limit = min(len(table), 30)
    for row_index in range(scan_limit):
        row = table[row_index]
        if not row:
            continue
        c0 = _cell(row[0]) or ""
        c1 = _cell(row[1]) if len(row) > 1 else None

        if _contains(c0, "POLLING", "BOOTH") and not _contains(c0, "STATION", "NAME"):
            continue

        if _is_serial_header(c0):
            return _TableLayout("simple", row_index, 0, 1)

        if c1 and _contains(c0, "SERIAL", "NO") and _contains(c1, "POLL"):
            return _TableLayout("indexed", row_index, 1, 2)

        if c1 and _contains(c0, "SL", "NO") and _contains(c1, "POLL"):
            return _TableLayout("indexed", row_index, 1, 2)

        if c1 and _contains(c0, "SLNO") and _contains(c1, "STATION"):
            return _TableLayout("indexed", row_index, 1, 2)

        if c1 and _contains(c1, "POLL") and (
            _contains(c0, "SL", "NO") or _contains(c0, "SERIAL", "NO")
        ):
            return _TableLayout("indexed", row_index, 1, 2)

        if c1 and _contains(c1, "POLL") and c0 and _contains(c0, "SERIAL"):
            return _TableLayout("indexed", row_index, 1, 2)

        c2 = _cell(row[2]) if len(row) > 2 else None
        if c1 and c2 and _contains(c1, "POLL") and (
            _contains(c2, "NAME", "STATION") or _contains(c2, "NAME", "POLL")
        ):
            return _TableLayout("detailed", row_index, 1, 4)

        if c1 and _contains(c0, "SL", "NO") and _contains(c1, "POLL", "STATION"):
            return _TableLayout("indexed", row_index, 1, 2)

        if c1 and _contains(c0, "TABLE", "SERIAL") and (
            _contains(c1, "SP") or _contains(c1, "POLL") or _contains(c1, "NO")
        ):
            return _TableLayout("indexed", row_index, 1, 2)

    return None


def _find_transposed_layout(table: list[list[Any]]) -> tuple[int, int, int] | None:
    booth_row = None
    candidate_header = None
    for row_index, row in enumerate(table[:15]):
        c0 = _cell(row[0]) if row else None
        if not c0:
            continue
        if _contains(c0, "TABLE", "NO") and booth_row is None:
            booth_row = row_index
        if _contains(c0, "POLLING", "BOOTH"):
            booth_row = row_index
        if _contains(c0, "NAME", "CANDIDATE"):
            candidate_header = row_index

    if booth_row is None or candidate_header is None:
        return None
    return booth_row, candidate_header, 2


def _extract_candidates(
    table: list[list[Any]],
    layout: _TableLayout,
) -> list[str]:
    if layout.kind == "simple":
        header = table[layout.header_row]
        names: list[str] = []
        for cell in header[layout.vote_start : -5]:
            name = _cell(cell)
            if name:
                names.append(name)
        if names:
            return names
        if layout.header_row + 1 < len(table):
            for cell in table[layout.header_row + 1][layout.vote_start : -5]:
                name = _cell(cell)
                if name:
                    names.append(name)
        return names

    best: list[str] = []
    candidate_rows = {layout.header_row}
    for offset in (-2, -1, 1, 2, 3):
        candidate_rows.add(layout.header_row + offset)
    for row_index in sorted(candidate_rows):
        if row_index < 0 or row_index >= len(table):
            continue
        row = table[row_index]
        chunk = [_cell(c) for c in row[layout.vote_start : -5]]
        names = [name for name in chunk if name and not name.isdigit()]
        if len(names) > len(best):
            best = names
    return best


def _parse_booth_row(
    row: list[Any],
    layout: _TableLayout,
    candidate_count: int,
) -> dict[str, Any] | None:
    if len(row) <= layout.ps_col:
        return None
    ps = _cell(row[layout.ps_col])
    if not ps or not ps.isdigit():
        return None

    location = None
    electors = None
    if layout.kind == "detailed":
        location = _cell(row[2]) if len(row) > 2 else None
        if location and location.isdigit():
            location = None
        electors = _parse_int(row[3]) if len(row) > 3 else None
        if location and len(location) < 4 and not any(ch.isalpha() for ch in location):
            location = None

    vote_cells = row[layout.vote_start : -5]
    votes = [_parse_int(vote_cells[i]) if i < len(vote_cells) else 0 for i in range(candidate_count)]
    tail = row[-5:] if len(row) >= 5 else []
    return {
        "polling_station_serial": int(ps),
        "location": location,
        "electors": electors if electors else None,
        "votes": votes,
        "valid_votes": _parse_int(tail[0]) if len(tail) > 0 else sum(votes),
        "rejected_votes": _parse_int(tail[1]) if len(tail) > 1 else 0,
        "nota": _parse_int(tail[2]) if len(tail) > 2 else 0,
        "total": _parse_int(tail[3]) if len(tail) > 3 else 0,
        "tendered_votes": _parse_int(tail[4]) if len(tail) > 4 else 0,
    }


def _parse_transposed_table(table: list[list[Any]]) -> tuple[list[str], list[dict[str, Any]]]:
    layout = _find_transposed_layout(table)
    if layout is None:
        return [], []
    booth_row_index, candidate_header_index, vote_start = layout
    booth_row = table[booth_row_index]

    booth_columns: list[tuple[int, int]] = []
    for col_index in range(vote_start, len(booth_row)):
        booth_no = _cell(booth_row[col_index])
        if booth_no and booth_no.isdigit():
            booth_columns.append((col_index, int(booth_no)))

    if not booth_columns:
        return [], []

    candidates: list[str] = []
    vote_rows: list[list[int]] = []
    nota_row: list[int] | None = None
    rejected_row: list[int] | None = None

    for row in table[candidate_header_index + 1 :]:
        label = _cell(row[1]) if len(row) > 1 else _cell(row[0])
        if not label:
            continue
        folded = _fold(label)
        if "NOTA" in folded:
            nota_row = [_parse_int(row[col]) for col, _ in booth_columns]
            continue
        if "REJECTED" in folded:
            rejected_row = [_parse_int(row[col]) for col, _ in booth_columns]
            continue
        if "TOTAL" in folded and "POLL" in folded:
            break
        if _contains(label, "CONTROL", "UNIT"):
            continue
        if _contains(label, "ELECTORS", "ASSIGNED"):
            continue

        votes = [_parse_int(row[col]) if col < len(row) else 0 for col, _ in booth_columns]
        if not any(votes):
            continue
        candidates.append(label)
        vote_rows.append(votes)

    if not candidates or not vote_rows:
        return [], []

    booths: list[dict[str, Any]] = []
    for booth_index, (_col_index, booth_no) in enumerate(booth_columns):
        per_candidate = [vote_rows[cand_index][booth_index] for cand_index in range(len(candidates))]
        booths.append(
            {
                "polling_station_serial": booth_no,
                "location": None,
                "electors": None,
                "votes": per_candidate,
                "valid_votes": sum(per_candidate),
                "rejected_votes": rejected_row[booth_index] if rejected_row else 0,
                "nota": nota_row[booth_index] if nota_row else 0,
                "total": sum(per_candidate)
                + (rejected_row[booth_index] if rejected_row else 0)
                + (nota_row[booth_index] if nota_row else 0),
                "tendered_votes": 0,
            }
        )
    return candidates, booths


def _parse_grid_table(table: list[list[Any]]) -> tuple[str, list[str], list[dict[str, Any]]]:
    transposed = _find_transposed_layout(table)
    if transposed:
        candidates, booths = _parse_transposed_table(table)
        if booths:
            return "transposed", candidates, booths

    layout = _find_header_row(table)
    if layout is None:
        return "unknown", [], []

    candidates = _extract_candidates(table, layout)
    if not candidates:
        return layout.kind, [], []

    booths: list[dict[str, Any]] = []
    for row in table[layout.header_row + 1 :]:
        first = _cell(row[0]) if row else None
        if _is_total_row(first):
            break
        if _is_skip_label_row(first):
            continue
        if _is_form20_banner(first):
            continue
        if _is_index_number_row(row, layout.vote_start):
            continue
        if _is_index_number_row(row, 0):
            continue
        if _is_candidate_meta_row(row, layout.vote_start):
            continue

        booth = _parse_booth_row(row, layout, len(candidates))
        if booth:
            booths.append(booth)

    return layout.kind, candidates, booths


# --- Sum-anchored parsing -------------------------------------------------------------
#
# Form 20 PDFs come in many layouts: mirrored text, optional location/electors columns,
# NOTA either among the candidate columns or in the tail, and tails of 4 to 7 columns.
# Header matching alone misplaces columns on about one seat in six. Every booth row,
# though, has one invariant: the candidate votes sum to the "total valid votes" cell.
# The parser below finds the candidate columns from that invariant and uses the header
# only to label the columns around them.

_MIRROR_MARKERS = ("SETOV", "LATOT", "TNEDNEPEDNI", "ATON", "NOITATS", "ELBMESSA")


@dataclass
class _SumLayout:
    start: int
    end: int  # exclusive; the "total valid votes" cell is at this index
    nota_col: int | None = None
    rejected_col: int | None = None
    total_col: int | None = None
    tendered_col: int | None = None
    names: list[str] | None = None
    mirrored: bool = False


def _num(value: Any) -> int | None:
    text = _cell(value)
    if text is None:
        return None
    text = text.replace(",", "")
    return int(text) if text.isdigit() else None


def _is_data_row(row: list[Any]) -> bool:
    return len(row) > 3 and _num(row[0]) is not None and _num(row[1]) is not None


def _serial_col(start: int) -> int:
    """Layouts without a separate polling-station column start the votes at column 1."""
    return 0 if start == 1 else 1


def _find_sum_span(rows: list[list[Any]]) -> tuple[int, int, bool] | None:
    """The (start, end, gap) column span whose cells sum to the cell at `end` in most rows.

    With gap, the column just before `end` (NOTA in some layouts) is left out of the sum.
    """
    votes: dict[tuple[int, int, bool], int] = {}
    for row in rows:
        nums = [_num(c) for c in row]
        for start in range(1, min(6, len(nums))):
            running = 0
            previous = 0
            for end in range(start, len(nums)):
                value = nums[end]
                if value is None:
                    break
                if value > 0 and end - start >= 2:
                    if value == running:
                        votes[(start, end, False)] = votes.get((start, end, False), 0) + 1
                    if end - start >= 3 and value == running - previous:
                        votes[(start, end, True)] = votes.get((start, end, True), 0) + 1
                running += value
                previous = value
    if not votes:
        return None
    (start, end, gap), hits = max(votes.items(), key=lambda kv: (kv[1], kv[0][1] - kv[0][0], not kv[0][2]))
    if hits < max(1, len(rows) // 2):
        return None
    return start, end, gap


def _column_headers(table: list[list[Any]], first_data: int) -> list[str]:
    width = max(len(r) for r in table)
    headers = [""] * width
    for row in table[:first_data]:
        for index, value in enumerate(row):
            text = _cell(value)
            if text:
                headers[index] += " " + text
    return headers


def _is_mirrored(table: list[list[Any]], first_data: int) -> bool:
    raw = " ".join(str(c or "") for row in table[:first_data] for c in row).upper()
    return any(marker in raw for marker in _MIRROR_MARKERS)


def _clean_name(text: str, mirrored: bool) -> str:
    parts = [p.strip() for p in text.split("\n") if p.strip()]
    if mirrored:
        parts = [p[::-1] for p in reversed(parts)]
    joined = ""
    for part in parts:
        glue = "" if not joined or len(part) == 1 or len(joined.split(" ")[-1]) == 1 else " "
        joined += glue + part
    return re.sub(r"\s+", " ", joined).strip()


def _sum_layout(table: list[list[Any]], previous: _SumLayout | None) -> tuple[_SumLayout, int] | None:
    first_data = next((i for i, r in enumerate(table) if _is_data_row(r) and not _is_index_number_row(r)), None)
    if first_data is None:
        return None
    rows = [r for r in table[first_data:] if _is_data_row(r)]
    span = _find_sum_span(rows)
    if span is None:
        return None
    start, end, gap = span

    headers = _column_headers(table, first_data)
    labelled = any(h.strip() for h in headers[end:])
    if not labelled and previous and (previous.start, previous.end) == (start, end):
        return previous, first_data

    layout = _SumLayout(start, end, mirrored=_is_mirrored(table, first_data))
    if gap:
        layout.nota_col = end - 1
    for index, header in enumerate(headers):
        if not header.strip() or index < start:
            continue
        folded = _fold(header)
        if "NOTA" in folded or "NONEOFTHEABOVE" in folded or "NOITPOEV" in folded or "VEOPTION" in folded:
            layout.nota_col = index if layout.nota_col is None else layout.nota_col
        elif index <= end:
            continue
        elif "REJECT" in folded:
            layout.rejected_col = index
        elif "TENDER" in folded:
            layout.tendered_col = index
        elif "TOTAL" in folded and not any(k in folded for k in ("VALID", "ELECTOR", "PERCENT")):
            layout.total_col = layout.total_col if layout.total_col is not None else index
    if not labelled:
        # Header-less continuation page: assume the usual rejected/total/tendered tail.
        layout.rejected_col, layout.total_col, layout.tendered_col = end + 1, end + 2, end + 3
        if previous and (previous.start, previous.end) == (start, end):
            layout = previous

    candidate_cols = [c for c in range(start, end) if c != layout.nota_col]
    if layout.names is None:
        name_rows = []
        for row in table[:first_data]:
            cells = [_cell(row[c]) if c < len(row) else None for c in candidate_cols]
            filled = [c for c in cells if c and not c.strip("[]").isdigit()]
            if len(filled) >= max(1, len(candidate_cols) // 2):
                name_rows.append(row)
        if name_rows:
            row = name_rows[0]
            layout.names = [
                _clean_name(str(row[c] or ""), layout.mirrored) if c < len(row) else "" for c in candidate_cols
            ]
        elif previous and previous.names and len(previous.names) == len(candidate_cols):
            layout.names, layout.mirrored = previous.names, previous.mirrored
    return layout, first_data


def _parse_sum_table(
    table: list[list[Any]], previous: _SumLayout | None
) -> tuple[_SumLayout, list[dict[str, Any]]] | None:
    found = _sum_layout(table, previous)
    if found is None:
        return None
    layout, first_data = found
    candidate_cols = [c for c in range(layout.start, layout.end) if c != layout.nota_col]

    def at(row: list[Any], col: int | None) -> int:
        return (_num(row[col]) or 0) if col is not None and col < len(row) else 0

    booths: list[dict[str, Any]] = []
    for row in table[first_data:]:
        if not _is_data_row(row) or _is_index_number_row(row):
            continue
        votes = [at(row, c) for c in candidate_cols]
        valid = at(row, layout.end)
        nota_in_span = layout.nota_col is not None and layout.start <= layout.nota_col < layout.end
        # A NOTA column just before "valid" may already be counted in it.
        nota_is_last = nota_in_span and layout.nota_col == layout.end - 1 and sum(votes) == valid
        if sum(votes) + (at(row, layout.nota_col) if nota_in_span else 0) != valid and not nota_is_last:
            continue
        location = None
        electors = None
        for col in range(_serial_col(layout.start) + 1, layout.start):
            text = _cell(row[col])
            if text and not text.isdigit():
                location = text
            elif text:
                electors = int(text)
        nota = at(row, layout.nota_col)
        rejected = at(row, layout.rejected_col)
        total = at(row, layout.total_col)
        booths.append(
            {
                "polling_station_serial": _num(row[_serial_col(layout.start)]),
                "location": location,
                "electors": electors,
                "votes": votes,
                "valid_votes": valid,
                "rejected_votes": rejected,
                "nota": nota,
                "total": total or valid + rejected,
                "tendered_votes": at(row, layout.tendered_col),
            }
        )
    return layout, booths


def _parse_by_sums(document: Any) -> dict[str, Any] | None:
    previous: _SumLayout | None = None
    candidates: list[str] = []
    mirrored = False
    booths: list[dict[str, Any]] = []
    for page in document.pages:
        for table in page.extract_tables() or []:
            if not table or len(table) < 2:
                continue
            parsed = _parse_sum_table(table, previous)
            if parsed is None:
                continue
            layout, table_booths = parsed
            if previous and layout.names is None:
                layout.names = previous.names
            previous = layout
            if layout.names and len(layout.names) >= len(candidates):
                candidates, mirrored = layout.names, layout.mirrored
            booths.extend(table_booths)
    if not booths:
        return None
    return {"layout": "sum-anchored", "candidates": candidates, "mirrored": mirrored, "booths": booths}


def pdf_has_extractable_grid(pdf_bytes: bytes) -> bool:
    """True if the PDF has text or tables pdfplumber can read (false for pure scan pages)."""
    from io import BytesIO

    import pdfplumber

    with pdfplumber.open(BytesIO(pdf_bytes)) as document:
        for page in document.pages[:5]:
            if page.chars:
                return True
            if page.extract_tables():
                return True
    return False


def parse_form20_pdf(pdf_bytes: bytes) -> dict[str, Any]:
    from io import BytesIO

    import pdfplumber

    all_booths: list[dict[str, Any]] = []
    candidates: list[str] = []
    layout = "unknown"

    with pdfplumber.open(BytesIO(pdf_bytes)) as document:
        anchored = _parse_by_sums(document)
        if anchored is not None:
            return _finish(anchored["layout"], anchored["candidates"], anchored["booths"], anchored["mirrored"])
        for page in document.pages:
            tables = page.extract_tables() or []
            for table in tables:
                if not table or len(table) < 2:
                    continue
                page_layout, page_candidates, page_booths = _parse_grid_table(table)
                if not page_booths:
                    continue
                layout = page_layout
                if page_candidates and (not candidates or len(page_candidates) >= len(candidates)):
                    candidates = page_candidates
                candidate_count = len(candidates)
                for booth in page_booths:
                    if len(booth["votes"]) < candidate_count:
                        booth["votes"] = booth["votes"] + [0] * (candidate_count - len(booth["votes"]))
                    elif len(booth["votes"]) > candidate_count:
                        booth["votes"] = booth["votes"][:candidate_count]
                    all_booths.append(booth)

    return _finish(layout, candidates, all_booths, False)


def _finish(layout: str, candidates: list[str], all_booths: list[dict[str, Any]], mirrored: bool) -> dict[str, Any]:
    seen: set[int] = set()
    unique_booths: list[dict[str, Any]] = []
    for booth in sorted(all_booths, key=lambda item: item["polling_station_serial"]):
        serial = booth["polling_station_serial"]
        # A blank row of zeros passes the sum check (0 == 0); booths start at 1.
        if not serial or serial < 1 or serial in seen:
            continue
        seen.add(serial)
        unique_booths.append(booth)

    return {
        "layout": layout,
        "candidates": candidates,
        "booths": unique_booths,
        "booth_count": len(unique_booths),
        "names_mirrored": mirrored,
    }


def apply_official_names(parsed: dict[str, Any], official: list[dict[str, Any]]) -> bool:
    """Replace Form 20 candidate names with the official result's, matched by vote totals.

    Form 20 names are often mirrored or wrapped, and party names sometimes stand in for
    them. The official final-round names are clean. Each Form 20 column is paired with
    the official candidate of the same rank by votes; this is only done when the counts
    agree and the top candidates' booth totals are within 85-101% of their official
    totals (Form 20 leaves out postal votes). Returns whether names were replaced.
    """
    people = [
        c
        for c in official
        if (c.get("name") or "").strip()
        and (c.get("name") or "").strip().upper() != "NOTA"
        and (c.get("party") or "").strip().lower() != "total"
    ]
    candidates = parsed.get("candidates") or []
    if not people or len(people) != len(candidates):
        return False
    sums = [0] * len(candidates)
    for booth in parsed.get("booths") or []:
        for index, value in enumerate(booth["votes"][: len(sums)]):
            sums[index] += value or 0
    columns = sorted(range(len(sums)), key=lambda i: -sums[i])
    ranked = sorted(people, key=lambda c: -(c.get("total") or 0))
    for column, person in zip(columns[:3], ranked[:3]):
        total = person.get("total") or 0
        if total <= 0 or not 0.85 <= sums[column] / total <= 1.01:
            return False
    names = list(candidates)
    for column, person in zip(columns, ranked):
        names[column] = person["name"].strip()
    parsed["candidates"] = names
    return True
