"""Tests for TN-Map/fetch_boundaries.py and the district map it writes."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

_DIR = Path(__file__).resolve().parent.parent / "TN-Map"
sys.path.insert(0, str(_DIR))

import fetch_boundaries as fb  # noqa: E402


def _way(ref: int, *points: tuple[float, float], role: str = "outer") -> dict:
    return {"type": "way", "ref": ref, "role": role, "geometry": [{"lon": x, "lat": y} for x, y in points]}


def test_shared_border_is_the_same_on_both_sides():
    """Two squares side by side; the wobble on their shared border is dropped once."""
    shared = _way(1, (1, 0), (1.001, 0.5), (1, 1))
    osm = {
        "elements": [
            {"id": 10, "tags": {"name": "Sivagangai"}, "members": [shared, _way(2, (1, 1), (0, 1), (0, 0), (1, 0))]},
            {"id": 11, "tags": {"name": "Chennai District"}, "members": [shared, _way(3, (1, 0), (2, 0), (2, 1), (1, 1))]},
        ]
    }
    chennai, sivaganga = fb.build(osm)["features"]
    assert chennai["properties"]["district"] == "Chennai"
    assert sivaganga["properties"]["district"] == "Sivaganga"
    for feature in (chennai, sivaganga):
        ring = feature["geometry"]["coordinates"][0]
        assert ring[0] == ring[-1]
        assert (1.001, 0.5) not in ring
        assert fb.signed_area(ring) == pytest.approx(-1)  # clockwise, as d3-geo needs


def test_a_gap_in_a_border_is_an_error():
    with pytest.raises(ValueError, match="gap"):
        fb.join_rings([[(0, 0), (1, 0)], [(2, 0), (0, 0)]])


def test_map_file_has_every_district_and_its_licence():
    geo = json.loads((_DIR / "tamil-nadu-districts.geojson").read_text(encoding="utf-8"))
    assert len({f["properties"]["district"] for f in geo["features"]}) == 38
    assert "OpenStreetMap contributors" in json.loads((_DIR / "manifest.json").read_text(encoding="utf-8"))["license"]
