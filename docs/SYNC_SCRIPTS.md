# Sync scripts reference

Each data module lives under `TN-*/` with its own `requirements.txt` and sync script. All scripts read shared settings from [Sync-Config](../Sync-Config/) (`config.py`, optional `.env`).

## Quick start

```powershell
# One-time shared config
copy "Sync-Config\.env.example" "Sync-Config\.env"

# Example: sync departments
cd TN-GOV_Departments
python -m pip install -r requirements.txt
python tn_dept_sync.py
```

## Script table

| Script | Folder | Output |
|--------|--------|--------|
| `scripts/sync-all.ps1` | `scripts/` | Runs all sync jobs (recommended) |
| `scripts/setup-scheduled-sync.ps1` | `scripts/` | Registers a Windows Task Scheduler task for nightly sync (`-Push` optional) |
| `scripts/sync-election.ps1` | `scripts/` | Election Form 20 / round-wise import (`TN-Election-Results/`) |
| `scripts/configure-fork.ps1` | `scripts/` | Set `VITE_BASE_PATH` for forks |
| `Sync-Config/sync_health.py` | `Sync-Config/` | Refresh `last-sync.json` health metadata (`--fail-on-stale` exits 2 when a feed is stale or empty) |
| `Sync-Config/data_retention.py` | `Sync-Config/` | Move daily files older than N months to `<feed>/archive/YYYY/` (`--dry-run`, `--keep-months`) |
| `Sync-Config/check_reachable.py` | `Sync-Config/` | Check source portals respond (`dipr`, `tn-gov`, `ias`, `magazine`; default all) |
| `form20_ocr.py` | [TN-Election-Results](../TN-Election-Results/) | `manifests/tn_assembly_2026_form20/ac/NNN.json` for scanned (image-only) Form 20 PDFs, AC 151-159. One-off and run by hand: needs Tesseract plus `opencv-python-headless pymupdf pytesseract`. Rows whose votes don't add up are left out, so a seat may miss a few booths. `import_form20_once.py` keeps these files |
| `build_final_round_results.py` | [TN-Election-Results](../TN-Election-Results/) | `manifests/*_final_round.json` (dashboard copy of round-wise results; re-run after any round-wise import, `--check` in CI) |
| `tn_dvac_press_release_sync.py` | [TN-DVAC-Press-Release](../TN-DVAC-Press-Release/) | `Response-JSON/YYYY-MM-DD.json` |
| `tn_finance_notifications_sync.py` | [TN-Finance-Notifications](../TN-Finance-Notifications/) | `manifests/notifications.json` |
| `fetch_constituency_boundaries.py` | [TN-Map](../TN-Map/) | `tamil-nadu-constituencies.geojson` |
| `tn_press_release_sync.py` | [TN-DIPR-Press-Release](../TN-DIPR-Press-Release/) | `Response-JSON/YYYY-MM-DD.json` |
| `tn_gov_press_release_sync.py` | [TN-GOV-Press-Release](../TN-GOV-Press-Release/) | `Response-JSON/YYYY-MM-DD.json` |
| `tn_government_orders_sync.py` | [TN-Government-Orders](../TN-Government-Orders/) | `Response-JSON/<department>.json` |
| `tn_transfers_postings_sync.py` | [TN-IAS_Transfers-Postings](../TN-IAS_Transfers-Postings/) | `Response-JSON/YYYY-MM-DD.json` |
| `tn_magazine_sync.py` | [TN-TVA-Magazine](../TN-TVA-Magazine/) | `manifests/magazine.json`, `Response-JSON/` |
| `tn_dept_sync.py` | [TN-GOV_Departments](../TN-GOV_Departments/) | `manifests/tn_departments.json` |
| `tn_ministers_sync.py` | [TN-GOV_Council-Of-Ministers](../TN-GOV_Council-Of-Ministers/) | `manifests/tn_ministers.json` |
| `tn_districts_sync.py` | [TN-GOV_Districts](../TN-GOV_Districts/) | `manifests/tn_districts.json` |
| `build_budget.py` | [TN-Budget](../TN-Budget/) | `manifests/budget.json` (state budget by department and scheme, from figures entered by hand each year; `read_demand_books.py` adds last year's and the interim budget's) |
| `import_2021_results_once.py` | [TN-Election-Results](../TN-Election-Results/) | `manifests/tn_assembly_2021_summary.json` (one-off: 2021 winners, runners-up, turnout from Wikipedia) |
| `tn_constituencies_sync.py` | [TN-Constituencies](../TN-Constituencies/) | `manifests/tn_constituencies.json` |
| `tn_govt_schemes_sync.py` | [TN-Govt-Schemes](../TN-Govt-Schemes/) | `manifests/tn_govt_schemes.json` |
| `fetch_tamil_nadu_news.py` | [TN-News/Code](../TN-News/Code/) | `TN-News/Response-JSON/YYYY-MM-DD.json` |

## Run everything (recommended)

`scripts/sync-all.ps1` runs all sync jobs in a single command. Each script resumes
from the last successful run using `Sync-Config/last-sync.json` (and existing
`Response-JSON/YYYY-MM-DD.json` files as a fallback). The end date defaults to
**today (IST)** for date-range sources.

```powershell
.\scripts\sync-all.ps1 -DryRun
.\scripts\sync-all.ps1
```

Inspect planned ranges without fetching:

```powershell
python Sync-Config/sync_state.py --plan
```

Optional flags:

```powershell
.\scripts\sync-all.ps1 -SkipInstall
.\scripts\sync-all.ps1 -SkipTransfersPdfParse
.\scripts\sync-all.ps1 -Stage
.\scripts\sync-all.ps1 -Commit -CommitMessage "chore: sync data"
.\scripts\sync-all.ps1 -Push
.\scripts\sync-all.ps1 -FailOnError   # exit 1 at the end if any scraper failed
.\scripts\sync-all.ps1 -NoPull        # don't `git pull --ff-only` first
.\scripts\sync-all.ps1 -SkipRetention # don't archive old daily files
```

Sync runs **nightly at 23:00 IST on an Oracle Cloud VM** (cron, with `-SkipInstall -Stage -Commit -Push`; see [GITHUB_ACTIONS.md](GITHUB_ACTIONS.md#data-sync-nightly-on-an-oracle-cloud-vm)). You can also run it manually. Each run:

1. Pulls the latest commit (`git pull --ff-only`, skipped with a warning if you have local changes)
2. Runs every scraper from its last checkpoint up to today (IST). A failing scraper doesn't stop the rest; failures are listed at the end
3. Archives daily files older than the retention window (`Sync-Config/data_retention.py`, see [DATA_RETENTION.md](DATA_RETENTION.md))
4. Refreshes `Sync-Config/last-sync.json` health and lists stale or empty feeds
5. Leaves the changes for you to review, commit and push (or use `-Stage` / `-Commit` / `-Push`)

### Paused sections

Sections hidden on the site (`web/src/lib/pausedSections.ts`) aren't refreshed by default: Finance notifications, Government Orders, IAS transfers, Magazines, Schemes, Departments and News. Run `.\scripts\sync-all.ps1 -IncludePaused` to sync them too, for example before bringing a section back.

With `-IncludePaused`, the news step is skipped with a warning when `NEWSDATA_API_KEY` is not set in `Sync-Config/.env`.
Check connectivity first with `python Sync-Config/check_reachable.py`.

## CLI flags

### Date-range scrapers

Used by DIPR press releases, gov PR images, and transfers.

```powershell
python tn_transfers_postings_sync.py --start-date 10-05-2026 --end-date 31-07-2026
```

| Flag | Format | Default |
|------|--------|---------|
| `--start-date` | `DD-MM-YYYY` | Last updated date (`Sync-Config/last-sync.json` or latest JSON), else `TN_*_START_DATE` in `.env` |
| `--end-date` | `DD-MM-YYYY` | Today (Asia/Kolkata) |
| `--output-dir` | path | `Response-JSON/` in module folder |

### DIPR press releases (`tn_press_release_sync.py`)

- API: `https://dipr.tn.gov.in/dipr_api/v1/general/pressReleases/press_release?date=YYYY-MM-DD`
- Merges by DIPR `id` on re-run
- See [TN-DIPR-Press-Release/README.md](../TN-DIPR-Press-Release/README.md)

### Gov press release images (`tn_gov_press_release_sync.py`)

- Scrapes `tn.gov.in` press release archive pages by month
- Enriches titles with minister/department IDs from manifests
- Optional backfill: `--start-date` / `--end-date`

### Government orders (`tn_government_orders_sync.py`)

- Scrapes `godept_list.php` and fetches each department's G.O. page
- One JSON file per department under `Response-JSON/`
- Only includes G.O.s from **10 May 2026** onward (configurable via `--start-date`)
- Refresh existing files: `python tn_government_orders_sync.py --from-existing --replace-orders`

```powershell
python tn_government_orders_sync.py
python tn_government_orders_sync.py --from-existing --replace-orders
python tn_government_orders_sync.py --start-date 10-05-2026 --end-date 31-07-2026
```

| Flag | Purpose |
|------|---------|
| `--from-existing` | Refresh JSON files already in `Response-JSON/` |
| `--replace-orders` | Replace the `orders` array instead of merging |
| `--start-date` / `--end-date` | Filter G.O.s by date (`DD-MM-YYYY`) |
| `--output-dir` | Output folder (default: `Response-JSON/`) |

### Transfers & postings (`tn_transfers_postings_sync.py`)

- Scrapes IAS transfer G.O.s from `tnsectdemo.tn.gov.in`
- Downloads each G.O. PDF during sync and extracts **name**, **old post**, and **new post** via Tesseract OCR (PDFs are scanned images)
- Output key: `postings[]` with nested `officers[]` and `parse_status`
- Requires [Tesseract OCR](https://github.com/tesseract-ocr/tesseract) on the machine running the sync

| Flag | Purpose |
|------|---------|
| `--skip-pdf-parse` | Listing only; skip PDF download and officer parsing |
| `--start-date` / `--end-date` | Filter G.O.s by date (`DD-MM-YYYY`) |

### Magazine (`tn_magazine_sync.py`)

```powershell
python tn_magazine_sync.py
python tn_magazine_sync.py --since-date 10-05-2026
python tn_magazine_sync.py --month 6 --year 2026
```

| Flag | Purpose |
|------|---------|
| `--since-date` | Include issues from this month onward (`DD-MM-YYYY`) |
| `--month` / `--year` | Fetch a single issue month (both required) |
| `--max-pages` | Max library list pages to scan (default 25) |

Writes rolling `manifests/magazine.json` and merges into daily JSON.

### Manifest syncs (departments, ministers, districts)

No date arguments — full refresh each run:

```powershell
python tn_dept_sync.py
python tn_wiki_departments_ministers_sync.py
python tn_ministers_sync.py
python tn_ministers_wikipedia_portfolios_sync.py
python tn_ministers_merge_wiki_portfolios.py
python tn_districts_sync.py
python tn_constituencies_sync.py
python tn_govt_schemes_sync.py
```

The Wikipedia scripts enrich minister portfolios and department cross-references. `sync-all.ps1` runs them after the base tn.gov.in syncs.

### TVK manifesto (manual)

There is no automated sync for the TVK manifesto. Update `TN-TVK-Manifesto/manifests/tvk_manifesto.json` manually (PDF extraction script in `TN-TVK-Manifesto/`). `sync-all.ps1 -Stage` includes this manifest when committing data updates.

### News (`fetch_tamil_nadu_news.py`)

Requires `NEWSDATA_API_KEY` in `Sync-Config/.env`:

```powershell
cd TN-News\Code
python fetch_tamil_nadu_news.py
python fetch_tamil_nadu_news.py --max-pages 2
```

## Utility scripts

| Script | Purpose |
|--------|---------|
| `TN-DIPR-Press-Release/dipr_press_release_download.py` | Download PDFs locally (Windows helper) |
| `TN-GOV-Press-Release/tn_gov_press_release_parse_titles.py` | Title parsing audit CLI |
| `TN-*/migrate_manifests_to_daily_json.py` | One-off manifest → daily JSON migration (where present) |
| `scripts/export_csv.py` | Export committed JSON data to CSV in `exports/` (`--feed dipr` for one feed) |
| `scripts/generate_rss.py` | Rebuild the RSS feeds in `web/public/rss/` (run by every sync) |
| `scripts/trigger-deploy.ps1` | Start the deploy workflow by hand (needs the GitHub CLI) |

## Environment variables

See [Sync-Config/.env.example](../Sync-Config/.env.example). Key variables:

| Variable | Used by |
|----------|---------|
| `TN_GOV_BASE_URL` | tn.gov.in scrapers |
| `TN_PRESS_RELEASE_START_DATE` | DIPR sync first-run default |
| `TN_GO_START_DATE` | G.O.s, gov PR images, magazine first-run default |
| `NEWSDATA_API_KEY` | News fetch only |

Checkpoint file: `Sync-Config/last-sync.json` (see `last-sync.json.example`).

## Related docs

- [DATA.md](DATA.md) — JSON file formats
- [GITHUB_ACTIONS.md](GITHUB_ACTIONS.md) — deploy workflow
- [CONTRIBUTING.md](../CONTRIBUTING.md) — how to submit changes

