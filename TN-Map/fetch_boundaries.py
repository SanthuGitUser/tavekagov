"""
Build tamil-nadu-districts.geojson from OpenStreetMap district boundaries.

OpenStreetMap data is © OpenStreetMap contributors, under the Open Database License (ODbL):
pages that draw this file must credit them, and the file itself stays under the ODbL.

Run by hand when a district is created or redrawn (the nightly sync doesn't run it):
  python TN-Map/fetch_boundaries.py
"""

from __future__ import annotations

import json
import sys
from datetime import datetime
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

_DIR = Path(__file__).resolve().parent
_OUTPUT = _DIR / "tamil-nadu-districts.geojson"
_MANIFEST = _DIR / "manifest.json"
_DISTRICTS = _DIR.parent / "TN-GOV_Districts" / "manifests" / "tn_districts.json"

OVERPASS_URL = "https://overpass-api.de/api/interpreter"
QUERY = """[out:json][timeout:170];
area["ISO3166-2"="IN-TN"]["admin_level"="4"]->.tn;
relation(area.tn)["boundary"="administrative"]["admin_level"="5"];
out geom;"""

#: OpenStreetMap names that differ from the ones in this file (district-name-aliases.json
#: then maps these to tn.gov.in's names).
NAMES = {
    "Kanchipuram": "Kancheepuram",
    "Kanniyakumari": "Kanyakumari",
    "Sivagangai": "Sivaganga",
    "Thoothukudi": "Thoothukkudi",
    "Tirupattur": "Tirupathur",
}
#: Border detail to drop, in degrees (about 400 m), and the smallest island or hole to keep.
TOLERANCE = 0.004
MIN_RING_AREA = 0.0002

Point = tuple[float, float]


def simplify(points: list[Point], tolerance: float = TOLERANCE) -> list[Point]:
    """Douglas-Peucker: drop points closer than `tolerance` to the line between their neighbours."""
    if len(points) < 3:
        return points
    keep = {0, len(points) - 1}
    stack = [(0, len(points) - 1)]
    while stack:
        first, last = stack.pop()
        (ax, ay), (bx, by) = points[first], points[last]
        dx, dy = bx - ax, by - ay
        length = dx * dx + dy * dy
        worst, index = 0.0, 0
        for i in range(first + 1, last):
            px, py = points[i]
            t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / length)) if length else 0.0
            distance = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2
            if distance > worst:
                worst, index = distance, i
        if worst > tolerance**2:
            keep.add(index)
            stack += [(first, index), (index, last)]
    return [points[i] for i in sorted(keep)]


def join_rings(ways: list[list[Point]]) -> list[list[Point]]:
    """Closed rings from border pieces that meet end to end."""
    pieces = [list(w) for w in ways]
    rings = []
    while pieces:
        ring = pieces.pop()
        while ring[0] != ring[-1]:
            for i, piece in enumerate(pieces):
                if piece[0] == ring[-1]:
                    ring += pieces.pop(i)[1:]
                    break
                if piece[-1] == ring[-1]:
                    ring += pieces.pop(i)[::-1][1:]
                    break
            else:
                raise ValueError(f"a border has a gap at {ring[-1]}")
        rings.append(ring)
    return rings


def signed_area(ring: list[Point]) -> float:
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:], strict=False)) / 2


def _contains(ring: list[Point], point: Point) -> bool:
    x, y = point
    inside = False
    for (ax, ay), (bx, by) in zip(ring, ring[1:], strict=False):
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax:
            inside = not inside
    return inside


def district_geometry(relation: dict[str, Any], lines: dict[int, list[Point]]) -> dict[str, Any]:
    """The relation as a Polygon or MultiPolygon. d3-geo wants outer rings clockwise."""

    def rings(role: str) -> list[list[Point]]:
        ways = [lines[m["ref"]] for m in relation["members"] if m["type"] == "way" and m["role"] == role]
        found = [r for r in join_rings(ways) if abs(signed_area(r)) >= MIN_RING_AREA]
        clockwise = role == "outer"
        return [r if (signed_area(r) < 0) == clockwise else r[::-1] for r in found]

    polygons = [[outer] for outer in sorted(rings("outer"), key=signed_area)]
    for hole in rings("inner"):
        next(p for p in polygons if _contains(p[0], hole[0])).append(hole)
    if len(polygons) == 1:
        return {"type": "Polygon", "coordinates": polygons[0]}
    return {"type": "MultiPolygon", "coordinates": polygons}


def build(osm: dict[str, Any]) -> dict[str, Any]:
    """GeoJSON from an Overpass reply. A border shared by two districts is simplified once."""
    lines: dict[int, list[Point]] = {}
    for relation in osm["elements"]:
        for member in relation["members"]:
            if member["type"] == "way" and member["ref"] not in lines:
                points = [(round(p["lon"], 4), round(p["lat"], 4)) for p in member["geometry"]]
                lines[member["ref"]] = simplify(points)
    features = []
    for relation in osm["elements"]:
        tags = relation["tags"]
        name = (tags.get("name:en") or tags["name"]).removesuffix(" District")
        features.append(
            {
                "type": "Feature",
                "properties": {"district": NAMES.get(name, name), "osm_relation": relation["id"]},
                "geometry": district_geometry(relation, lines),
            }
        )
    features.sort(key=lambda f: f["properties"]["district"])
    return {"type": "FeatureCollection", "features": features}


def main() -> None:
    sys.path.insert(0, str(_DIR.parent / "Sync-Config"))
    from http_client import build_retry_session

    session = build_retry_session(headers={"User-Agent": "tn-open-data-map/1.0"})
    response = session.post(OVERPASS_URL, data={"data": QUERY}, timeout=(15, 200))
    response.raise_for_status()
    osm = response.json()
    geo = build(osm)

    aliases = json.loads((_DIR / "district-name-aliases.json").read_text(encoding="utf-8"))
    names = [f["properties"]["district"] for f in geo["features"]]
    expected = {d["name"] for d in json.loads(_DISTRICTS.read_text(encoding="utf-8"))["districts"]}
    if {aliases.get(n, n) for n in names} != expected:
        raise SystemExit(f"District names differ from tn.gov.in: {sorted({aliases.get(n, n) for n in names} ^ expected)}")

    _OUTPUT.write_text(json.dumps(geo, separators=(",", ":")), encoding="utf-8")
    manifest = {
        "source": "OpenStreetMap, through the Overpass API",
        "source_url": "https://www.openstreetmap.org/",
        "license": "Open Database License (ODbL) 1.0, © OpenStreetMap contributors",
        "license_url": "https://www.openstreetmap.org/copyright",
        "osm_data_as_of": osm["osm3s"]["timestamp_osm_base"],
        "fetchedAt": datetime.now(ZoneInfo("Asia/Kolkata")).isoformat(timespec="seconds"),
        "feature_count": len(names),
        "geo_districts": names,
        "notes": "Borders simplified to about 400 m. district-name-aliases.json maps these names to tn.gov.in's.",
    }
    _MANIFEST.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {_OUTPUT} ({_OUTPUT.stat().st_size:,} bytes, {len(names)} districts)")


if __name__ == "__main__":
    main()
