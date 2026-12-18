"""Tests for TN-Budget/build_budget.py and the committed figures."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import pytest

_DIR = Path(__file__).resolve().parent.parent / "TN-Budget"
_spec = importlib.util.spec_from_file_location("build_budget", _DIR / "build_budget.py")
bb = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(bb)
RAW = max(p for p in (_DIR / "raw").iterdir() if p.is_dir())


def test_manifest_is_up_to_date():
    assert json.loads((_DIR / "manifests" / "budget.json").read_text(encoding="utf-8")) == bb.build(RAW)


def test_a_mistyped_amount_is_caught():
    rows = bb.read_csv(RAW / "demands.csv")
    totals = json.loads((RAW / "summary.json").read_text(encoding="utf-8"))["act_totals"]
    rows[13]["voted_revenue"] = str(int(rows[13]["voted_revenue"]) + 1000)
    with pytest.raises(ValueError, match="voted_revenue"):
        bb.check_act(rows, totals)


def test_act_agrees_with_the_citizens_guide():
    """Sector totals printed in the 2026-27 guide, rebuilt from the Act's demands."""
    total = {d["demand"]: d["total"] for d in bb.build(_DIR / "raw" / "2026-27")["demands"]}
    printed = {
        (14,): 15828, (22,): 14552, (19,): 23357, (21,): 21524, (20, 43): 52920, (42,): 39609,
        (48,): 13561, (40,): 9264, (26, 34): 38715, (12, 13): 22859, (45,): 9819, (4,): 3938, (27, 44): 6556,
    }
    for demands, crore in printed.items():
        assert abs(sum(total[d] for d in demands) - crore) <= 1, demands
