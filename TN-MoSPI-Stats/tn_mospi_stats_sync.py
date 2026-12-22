"""
Fetch Tamil Nadu statistics from the MoSPI eSankhyiki API (api.mospi.gov.in).

Saves one manifest per dataset in manifests/:
  nas.json   State GDP: GSDP, NSDP, per-capita income, growth rates, GSVA by industry
  cpi.json   Consumer Price Index and inflation, monthly (base 2024 and the 2012 history)
  asi.json   Annual Survey of Industries: factories, jobs, wages, output (all industries)
  plfs.json  Periodic Labour Force Survey: participation, jobs, unemployment, earnings
  udise.json Schools (UDISE+): schools, students, teachers, enrolment and dropout rates
  aishe.json Higher education (AISHE): universities, colleges, students, enrolment ratio
  hces.json  Household spending (HCES): spending per person, spending shares, inequality
  nfhs.json  National Family Health Survey: health, nutrition, mortality (NFHS-4 and 5)
  mnre.json  Renewable energy: installed capacity by source, monthly

The data changes at most monthly, so the sync runs once a month: it is skipped
when the last successful run was less than --min-days ago (default 28).

Usage:
  python tn_mospi_stats_sync.py            # skips if synced in the last 28 days
  python tn_mospi_stats_sync.py --force    # always fetch
  python tn_mospi_stats_sync.py --only nas cpi
"""

from __future__ import annotations

import argparse
import sys
from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Any

_REPO_ROOT = Path(__file__).resolve().parent.parent
_SYNC_CONFIG = _REPO_ROOT / "Sync-Config"
if str(_SYNC_CONFIG) not in sys.path:
    sys.path.insert(0, str(_SYNC_CONFIG))

from config import get_mospi_api_base_url  # noqa: E402
from http_client import DEFAULT_CONNECT_READ_TIMEOUT, build_retry_session  # noqa: E402
from sync_state import JOB_MOSPI_STATS, get_job_state, kolkata_now, record_sync  # noqa: E402
from write_utils import write_json_if_changed  # noqa: E402

MANIFESTS_DIR = Path(__file__).resolve().parent / "manifests"
SOURCE_SITE = "https://esankhyiki.mospi.gov.in/"
PAGE_SIZE = 100
MAX_PAGES = 200
DEFAULT_MIN_DAYS = 28

# State codes differ between MoSPI datasets.
TN_NAS_STATE_CODE = 24
TN_CPI_2024_STATE_CODE = 31
TN_CPI_2012_STATE_CODE = 33
TN_ASI_STATE_CODE = 33
TN_PLFS_STATE_CODE = 25
TN_UDISE_STATE_CODE = 25
TN_AISHE_STATE_CODE = 24
TN_HCES_STATE_CODE = 24
TN_NFHS_STATE_CODE = 24
TN_MNRE_STATE_CODE = 24

# NAS state-level indicators (base year 2011-12; the 2022-23 base has no state data yet).
NAS_STATE_INDICATORS = (23, 24, 25, 26, 27, 28, 29, 30, 31, 33, 34)
# CPI base 2024 divisions: 0 is the general index, 1-12 the COICOP divisions.
CPI_2024_DIVISIONS = tuple(range(0, 13))
# PLFS annual indicators (4, the distribution of workers, is a large breakdown table and is left out).
PLFS_ANNUAL_INDICATORS = (1, 2, 3, 6, 7, 8)
ASI_ALL_INDUSTRIES_NIC = "99999"
# UDISE+: schools, enrolments, teachers, pupil-teacher ratio, GER, GER gender parity, dropout, transition.
UDISE_INDICATORS = (1, 2, 3, 7, 31, 35, 41, 42)
# AISHE: universities, colleges, enrolment, GER, pupil-teacher ratio, teachers.
AISHE_INDICATORS = (1, 2, 3, 6, 8, 9)
# HCES: average MPCE, MPCE by broad category, share by broad category, Gini coefficient.
HCES_INDICATORS = (1, 3, 4, 9)
# NFHS: every indicator group (each is a small table of sub-indicators per survey round).
NFHS_INDICATORS = tuple(range(1, 22))
# MNRE: solar, wind, hydro, bio, total.
MNRE_ENERGY_TYPES = (1, 2, 3, 4, 5)


class MospiError(RuntimeError):
    pass


Getter = Callable[[str, dict[str, Any]], dict[str, Any]]


def make_getter(base_url: str) -> Getter:
    session = build_retry_session(headers={"User-Agent": "tavekagov-sync (open data)"})

    def get(path: str, params: dict[str, Any]) -> dict[str, Any]:
        resp = session.get(f"{base_url}/{path}", params=params, timeout=DEFAULT_CONNECT_READ_TIMEOUT)
        if resp.status_code >= 400:
            raise MospiError(f"{path} {params} -> HTTP {resp.status_code}: {resp.text[:200]}")
        try:
            payload = resp.json()
        except ValueError as exc:
            raise MospiError(f"{path} returned non-JSON: {resp.text[:200]}") from exc
        if not isinstance(payload, dict):
            raise MospiError(f"{path} returned unexpected JSON")
        return payload

    return get


def fetch_all(get: Getter, path: str, params: dict[str, Any]) -> list[dict[str, Any]]:
    """Fetch every page of one query. An empty result ("No Data Found") is not an error."""
    rows: list[dict[str, Any]] = []
    for page in range(1, MAX_PAGES + 1):
        payload = get(path, {**params, "page": page, "limit": PAGE_SIZE})
        if "error" in payload:
            raise MospiError(f"{path} {params}: {payload['error']}")
        data = payload.get("data")
        if not isinstance(data, list) or not data:
            break
        rows.extend(r for r in data if isinstance(r, dict))
        meta = payload.get("meta_data") or {}
        total_pages = meta.get("totalPages")
        if isinstance(total_pages, int):
            if page >= total_pages:
                break
        elif len(data) < PAGE_SIZE:
            break
    else:
        raise MospiError(f"{path} {params}: more than {MAX_PAGES} pages")
    return rows


@dataclass
class Dataset:
    key: str
    title: str
    description: str
    path: str
    queries: list[dict[str, Any]]
    keep: Callable[[dict[str, Any]], bool] = field(default=lambda row: True)


def _is_tamil_nadu(row: dict[str, Any]) -> bool:
    state = row.get("state") or row.get("state/UT") or ""
    return str(state).strip().lower().replace(" ", "") == "tamilnadu"


DATASETS: dict[str, Dataset] = {
    "nas": Dataset(
        key="nas",
        title="State Domestic Product (National Accounts Statistics)",
        description=(
            "GSDP, NSDP, per-capita income, growth rates and gross state value added by industry. "
            "Base year 2011-12, current series, annual. Values in Rs crore or Rs lakh, see unit."
        ),
        path="nas/getNASData",
        queries=[
            {
                "base_year": "2011-12",
                "series": "Current",
                "frequency_code": 1,
                "indicator_code": code,
                "state_code": TN_NAS_STATE_CODE,
            }
            for code in NAS_STATE_INDICATORS
        ],
    ),
    "cpi": Dataset(
        key="cpi",
        title="Consumer Price Index",
        description=(
            "Monthly CPI and inflation for Tamil Nadu (rural, urban, combined). "
            "Base 2024 by division from 2025, plus the base 2012 general index from 2013 for history."
        ),
        path="cpi/getCPIData",
        queries=[
            {"base_year": "2024", "series": "Current", "state_code": TN_CPI_2024_STATE_CODE, "division_code": d}
            for d in CPI_2024_DIVISIONS
        ],
        # A division query also returns every group, class and item under it; keep the division totals.
        keep=lambda row: row.get("group") is None,
    ),
    "asi": Dataset(
        key="asi",
        title="Annual Survey of Industries",
        description=(
            "Factories, workers, wages, fixed capital, output and value added for all industries "
            "in Tamil Nadu (NIC 2008, rural + urban), yearly."
        ),
        path="asi/getASIData",
        queries=[
            {
                "classification_year": "2008",
                "sector_code": "Combined",
                "state_code": TN_ASI_STATE_CODE,
                "nic_code": ASI_ALL_INDUSTRIES_NIC,
            }
        ],
    ),
    "plfs": Dataset(
        key="plfs",
        title="Periodic Labour Force Survey",
        description=(
            "Labour force participation, worker population ratio, unemployment rate and average "
            "earnings for Tamil Nadu, annual (agricultural years from 2017-18 and calendar years from 2022), "
            "by gender, sector and age group."
        ),
        path="plfs/getData",
        queries=[
            {"indicator_code": code, "frequency_code": 1, "state_code": TN_PLFS_STATE_CODE, "year_type_code": yt}
            for code in PLFS_ANNUAL_INDICATORS
            # 1 = agricultural year (2017-18 onwards), 2 = calendar year (2022 onwards)
            for yt in (1, 2)
        ],
    ),
    "udise": Dataset(
        key="udise",
        title="Schools (UDISE+)",
        description=(
            "Schools, enrolments, teachers, pupil-teacher ratio, gross enrolment ratio, dropout and "
            "transition rates for Tamil Nadu, by school year from 2018-19."
        ),
        path="udise/getUdiseRecords",
        queries=[{"indicator_code": code, "state_code": TN_UDISE_STATE_CODE} for code in UDISE_INDICATORS],
    ),
    "aishe": Dataset(
        key="aishe",
        title="Higher Education (AISHE)",
        description=(
            "Universities, colleges, student enrolment, gross enrolment ratio, pupil-teacher ratio and "
            "teachers in higher education in Tamil Nadu, by academic year."
        ),
        path="aishe/getAisheRecords",
        queries=[
            {"indicator_code": code, "state_code": TN_AISHE_STATE_CODE, "Format": "JSON"} for code in AISHE_INDICATORS
        ],
    ),
    "hces": Dataset(
        key="hces",
        title="Household Consumption Expenditure Survey",
        description=(
            "Average monthly spending per person (MPCE), spending by broad category and the Gini "
            "coefficient for Tamil Nadu, rural and urban, 2022-23 and 2023-24."
        ),
        path="hces/getHcesRecords",
        queries=[
            {"indicator_code": code, "state_code": TN_HCES_STATE_CODE, "Format": "JSON"} for code in HCES_INDICATORS
        ],
    ),
    "nfhs": Dataset(
        key="nfhs",
        title="National Family Health Survey",
        description=(
            "Population, health, nutrition, mortality, family planning and women's empowerment indicators "
            "for Tamil Nadu from NFHS-4 (2015-16) and NFHS-5 (2019-21), rural, urban and total."
        ),
        path="nfhs/getNfhsRecords",
        queries=[
            {"indicator_code": code, "state_code": TN_NFHS_STATE_CODE, "Format": "JSON"} for code in NFHS_INDICATORS
        ],
    ),
    "mnre": Dataset(
        key="mnre",
        title="Renewable Energy Installed Capacity",
        description=(
            "Cumulative installed renewable power capacity in Tamil Nadu (MW) by source and category, "
            "monthly from 2020."
        ),
        path="mnre/getDataByEnergy",
        queries=[
            {"type_of_renewable_energy_code": code, "state_code": TN_MNRE_STATE_CODE} for code in MNRE_ENERGY_TYPES
        ],
    ),
}

# The 2012-base CPI history uses another endpoint; it is merged into cpi.json.
CPI_2012_PATH = "cpi/getCPIIndex"
CPI_2012_QUERY = {"base_year": "2012", "series": "Current", "state_code": TN_CPI_2012_STATE_CODE, "group_code": 0}


def collect(get: Getter, dataset: Dataset) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for query in dataset.queries:
        rows.extend(r for r in fetch_all(get, dataset.path, query) if dataset.keep(r))
    if dataset.key == "cpi":
        history = fetch_all(get, CPI_2012_PATH, CPI_2012_QUERY)
        rows.extend({"base_year": r.pop("baseyear", "2012"), **r} for r in history)
    # Every query is already filtered to Tamil Nadu; this guards against the API ignoring a filter.
    rows = [r for r in rows if _is_tamil_nadu(r)]
    if not rows:
        raise MospiError(f"{dataset.key}: no Tamil Nadu rows returned")
    return dedupe(rows)


def dedupe(rows: Iterable[dict[str, Any]]) -> list[dict[str, Any]]:
    seen: set[tuple[tuple[str, str], ...]] = set()
    out: list[dict[str, Any]] = []
    for row in rows:
        sig = tuple(sorted((k, str(v)) for k, v in row.items()))
        if sig in seen:
            continue
        seen.add(sig)
        out.append(row)
    return out


def build_manifest(dataset: Dataset, rows: list[dict[str, Any]], fetched_at: str) -> dict[str, Any]:
    return {
        "dataset": dataset.key,
        "title": dataset.title,
        "description": dataset.description,
        "state": "Tamil Nadu",
        "source": "Ministry of Statistics and Programme Implementation (MoSPI), eSankhyiki API",
        "source_url": SOURCE_SITE,
        "fetched_at": fetched_at,
        "row_count": len(rows),
        "rows": rows,
    }


def due_for_sync(min_days: int, now: datetime) -> bool:
    raw = get_job_state(JOB_MOSPI_STATS).get("last_sync_at")
    if not isinstance(raw, str):
        return True
    try:
        last = datetime.fromisoformat(raw)
    except ValueError:
        return True
    return (now - last).days >= min_days


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--force", action="store_true", help="fetch even if synced recently")
    parser.add_argument("--min-days", type=int, default=DEFAULT_MIN_DAYS, help="days between syncs")
    parser.add_argument("--only", nargs="+", choices=sorted(DATASETS), help="fetch only these datasets")
    parser.add_argument("--output-dir", type=Path, default=MANIFESTS_DIR)
    args = parser.parse_args(argv)

    now = kolkata_now()
    if not args.force and not due_for_sync(args.min_days, now):
        print(f"MoSPI stats: synced less than {args.min_days} days ago, skipping (use --force to fetch).")
        return 0

    get = make_getter(get_mospi_api_base_url())
    fetched_at = now.isoformat(timespec="seconds")
    counts: dict[str, int] = {}
    failed: list[str] = []
    for key in args.only or list(DATASETS):
        dataset = DATASETS[key]
        try:
            rows = collect(get, dataset)
        except Exception as exc:  # keep going so one broken dataset doesn't block the others
            print(f"ERROR: MoSPI {key}: {exc}", file=sys.stderr)
            failed.append(key)
            continue
        path = args.output_dir / f"{key}.json"
        changed = write_json_if_changed(
            path, build_manifest(dataset, rows, fetched_at), volatile_top_level_keys={"fetched_at"}
        )
        counts[key] = len(rows)
        print(f"MoSPI {key}: {len(rows)} rows ({'updated' if changed else 'unchanged'}) -> {path.name}")

    if failed:
        return 1
    if not args.only:
        record_sync(JOB_MOSPI_STATS, extra={"datasets": counts})
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
