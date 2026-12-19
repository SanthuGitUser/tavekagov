#!/usr/bin/env python3
"""Export committed TN government JSON data to CSV for open-data consumption.

Reads JSON files committed under TN-*/ and writes flattened CSV files to
web/public/csv/. One CSV per feed/dataset so the data can be consumed by
spreadsheets and data tools. The deploy workflow runs this before the build, so
the files are served at <site>/csv/<name>.csv (linked from the About page).

Paused sections (web/src/lib/pausedSections.ts) are left out.

Usage:
  python scripts/export_csv.py              # export all feeds
  python scripts/export_csv.py --feed dipr_press_releases  # export a single feed
"""

from __future__ import annotations

import csv
import json
import sys
from pathlib import Path
from typing import Any
from urllib.parse import quote

_REPO_ROOT = Path(__file__).resolve().parent.parent
_EXPORTS_DIR = _REPO_ROOT / "web" / "public" / "csv"


def _flatten(value: Any, prefix: str = "") -> dict[str, Any]:
    """Flatten nested dicts/lists into dot-keyed columns."""
    out: dict[str, Any] = {}
    if isinstance(value, dict):
        for k, v in value.items():
            key = f"{prefix}.{k}" if prefix else k
            out.update(_flatten(v, key))
    elif isinstance(value, list):
        out[prefix] = json.dumps(value, ensure_ascii=False)
    else:
        out[prefix] = value
    return out


def _write_csv(path: Path, rows: list[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if not rows:
        path.write_text("", encoding="utf-8")
        return
    fieldnames: list[str] = []
    for row in rows:
        for k in row:
            if k not in fieldnames:
                fieldnames.append(k)
    # BOM so Excel reads Tamil and other non-ASCII text as UTF-8.
    with open(path, "w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


def _items_from_payload(payload: dict[str, Any], pointer: list[str]) -> list[dict[str, Any]]:
    cur: Any = payload
    for key in pointer:
        if not isinstance(cur, dict):
            return []
        cur = cur.get(key)
    if not isinstance(cur, list):
        return []
    return [i for i in cur if isinstance(i, dict)]


def _extract_common_metadata(payload: dict[str, Any]) -> dict[str, Any]:
    return {
        "source_date": payload.get("date", ""),
        "fetched_at": payload.get("fetchedAt", ""),
        "last_fetched_at": payload.get("lastFetchedAt", ""),
        "fetch_count": payload.get("fetchCount", ""),
        "source_url": payload.get("source_url", ""),
    }

# ---------------------------------------------------------------------------
# Feed definitions: (output name, directory glob, JSON pointer to items array)
# ---------------------------------------------------------------------------

# Same base the web app uses for these PDFs (pressReleaseParseUtils.ts).
_DIPR_BASE = "https://dipr.tn.gov.in/dipr_api/v1"

# Daily files of any year (not just 2026), e.g. 2027-01-05.json.
_DAILY = "[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9].json"

FEEDS: dict[str, tuple[str, list[str]]] = {
    "dipr_press_releases": (
        f"TN-DIPR-Press-Release/Response-JSON/{_DAILY}",
        ["response", "data"],
    ),
    "gov_press_release_images": (
        f"TN-GOV-Press-Release/Response-JSON/{_DAILY}",
        ["releases"],
    ),
    "dvac_press_releases": (
        f"TN-DVAC-Press-Release/Response-JSON/{_DAILY}",
        ["releases"],
    ),
    "ministers": (
        "TN-GOV_Council-Of-Ministers/manifests/tn_ministers.json",
        ["ministers"],
    ),
    "districts": (
        "TN-GOV_Districts/manifests/tn_districts.json",
        ["districts"],
    ),
    "constituencies": (
        "TN-Constituencies/manifests/tn_constituencies.json",
        ["constituencies"],
    ),
}


def export_feed(key: str) -> tuple[int, Path]:
    """Export one feed to CSV. Returns (row count, output path)."""
    if key not in FEEDS:
        raise KeyError(f"Unknown feed: {key}. Available: {', '.join(sorted(FEEDS))}")

    glob_pattern, pointer = FEEDS[key]
    out_path = _EXPORTS_DIR / f"{key}.csv"

    all_rows: list[dict[str, Any]] = []
    matched = False

    for path in sorted(_REPO_ROOT.glob(glob_pattern)):
        if ".venv" in path.parts or "node_modules" in path.parts:
            continue
        matched = True
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            continue
        if not isinstance(payload, dict):
            continue

        meta = _extract_common_metadata(payload)
        items = _items_from_payload(payload, pointer)

        for item in items:
            flat = _flatten(item)
            if key == "dipr_press_releases" and item.get("press_file_name"):
                # The source gives a path on its own site; add the full link.
                flat["pdf_url"] = _DIPR_BASE + quote("/" + item["press_file_name"].lstrip("/"), safe="/%")
            row = {**meta, **flat}
            all_rows.append(row)

    if not matched:
        print(f"  No files matched for {key} ({glob_pattern})", file=sys.stderr)
        return 0, out_path

    def _sort_key(row):
        for date_field in ("date", "pr_date", "release_date", "go_date", "issue_date", "pub_date"):
            if date_field in row and row[date_field]:
                return str(row[date_field])
        return ""

    all_rows.sort(key=_sort_key)
    _write_csv(out_path, all_rows)
    return len(all_rows), out_path


def main() -> int:
    import argparse

    parser = argparse.ArgumentParser(description="Export TN government JSON data to CSV.")
    parser.add_argument(
        "--feed",
        help=f"Feed to export (default: all). Choices: {', '.join(sorted(FEEDS))}",
    )
    args = parser.parse_args()

    _EXPORTS_DIR.mkdir(parents=True, exist_ok=True)

    keys = [args.feed] if args.feed else sorted(FEEDS)
    total = 0
    for key in keys:
        try:
            count, path = export_feed(key)
            print(f"  {key}: {count} row(s) -> {path.relative_to(_REPO_ROOT)}")
            total += count
        except KeyError as exc:
            print(f"  {key}: {exc}", file=sys.stderr)
            return 1
        if not count:
            print(f"  {key}: no rows, refusing to publish an empty file", file=sys.stderr)
            return 1

    print(f"\nExported {total} total row(s) across {len(keys)} feed(s) to {_EXPORTS_DIR.relative_to(_REPO_ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
