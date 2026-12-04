"""Checks on the committed JSON data, so a broken scraper output fails CI before deploy."""

import json
import re
from pathlib import Path

import pytest

from json_validate import validate_manifest_base

REPO_ROOT = Path(__file__).resolve().parent.parent
ISO_DAILY_NAME = re.compile(r"^\d{4}-\d{2}-\d{2}\.json$")

# Folders whose JSON files all carry the base manifest fields (fetchedAt, count).
BASE_MANIFEST_DIRS = [
    "TN-DVAC-Press-Release/Response-JSON",
    "TN-GOV-Press-Release/Response-JSON",
    "TN-Government-Orders/Response-JSON",
    "TN-IAS_Transfers-Postings/Response-JSON",
    "TN-TVA-Magazine",
    "TN-Finance-Notifications/manifests",
    "TN-GOV_Council-Of-Ministers/manifests",
    "TN-GOV_Departments/manifests",
    "TN-GOV_Districts/manifests",
    "TN-Govt-Schemes/manifests",
]

# Daily feeds: every file must be named YYYY-MM-DD.json.
DAILY_DIRS = [
    "TN-DIPR-Press-Release/Response-JSON",
    "TN-DVAC-Press-Release/Response-JSON",
    "TN-GOV-Press-Release/Response-JSON",
    "TN-IAS_Transfers-Postings/Response-JSON",
    "TN-News/Response-JSON",
]


def _data_json_files() -> list[Path]:
    return sorted(
        p
        for p in REPO_ROOT.glob("TN-*/**/*.json")
        if "node_modules" not in p.parts and ".venv" not in p.parts
    )


def _rel(path: Path) -> str:
    return path.relative_to(REPO_ROOT).as_posix()


@pytest.mark.parametrize("path", _data_json_files(), ids=_rel)
def test_json_parses(path: Path) -> None:
    json.loads(path.read_text(encoding="utf-8"))


@pytest.mark.parametrize(
    "path",
    [p for d in BASE_MANIFEST_DIRS for p in sorted((REPO_ROOT / d).rglob("*.json"))],
    ids=_rel,
)
def test_base_manifest_fields(path: Path) -> None:
    payload = json.loads(path.read_text(encoding="utf-8"))
    assert isinstance(payload, dict)
    assert validate_manifest_base(payload) == []


@pytest.mark.parametrize("folder", DAILY_DIRS)
def test_daily_file_names(folder: str) -> None:
    directory = REPO_ROOT / folder
    if not directory.is_dir():
        pytest.skip(f"{folder} not present")
    bad = [p.name for p in directory.glob("*.json") if not ISO_DAILY_NAME.match(p.name)]
    assert bad == []


def test_sync_state_job_keys_are_values_not_constant_names() -> None:
    state = json.loads((REPO_ROOT / "Sync-Config" / "last-sync.json").read_text(encoding="utf-8"))
    assert not [key for key in state.get("jobs", {}) if key.startswith("JOB_")]


# ---------------------------------------------------------------------------
# Per-feed JSON schema validation
#
# Only feeds listed in _CONFORMING_FEEDS are validated. Legacy data that
# pre-dates the schemas (election Form 20 AC files, TVK manifesto, etc.)
# is skipped until it is migrated to the schema contract.
# ---------------------------------------------------------------------------

try:
    import jsonschema  # noqa: E402
    from jsonschema import Draft202012Validator

    _SCHEMA_DIR = REPO_ROOT / "docs" / "schemas"

    with open(_SCHEMA_DIR / "daily-feed.schema.json", encoding="utf-8") as _f:
        _DAILY_VALIDATOR = Draft202012Validator(json.load(_f))
    with open(_SCHEMA_DIR / "manifest.schema.json", encoding="utf-8") as _f:
        _MANIFEST_VALIDATOR = Draft202012Validator(json.load(_f))
    with open(_SCHEMA_DIR / "go-order.schema.json", encoding="utf-8") as _f:
        _GO_ORDER_VALIDATOR = Draft202012Validator(json.load(_f))

    _HAS_JSONSCHEMA = True
except ImportError:  # pragma: no cover - CI installs jsonschema
    _HAS_JSONSCHEMA = False

# Directory -> (validator, label) for feeds expected to conform to schemas.
# Add a feed here once its committed JSON matches the schema contract.
_CONFORMING_FEEDS: dict[str, tuple[object, str]] = {
    # Daily feeds with top-level count (match daily-feed.schema.json):
    "TN-DVAC-Press-Release/Response-JSON": (_DAILY_VALIDATOR, "daily-feed"),
    "TN-GOV-Press-Release/Response-JSON": (_DAILY_VALIDATOR, "daily-feed"),
    "TN-IAS_Transfers-Postings/Response-JSON": (_DAILY_VALIDATOR, "daily-feed"),
    "TN-TVA-Magazine/Response-JSON": (_DAILY_VALIDATOR, "daily-feed"),
    # DIPR and TN-News lack top-level count (different structure) — skip until migrated.
    "TN-Government-Orders/Response-JSON": (_GO_ORDER_VALIDATOR, "go-order"),
    "TN-Government-Orders/Response-JSON": (_GO_ORDER_VALIDATOR, "go-order"),
    # Manifest directories:
    "TN-GOV_Departments/manifests": (_MANIFEST_VALIDATOR, "manifest"),
    "TN-GOV_Council-Of-Ministers/manifests": (_MANIFEST_VALIDATOR, "manifest"),
    "TN-GOV_Districts/manifests": (_MANIFEST_VALIDATOR, "manifest"),
    # TN-Constituencies/manifests: tn_mla_myneta.json uses generated_at/source instead of
    # fetchedAt/source_url — skip until migrated to the manifest schema.
    "TN-Govt-Schemes/manifests": (_MANIFEST_VALIDATOR, "manifest"),
    "TN-Finance-Notifications/manifests": (_MANIFEST_VALIDATOR, "manifest"),
    "TN-TVA-Magazine/manifests": (_MANIFEST_VALIDATOR, "manifest"),
}


def _validator_for_path(path: Path):
    rel = path.relative_to(REPO_ROOT).as_posix()
    for prefix, (validator, _label) in _CONFORMING_FEEDS.items():
        if rel.startswith(prefix + "/"):
            return validator
    return None


def _conforming_json_files() -> list[Path]:
    files: list[Path] = []
    for path in REPO_ROOT.glob("TN-*/**/*.json"):
        if "node_modules" in path.parts or ".venv" in path.parts:
            continue
        if _validator_for_path(path) is not None:
            files.append(path)
    return sorted(files)


@pytest.mark.skipif(not _HAS_JSONSCHEMA, reason="jsonschema not installed")
@pytest.mark.parametrize(
    "path", _conforming_json_files(), ids=lambda p: p.relative_to(REPO_ROOT).as_posix()
)
def test_committed_json_matches_feed_schema(path: Path):
    validator = _validator_for_path(path)
    assert validator is not None, f"No schema for {path}"
    payload = json.loads(path.read_text(encoding="utf-8"))
    errors = list(validator.iter_errors(payload))
    assert errors == [], [f"{e.message} (at {e.absolute_path})" for e in errors]
