#!/usr/bin/env python3
"""Generate RSS 2.0 feeds from committed TN government JSON data.

Reads JSON files committed under TN-*/ and writes RSS feed XML files to
the web/public/rss/ directory. One RSS feed per data source so users can
subscribe to updates via any RSS reader.

Usage:
  python scripts/generate_rss.py              # generate all feeds
  python scripts/generate_rss.py --feed dipr  # generate a single feed
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

_REPO_ROOT = Path(__file__).resolve().parent.parent
_RSS_DIR = _REPO_ROOT / "web" / "public" / "rss"
_SITE_URL = "https://santhugituser.github.io/tavekagov"


def _escape_xml(value: str) -> str:
    """Escape special characters for XML text content."""
    return (
        value.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
        .replace("'", "&apos;")
    )


def _parse_date(date_str: str | None) -> datetime | None:
    """Parse the date formats used in the feeds; None if missing or unknown."""
    if not date_str:
        return None
    try:
        dt = datetime.fromisoformat(date_str.replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except (ValueError, TypeError):
        pass
    for fmt in ("%d-%m-%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(date_str, fmt).replace(tzinfo=timezone.utc)
        except (ValueError, TypeError):
            pass
    return None


def _format_rfc2822(date_str: str | None) -> str:
    """Convert a date string to RFC 2822 format for RSS pubDate (always with a zone)."""
    dt = _parse_date(date_str) or datetime.now(timezone.utc)
    return dt.strftime("%a, %d %b %Y %H:%M:%S %z")


def _items_from_payload(
    payload: dict[str, Any], pointer: list[str]
) -> list[dict[str, Any]]:
    """Navigate a JSON pointer path to extract a list of items."""
    cur: Any = payload
    for key in pointer:
        if not isinstance(cur, dict):
            return []
        cur = cur.get(key)
    if not isinstance(cur, list):
        return []
    return [i for i in cur if isinstance(i, dict)]


def _clean_text(value: Any) -> str:
    """Clean a value for use as RSS text content."""
    if value is None:
        return ""
    text = str(value).strip()
    text = re.sub(r"\s+", " ", text)
    return text

def _build_rss_item(
    item: dict[str, Any],
    config: dict[str, Any],
    base_url: str,
) -> str:
    """Build a single RSS <item> element from a data item."""
    title = _clean_text(item.get(config["title_field"], ""))
    link = _clean_text(item.get(config.get("link_field") or "", ""))
    if link and not link.startswith(("http://", "https://")):
        # Relative file paths belong to the source site, not to this site.
        link_base = config.get("link_base") or base_url
        link = link_base.rstrip("/") + "/" + link.lstrip("/")

    description_parts: list[str] = []
    desc_field = config.get("desc_field")
    if desc_field:
        desc_val = _clean_text(item.get(desc_field, ""))
        if desc_val:
            description_parts.append(desc_val)

    skip_fields = {
        config["title_field"],
        config.get("date_field", ""),
        config.get("link_field", ""),
        desc_field or "",
    }
    for key in sorted(item.keys()):
        if key in skip_fields:
            continue
        val = item[key]
        if val is not None and val != "" and key not in ("id",):
            description_parts.append(f"{key}: {_clean_text(val)}")

    description = " | ".join(description_parts) if description_parts else title

    pub_date = ""
    date_field = config.get("date_field")
    if date_field:
        pub_date = _format_rfc2822(_clean_text(item.get(date_field, "")))

    guid = link or title or str(item.get("id", ""))

    return f"""  <item>
    <title>{_escape_xml(title)}</title>
    <link>{_escape_xml(link)}</link>
    <description>{_escape_xml(description)}</description>
    <pubDate>{_escape_xml(pub_date)}</pubDate>
    <guid>{_escape_xml(guid)}</guid>
  </item>"""


def generate_rss(feed_key: str) -> tuple[int, Path]:
    """Generate an RSS feed for a given feed key.

    Returns (item_count, output_path).
    """
    config = FEEDS[feed_key]
    out_path = _RSS_DIR / f"{feed_key}.xml"

    # (date, xml) pairs so items can be sorted newest first before rendering.
    items: list[tuple[datetime, str]] = []
    matched = False

    for path in sorted(_REPO_ROOT.glob(config["glob"])):
        if ".venv" in path.parts or "node_modules" in path.parts:
            continue
        matched = True
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            continue
        if not isinstance(payload, dict):
            continue

        feed_items = _items_from_payload(payload, config["pointer"])
        date_field = config.get("date_field")
        for item in feed_items:
            when = _parse_date(_clean_text(item.get(date_field))) if date_field else None
            items.append((when or _OLDEST, _build_rss_item(item, config, _SITE_URL)))

    if not matched:
        print(
            f"  No files matched for {feed_key} ({config['glob']})",
            file=sys.stderr,
        )
        return 0, out_path

    # Stable sort: undated items keep file order, after all dated ones.
    items.sort(key=lambda pair: pair[0], reverse=True)
    rendered = [xml for _, xml in items[:50]]

    last_build_date = datetime.now(timezone.utc).strftime("%a, %d %b %Y %H:%M:%S %z")

    rss = f"""<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>{_escape_xml(config["title"])}</title>
    <link>{_SITE_URL}</link>
    <description>{_escape_xml(config["description"])}</description>
    <lastBuildDate>{_escape_xml(last_build_date)}</lastBuildDate>
    <atom:link href="{_SITE_URL}/rss/{feed_key}.xml" rel="self" type="application/rss+xml" />
    {"".join(rendered)}
  </channel>
</rss>"""

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(rss, encoding="utf-8")
    return len(rendered), out_path
_OLDEST = datetime.min.replace(tzinfo=timezone.utc)

# Daily files of any year (not just 2026), e.g. 2027-01-05.json.
_DAILY = "[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9].json"

# Feed definitions: configuration for each RSS feed
FEEDS: dict[str, dict[str, Any]] = {
    "dipr_press_releases": {
        "glob": f"TN-DIPR-Press-Release/Response-JSON/{_DAILY}",
        "pointer": ["response", "data"],
        "title": "Tamil Nadu DIPR Press Releases",
        "description": "Tamil Nadu Department of Information and Public Relations press releases",
        "title_field": "press_name",
        "date_field": "pr_date",
        "link_field": "press_file_name",
        # Same base the web app uses for these PDFs (pressReleaseParseUtils.ts).
        "link_base": "https://dipr.tn.gov.in/dipr_api/v1",
        "desc_field": None,
    },
    "dvac_press_releases": {
        "glob": f"TN-DVAC-Press-Release/Response-JSON/{_DAILY}",
        "pointer": ["releases"],
        "title": "Tamil Nadu DVAC Press Releases",
        "description": "Directorate of Vigilance and Anti-Corruption press releases",
        "title_field": "title",
        "date_field": "release_date",
        "link_field": "pdf_url",
        "desc_field": None,
    },
    "government_orders": {
        "glob": "TN-Government-Orders/Response-JSON/*.json",
        "pointer": ["orders"],
        "title": "Tamil Nadu Government Orders",
        "description": "Tamil Nadu Government Orders (G.O.s) by department",
        "title_field": "go_name",
        "date_field": "go_date",
        "link_field": "pdf_url",
        "desc_field": "department_name",
    },
    "ministers": {
        "glob": "TN-GOV_Council-Of-Ministers/manifests/tn_ministers.json",
        "pointer": ["ministers"],
        "title": "Tamil Nadu Council of Ministers",
        "description": "Tamil Nadu Council of Ministers - minister portfolios and assignments",
        "title_field": "name",
        "date_field": None,
        "link_field": None,
        "desc_field": "designation",
    },
    "departments": {
        "glob": "TN-GOV_Departments/manifests/tn_departments.json",
        "pointer": ["departments"],
        "title": "Tamil Nadu Government Departments",
        "description": "Tamil Nadu government departments directory",
        "title_field": "name",
        "date_field": None,
        "link_field": "profile_url",
        "desc_field": "minister_name",
    },
    "govt_schemes": {
        "glob": "TN-Govt-Schemes/manifests/tn_govt_schemes.json",
        "pointer": ["schemes"],
        "title": "Tamil Nadu Government Schemes",
        "description": "Tamil Nadu state government schemes and welfare programs",
        "title_field": "title",
        "date_field": None,
        "link_field": None,
        "desc_field": "benefit_summary",
    },
}


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate RSS feeds from TN government JSON data."
    )
    parser.add_argument(
        "--feed",
        help=f"Feed to generate (default: all). Choices: {', '.join(sorted(FEEDS))}",
    )
    args = parser.parse_args()

    _RSS_DIR.mkdir(parents=True, exist_ok=True)

    keys = [args.feed] if args.feed else sorted(FEEDS)
    total = 0
    for key in keys:
        if key not in FEEDS:
            print(
                f"  {key}: unknown feed. Choices: {', '.join(sorted(FEEDS))}",
                file=sys.stderr,
            )
            return 1
        try:
            count, path = generate_rss(key)
            print(f"  {key}: {count} item(s) -> {path.relative_to(_REPO_ROOT)}")
            total += count
        except Exception as exc:  # noqa: BLE001
            print(f"  {key}: error - {exc}", file=sys.stderr)
            return 1

    print(
        f"\nGenerated {total} total item(s) across {len(keys)} feed(s) to {_RSS_DIR.relative_to(_REPO_ROOT)}/"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())