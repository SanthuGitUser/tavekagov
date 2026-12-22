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
]

# Daily feeds: every file must be named YYYY-MM-DD.json.
DAILY_DIRS = [
    "TN-DIPR-Press-Release/Response-JSON",
    "TN-DVAC-Press-Release/Response-JSON",
    "TN-GOV-Press-Release/Response-JSON",
    "TN-IAS_Transfers-Postings/Response-JSON",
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
# Per-feed JSON schemas (docs/schemas)
#
# Each committed data file is checked against the schema for its feed, so a
# scraper that quietly writes empty or malformed items fails CI before deploy.
# Every pattern must match at least one file, so a renamed folder can't make
# its check silently pass. Paused feeds keep the generic schemas.
# ---------------------------------------------------------------------------

try:
    from jsonschema import Draft202012Validator

    _HAS_JSONSCHEMA = True
except ImportError:  # pragma: no cover - CI installs jsonschema
    _HAS_JSONSCHEMA = False

SCHEMA_DIR = REPO_ROOT / "docs" / "schemas"

# Glob (relative to the repository root) -> schema file.
FEED_SCHEMAS: dict[str, str] = {
    # Active feeds
    "TN-DIPR-Press-Release/Response-JSON/*.json": "dipr-daily.schema.json",
    "TN-DVAC-Press-Release/Response-JSON/*.json": "dvac-daily.schema.json",
    "TN-GOV-Press-Release/Response-JSON/*.json": "gov-photo-daily.schema.json",
    "TN-GOV_Council-Of-Ministers/manifests/tn_ministers.json": "ministers.schema.json",
    "TN-GOV_Council-Of-Ministers/manifests/tn_ministers_wikipedia_portfolios.json": "ministers-wikipedia.schema.json",
    "TN-GOV_Districts/manifests/tn_districts.json": "districts.schema.json",
    "TN-Constituencies/manifests/tn_constituencies.json": "constituencies.schema.json",
    "TN-Election-Results/manifests/tn_assembly_2021_summary.json": "election-2021-summary.schema.json",
    "TN-Election-Results/manifests/tn_assembly_2026*_roundwise.json": "election-roundwise.schema.json",
    "TN-Election-Results/manifests/tn_assembly_2026*_final_round.json": "election-roundwise.schema.json",
    "TN-Election-Results/manifests/*_form20/manifest.json": "form20-index.schema.json",
    "TN-Election-Results/manifests/*_form20/ac/*.json": "form20-seat.schema.json",
    "TN-MoSPI-Stats/manifests/*.json": "mospi.schema.json",
    "TN-RBI-State-Finances/manifests/statements.json": "rbi-statements.schema.json",
    "TN-District-Income/manifests/*.json": "district-series.schema.json",
    "TN-Budget/manifests/budget.json": "budget.schema.json",
    "TN-Map/*.geojson": "geojson-map.schema.json",
    # Paused feeds: envelope only
    "TN-IAS_Transfers-Postings/Response-JSON/*.json": "daily-feed.schema.json",
    "TN-TVA-Magazine/Response-JSON/*.json": "daily-feed.schema.json",
    "TN-Government-Orders/Response-JSON/*.json": "go-order.schema.json",
    "TN-GOV_Departments/manifests/*.json": "manifest.schema.json",
    "TN-Finance-Notifications/manifests/*.json": "manifest.schema.json",
    "TN-TVA-Magazine/manifests/*.json": "manifest.schema.json",
}

_validators: dict[str, object] = {}


def _validator(schema_name: str):
    if schema_name not in _validators:
        schema = json.loads((SCHEMA_DIR / schema_name).read_text(encoding="utf-8"))
        Draft202012Validator.check_schema(schema)
        _validators[schema_name] = Draft202012Validator(schema)
    return _validators[schema_name]


def _schema_cases() -> list[tuple[Path, str]]:
    return [(path, schema) for pattern, schema in FEED_SCHEMAS.items() for path in sorted(REPO_ROOT.glob(pattern))]


def _load(rel: str):
    return json.loads((REPO_ROOT / rel).read_text(encoding="utf-8"))


@pytest.mark.parametrize("pattern", list(FEED_SCHEMAS))
def test_schema_pattern_matches_files(pattern: str) -> None:
    assert list(REPO_ROOT.glob(pattern)), f"no files match {pattern}; update FEED_SCHEMAS"


def test_every_schema_file_is_used() -> None:
    used = set(FEED_SCHEMAS.values()) | {"manifest-base.schema.json"}
    unused = sorted(p.name for p in SCHEMA_DIR.glob("*.schema.json") if p.name not in used)
    assert unused == []


@pytest.mark.skipif(not _HAS_JSONSCHEMA, reason="jsonschema not installed")
@pytest.mark.parametrize(("path", "schema"), _schema_cases(), ids=lambda v: _rel(v) if isinstance(v, Path) else v)
def test_committed_json_matches_feed_schema(path: Path, schema: str) -> None:
    payload = json.loads(path.read_text(encoding="utf-8"))
    errors = sorted(_validator(schema).iter_errors(payload), key=lambda e: list(e.absolute_path))
    assert errors == [], [f"{e.message} (at /{'/'.join(map(str, e.absolute_path))})" for e in errors[:10]]


# ---------------------------------------------------------------------------
# Checks a schema can't express
# ---------------------------------------------------------------------------

# Glob -> the list whose length the file's count field must equal.
COUNTED_LISTS: dict[str, tuple[str, str]] = {
    "TN-DVAC-Press-Release/Response-JSON/*.json": ("count", "releases"),
    "TN-GOV-Press-Release/Response-JSON/*.json": ("count", "releases"),
    "TN-GOV_Council-Of-Ministers/manifests/*.json": ("count", "ministers"),
    "TN-GOV_Districts/manifests/tn_districts.json": ("count", "districts"),
    "TN-Constituencies/manifests/tn_constituencies.json": ("count", "constituencies"),
    "TN-Election-Results/manifests/tn_assembly_2021_summary.json": ("count", "results"),
    "TN-Election-Results/manifests/tn_assembly_2026*_roundwise.json": ("count", "results"),
    "TN-Election-Results/manifests/tn_assembly_2026*_final_round.json": ("count", "results"),
    "TN-Election-Results/manifests/*_form20/manifest.json": ("count", "constituencies"),
    "TN-Election-Results/manifests/*_form20/ac/*.json": ("booth_count", "booths"),
    "TN-MoSPI-Stats/manifests/*.json": ("row_count", "rows"),
    "TN-Budget/manifests/budget.json": ("count", "demands"),
}


def _count_cases() -> list[tuple[Path, str, str]]:
    return [
        (path, count_key, list_key)
        for pattern, (count_key, list_key) in COUNTED_LISTS.items()
        for path in sorted(REPO_ROOT.glob(pattern))
    ]


@pytest.mark.parametrize(("path", "count_key", "list_key"), _count_cases(), ids=lambda v: _rel(v) if isinstance(v, Path) else v)
def test_count_matches_items(path: Path, count_key: str, list_key: str) -> None:
    payload = json.loads(path.read_text(encoding="utf-8"))
    assert payload[count_key] == len(payload[list_key])


def test_rbi_counts_match_statements() -> None:
    # One statement can span several sheets, so statement_count counts numbers.
    payload = _load("TN-RBI-State-Finances/manifests/statements.json")
    assert payload["statement_count"] == len({s["statement"] for s in payload["statements"]})
    assert payload["row_count"] == sum(len(s["rows"]) for s in payload["statements"])


def test_constituency_numbers_are_1_to_234_once_each() -> None:
    seats = _load("TN-Constituencies/manifests/tn_constituencies.json")["constituencies"]
    assert sorted(s["ac_number"] for s in seats) == list(range(1, 235))
    vacant_with_party = [s["ac_number"] for s in seats if s["vacancy"] and s["party"]]
    assert vacant_with_party == []


def test_exactly_one_chief_minister() -> None:
    ministers = _load("TN-GOV_Council-Of-Ministers/manifests/tn_ministers.json")["ministers"]
    assert sum(1 for m in ministers if m.get("is_chief_minister")) == 1


@pytest.mark.parametrize(
    "path", sorted(REPO_ROOT.glob("TN-Election-Results/manifests/*_form20/ac/*.json")), ids=_rel
)
def test_form20_votes_line_up_with_candidates(path: Path) -> None:
    payload = json.loads(path.read_text(encoding="utf-8"))
    width = len(payload["candidates"])
    bad = [b["polling_station_serial"] for b in payload["booths"] if len(b["votes"]) != width]
    assert bad == []
    assert payload["ac_number"] == int(path.stem)


@pytest.mark.parametrize("path", sorted(REPO_ROOT.glob("TN-District-Income/manifests/*.json")), ids=_rel)
def test_district_series_have_one_value_per_period(path: Path) -> None:
    payload = json.loads(path.read_text(encoding="utf-8"))
    periods = len(payload.get("years") or payload.get("months") or [])
    wrong = [
        f"{kind}/{district}"
        for kind, by_district in payload["series"].items()
        for district, values in by_district.items()
        if len(values) != periods
    ]
    assert wrong == []
