#!/usr/bin/env python3
"""Validate committed JSON files against per-feed JSON Schemas.

Maps each JSON file under TN-*/ to the matching schema based on its path
and reports any validation failures. Exits non-zero if any file is invalid.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

try:
    import jsonschema
except ImportError:  # pragma: no cover - dependency installed by CI
    print("jsonschema not installed. Run: pip install jsonschema", file=sys.stderr)
    sys.exit(2)

_REPO_ROOT = Path(__file__).resolve().parent.parent
_SCHEMA_DIR = _REPO_ROOT / "docs" / "schemas"

with open(_SCHEMA_DIR / "daily-feed.schema.json", encoding="utf-8") as _f:
    _DAILY_FEED_SCHEMA = json.load(_f)
with open(_SCHEMA_DIR / "manifest.schema.json", encoding="utf-8") as _f:
    _MANIFEST_SCHEMA = json.load(_f)
with open(_SCHEMA_DIR / "go-order.schema.json", encoding="utf-8") as _f:
    _GO_ORDER_SCHEMA = json.load(_f)

_DAILY_VALIDATOR = jsonschema.Draft202012Validator(_DAILY_FEED_SCHEMA)
_MANIFEST_VALIDATOR = jsonschema.Draft202012Validator(_MANIFEST_SCHEMA)
_GO_ORDER_VALIDATOR = jsonschema.Draft202012Validator(_GO_ORDER_SCHEMA)


# Directory -> (validator, label) for feeds expected to conform to schemas.
# Keep in sync with Sync-Config/test_data_files.py _CONFORMING_FEEDS.
_CONFORMING_FEEDS: dict[str, tuple[object, str]] = {
    "TN-DVAC-Press-Release/Response-JSON": (_DAILY_VALIDATOR, "daily-feed"),
    "TN-GOV-Press-Release/Response-JSON": (_DAILY_VALIDATOR, "daily-feed"),
    "TN-IAS_Transfers-Postings/Response-JSON": (_DAILY_VALIDATOR, "daily-feed"),
    "TN-TVA-Magazine/Response-JSON": (_DAILY_VALIDATOR, "daily-feed"),
    "TN-Government-Orders/Response-JSON": (_GO_ORDER_VALIDATOR, "go-order"),
    "TN-GOV_Departments/manifests": (_MANIFEST_VALIDATOR, "manifest"),
    "TN-GOV_Council-Of-Ministers/manifests": (_MANIFEST_VALIDATOR, "manifest"),
    "TN-GOV_Districts/manifests": (_MANIFEST_VALIDATOR, "manifest"),
    "TN-Govt-Schemes/manifests": (_MANIFEST_VALIDATOR, "manifest"),
    "TN-Finance-Notifications/manifests": (_MANIFEST_VALIDATOR, "manifest"),
    "TN-TVA-Magazine/manifests": (_MANIFEST_VALIDATOR, "manifest"),
}


def _validator_for_path(path: Path):
    """Return (validator, label) for a JSON file path, or (None, None)."""
    rel = path.relative_to(_REPO_ROOT).as_posix()
    for prefix, (validator, label) in _CONFORMING_FEEDS.items():
        if rel.startswith(prefix + "/"):
            return validator, label
    return None, None


def main() -> int:
    errors: list[str] = []
    checked = 0

    for path in sorted(_REPO_ROOT.glob("TN-*/**/*.json")):
        if ".venv" in path.parts or "node_modules" in path.parts:
            continue
        validator, label = _validator_for_path(path)
        if validator is None:
            continue

        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            errors.append(f"{path}: invalid JSON: {exc}")
            continue
        except OSError as exc:
            errors.append(f"{path}: cannot read: {exc}")
            continue

        checked += 1
        for error in validator.iter_errors(payload):
            pointer = "/".join(str(p) for p in error.absolute_path) or "(root)"
            errors.append(f"{path}: {error.message} (at {pointer})")

    print(f"Validated {checked} JSON file(s) against schemas.")
    if errors:
        print(f"\n{len(errors)} validation error(s):", file=sys.stderr)
        for err in errors:
            print(f"  {err}", file=sys.stderr)
        return 1

    print("All JSON files valid.")
    return 0


if __name__ == "__main__":
    sys.exit(main())