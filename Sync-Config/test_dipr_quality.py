"""Tests for the DIPR press release quality checks."""

from __future__ import annotations

import importlib.util
import json
from datetime import date
from pathlib import Path

_SCRIPT = Path(__file__).resolve().parent.parent / "TN-DIPR-Press-Release" / "dipr_quality.py"
_spec = importlib.util.spec_from_file_location("dipr_quality", _SCRIPT)
q = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(q)


def _write(folder: Path, day: str, items: list[dict]) -> None:
    (folder / f"{day}.json").write_text(json.dumps({"response": {"data": items}}), encoding="utf-8")


def _item(id_: int, name: str) -> dict:
    return {"id": str(id_), "press_name": name, "press_file_name": f"/f/{id_}.pdf"}


def test_release_number_reads_dipr_series_only() -> None:
    assert q.release_number("DIPR-P.R.No.016 - Hon'ble CM Press Release") == 16
    assert q.release_number("DIPR - P.R.NO.505 - CM letter") == 505
    assert q.release_number("DIPR-PR NO.021-OML Press Release") == 21
    assert q.release_number("TNLA-P.R.No.04 - Assembly") is None


def test_report_finds_gaps_empty_weekdays_and_duplicates(tmp_path: Path) -> None:
    _write(tmp_path, "2026-12-07", [_item(1, "DIPR-P.R.No.100 - a"), _item(2, "DIPR-P.R.No.100 - a Tamil")])
    _write(tmp_path, "2026-12-08", [_item(3, "DIPR-P.R.No.103 - b")])
    # 9 Dec (Wed) missing; 13 Dec is a Sunday and does not count.
    _write(tmp_path, "2026-12-10", [_item(3, "DIPR-P.R.No.103 - b again")])
    _write(tmp_path, "2026-12-11", [_item(4, "DIPR-P.R.No.104 - c")])
    _write(tmp_path, "2026-12-12", [_item(5, "DIPR-P.R.No.105 - d")])
    _write(tmp_path, "2026-12-14", [_item(6, "DIPR-P.R.No.106 - e")])
    report = q.quality_report(tmp_path, date(2026, 12, 15))
    assert report["missing_numbers"] == 2
    assert report["recent_missing_numbers"] == [101, 102]
    assert report["recent_empty_weekdays"] == ["2026-12-09"]
    assert report["duplicates"] == 1
