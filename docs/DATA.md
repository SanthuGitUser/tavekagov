# Data architecture

TavekaGov uses a **JSON-first** pipeline: Python sync scripts write JSON into this repository; the React dashboard bundles most of that JSON at build time via Vite, and fetches the data that changes nightly from fixed URLs under `data/` while it runs (see [below](#data-fetched-at-run-time)). There is no runtime database.

## End-to-end flow

```
Official sources  →  Python *_sync.py  →  JSON in repo  →  web/src/lib/*Feed.ts  →  static build
```

1. **Sync scripts** fetch or scrape public TN government sites.
2. **JSON files** are committed to git, every night by the sync VM (`tavekagov-sync-bot`, see [GITHUB_ACTIONS.md](GITHUB_ACTIONS.md)) or by hand.
3. **Feed modules** in `web/src/lib/` use `import.meta.glob` (eager) or dynamic `import()` (on demand) to load JSON at build or runtime. Vite plugins in `web/build/` also prepare data at build time (see [below](#data-prepared-at-build-time)).
4. **GitHub Pages** serves the static `web/dist` output.

After JSON changes locally, restart `npm run dev` or run `npm run build` to see updates in the dashboard.

### On-demand loading

Some feeds defer loading until their page is opened, reducing the initial bundle size:

| Feed | Module | Pattern |
|------|--------|---------|
| TVK Manifesto | `tvkManifestoFeed.ts` | Dynamic `import()` of manifest JSON |
| DIPR / Gov PR / DVAC | `tamilNadu*Feed.ts` | `data/*-daily.json` fetched by `ensure*FeedLoaded()` |
| G.O.s / IAS / Magazine (paused) | `tamilNadu*Feed.ts` | Lazy `import.meta.glob` + `ensure*FeedLoaded()` |
| Election results / Form 20 | `tamilNaduElectionResultsFeed.ts`, `tamilNaduElectionForm20Feed.ts` | Final-round file for most pages; one round-wise chunk per seat (`virtual:election-rounds`) and Form 20 per AC, fetched on demand |

Directory manifests (departments, ministers, districts, constituencies) use static JSON imports.

## Storage patterns

### Daily JSON (`Response-JSON/YYYY-MM-DD.json`)

One file per calendar day. Used by scrapers that fetch date-range data.

| Folder | Items key | Merge key |
|--------|-----------|-----------|
| `TN-DIPR-Press-Release/` | `response.data` (DIPR API shape) | DIPR `id` |
| `TN-GOV-Press-Release/` | `releases` | `image_url` |
| `TN-DVAC-Press-Release/` | `releases` | `pdf_url` |
| `TN-IAS_Transfers-Postings/` | `postings` | `pdf_url` |
| `TN-TVA-Magazine/` | `magazines` | `id` |

Common metadata fields (where applicable):

| Field | Meaning |
|-------|---------|
| `date` | ISO date (`YYYY-MM-DD`) for the file |
| `fetchedAt` | First fetch timestamp (ISO 8601, Asia/Kolkata) |
| `lastFetchedAt` | Most recent fetch timestamp |
| `fetchCount` | Number of times this file was updated |
| `source_url` | Human-readable source page URL |
| `count` | Number of items after merge |

Re-runs **merge** new items with existing ones; incoming records win on duplicate keys.

### Manifest JSON (`manifests/*.json`)

Single rolling snapshot, replaced or merged on each sync. Used for directory-style data and the magazine catalog.

| File | Items key |
|------|-----------|
| `TN-GOV_Departments/manifests/tn_departments.json` | `departments` |
| `TN-GOV_Council-Of-Ministers/manifests/tn_ministers.json` | `ministers` |
| `TN-GOV_Districts/manifests/tn_districts.json` | `districts` |
| `TN-TVA-Magazine/manifests/magazine.json` | `magazines` |
| `TN-Constituencies/manifests/tn_constituencies.json` | `constituencies` |
| `TN-TVK-Manifesto/manifests/tvk_manifesto.json` | nested `section` rows (manual PDF extract) |
| `TN-GOV_Council-Of-Ministers/manifests/tn_ministers_wikipedia_portfolios.json` | Wikipedia portfolio enrichment |
| `TN-GOV_Departments/manifests/tn_wiki_departments_ministers.json` | Wikipedia department cross-reference |

Typical manifest shape:

```json
{
  "source_url": "https://www.tn.gov.in/department_list.php",
  "fetchedAt": "2026-08-01T00:40:52.746595+05:30",
  "count": 41,
  "departments": [ { "id": 2, "name": "...", "minister_name": "..." } ]
}
```

## JSON shapes by dataset

### DIPR press releases

Path: `TN-DIPR-Press-Release/Response-JSON/YYYY-MM-DD.json`

Uses the native DIPR API response wrapper (not the shared `daily_json.py` helper):

```json
{
  "date": "2026-07-30",
  "fetchedAt": "...",
  "lastFetchedAt": "...",
  "fetchCount": 1,
  "request": { "method": "GET", "url": "https://dipr.tn.gov.in/dipr_api/v1/...", "params": { "date": "2026-07-30" } },
  "response": {
    "success": 1,
    "data": [
      {
        "id": 22242,
        "press_name": "DIPR-PR No.-464-...",
        "press_file_name": "/uploads/tn_govt_press_release/....pdf",
        "pr_date": "2026-07-30",
        "language": "en"
      }
    ]
  }
}
```

Frontend feed: `web/src/lib/tamilNaduPressReleaseFeed.ts`

### Government press release images

Path: `TN-GOV-Press-Release/Response-JSON/YYYY-MM-DD.json`

```json
{
  "date": "2026-07-30",
  "releases": [
    {
      "image_url": "https://cms.tn.gov.in/cms_migrated/document/press_release/...",
      "release_date": "2026-07-30",
      "title": "...",
      "minister_name": "...",
      "department_name": "...",
      "minister_id": 12,
      "department_id": 24
    }
  ]
}
```

Daily files may also include `ministers[]` and `departments[]` reference snapshots. `district_id` exists but is empty in every release so far, so district pages match photo releases by title. Frontend: `tamilNaduGovPressReleaseFeed.ts`; shown as **Photo releases**.

### DVAC press releases

Path: `TN-DVAC-Press-Release/Response-JSON/YYYY-MM-DD.json`

```json
{
  "date": "2026-12-11",
  "count": 1,
  "releases": [
    {
      "pdf_url": "https://www.dvac.tn.gov.in/pdf/Press_Release/2026/....pdf",
      "release_date": "2026-12-11",
      "title": "V&AC - Press Release-147 - Trapped and arrested, ... for demand and acceptance of bribe Rs.20,000/- ...",
      "file_name": "....pdf"
    }
  ]
}
```

The DVAC tracker reads everything from `title`: the kind of release (trap, judgement, search, report), the bribe, the district and the department (`web/src/lib/dvacParse.ts`, `dvacTracker.ts`). Frontend: `tamilNaduDvacPressReleaseFeed.ts`.

### Government orders (G.O.s)

Path: `TN-Government-Orders/Response-JSON/<department-slug>.json`

One file per department. Re-runs replace the `orders` array when using `--replace-orders`.

```json
{
  "department_name": "Finance Department",
  "dep_id_encoded": "OQ==",
  "department_url": "https://www.tn.gov.in/go.php?dep_id=OQ==&year=MjAyNw==",
  "start_date": "10-05-2026",
  "count": 8,
  "orders": [
    {
      "go_date": "2026-07-28",
      "go_number": "G.O.Ms.No. 152",
      "go_name": "Finance Department – ...",
      "department_name": "Finance Department",
      "dep_id_encoded": "OQ==",
      "pdf_url": "https://cms.tn.gov.in/cms_migrated/document/GO/..."
    }
  ]
}
```

Only G.O.s on or after **10 May 2026** are included. Frontend: `tamilNaduGovernmentOrdersFeed.ts`.

### IAS transfers and postings

Path: `TN-IAS_Transfers-Postings/Response-JSON/YYYY-MM-DD.json`

```json
{
  "date": "2026-06-16",
  "postings": [
    {
      "serial_number": 1,
      "go_date": "2026-06-16",
      "go_number": "G.O. Rt No.2127, dt 16.6.2026.pdf",
      "subject": "IAS TRANSFER AND POSTING",
      "pdf_url": "https://tnsectdemo.tn.gov.in/ias/Files/xfer/..."
    }
  ]
}
```

Frontend: `tamilNaduTransfersPostingsFeed.ts`.

### Tamil Arasu magazine

- Rolling catalog: `TN-TVA-Magazine/manifests/magazine.json`
- Optional daily snapshot: `TN-TVA-Magazine/Response-JSON/YYYY-MM-DD.json`

```json
{
  "id": 42718,
  "name": "Tamil Arasu - Vol. 56, no. 12 (June, 2026)",
  "issue_date": "2026-06-01",
  "url": "https://tamildigitallibrary.in/assets/docs/uploads/...pdf"
}
```

Frontend: `tamilNaduMagazineFeed.ts` (reads manifest and daily JSON).

### TVK election manifesto

Path: `TN-TVK-Manifesto/manifests/tvk_manifesto.json`

Extracted from the TVK manifesto PDF (manual refresh; not part of automated daily sync). Each row has a nested `section` with `category`, `title`, `points`, and optional `subsection`. Divider pages with empty points are filtered out in the feed.

Frontend: `tvkManifestoFeed.ts` (dynamic import on page load).

### Assembly constituencies

Path: `TN-Constituencies/manifests/tn_constituencies.json`, built offline by `build_constituencies.py` from `seats.csv`, `vacancies.csv`, the election results and the ministers list. When an MLA dies or resigns, add a row to `vacancies.csv`, and delete it once the bye-election result is in.

Frontend: `tamilNaduAssemblyConstituenciesFeed.ts`.

2021 comparison: `TN-Election-Results/manifests/tn_assembly_2021_summary.json` (by `ac_number`), read by `seatHistory.ts`.

## Date formats

| Context | Format | Example |
|---------|--------|---------|
| CLI arguments (`--start-date`, `--since-date`) | `DD-MM-YYYY` | `10-05-2026` |
| JSON filenames and `date` fields | `YYYY-MM-DD` | `2026-05-10` |
| Timestamps | ISO 8601 with timezone | `2026-08-01T00:40:52+05:30` |
| Scheduled jobs | Asia/Kolkata (IST) | 11:00 PM daily |

Default project start date for backfills: **10 May 2026** (`10-05-2026`), configured in `Sync-Config/.env`.

## Shared helpers

- `Sync-Config/config.py` — source URLs, start dates
- `Sync-Config/daily_json.py` — `save_daily_json()`, merge-by-key for daily files

## Web feed modules

| UI page | Feed module |
|---------|-------------|
| News → All releases | `tamilNaduPressReleaseFeed.ts` + `tamilNaduGovPressReleaseFeed.ts` |
| News → Press releases | `tamilNaduPressReleaseFeed.ts` |
| News → Photo releases | `tamilNaduGovPressReleaseFeed.ts` |
| News → Vigilance (DVAC), Releases and Tracker | `tamilNaduDvacPressReleaseFeed.ts` (lazy), `dvacTracker.ts` |
| People → Ministers, minister pages | `tamilNaduMinistersFeed.ts`, `ministerPages.ts` |
| People → MLAs, MLA pages | `tamilNaduAssemblyConstituenciesFeed.ts`, `seatPages.ts` |
| Places → Districts, district pages | `tamilNaduDistrictsFeed.ts`, `districtPages.ts`, `data/district-mentions.json` |
| Places → Constituencies, constituency pages | `tamilNaduAssemblyConstituenciesFeed.ts`, `seatPages.ts` |
| Election Results | `tamilNaduElectionResultsFeed.ts`, `tamilNaduElectionForm20Feed.ts` (lazy) |
| TN in Numbers | `virtual:tn-stats`, `virtual:tn-district-income` |
| Site search | `data/search-index.json`, `siteSearchDocuments.ts`, `/search` page |
| Data freshness | `dataFreshness.ts` (bundled `Sync-Config/last-sync.json`, then `data/last-sync.json`) |
| Paused: Government Orders, Transfers, Departments, Magazine, Finance, TVK manifesto, Dashboard | `tamilNaduGovernmentOrdersFeed.ts`, `tamilNaduTransfersPostingsFeed.ts`, `tamilNaduDepartmentsFeed.ts`, `tamilNaduMagazineFeed.ts`, `tamilNaduFinanceNotificationsFeed.ts`, `tvkManifestoFeed.ts` |

## Data prepared at build time

Vite plugins in `web/build/` read the JSON when the site is built, so pages don't have to load whole feeds:

| Plugin | Gives |
|--------|-------|
| `dailyJsonBundlePlugin.ts` | `virtual:home-summary` (latest items for the home page, replaced by `data/home-summary.json` once it loads) |
| `electionRoundsPlugin.ts` | `virtual:election-rounds`: one round-wise chunk per seat |
| `tnStatsPlugin.ts` (with `districtElections.ts`) | `virtual:tn-stats`, `virtual:tn-stats-headline`, `virtual:tn-district-income`, `virtual:tn-district-elections` |
| `pagePreviews.ts`, `previewImages.ts` | After the build: an `index.html` with its own title and preview tags for every district, constituency, MLA and minister page, 307 preview images in `og/`, and `sitemap.xml` |

Details are in [web/README.md](../web/README.md#what-the-build-adds).

## Data fetched at run time

What the nightly sync changes is published at fixed URLs under `data/` (for example `/tavekagov/data/dipr-daily.json`), written by [`web/build/runtimeData.ts`](../web/build/runtimeData.ts) and read through [`web/src/lib/runtimeData.ts`](../web/src/lib/runtimeData.ts):

| File | Contents |
|------|----------|
| `dipr-daily.json`, `gov-daily.json`, `dvac-daily.json` | Every daily file of the feed, keyed by repo path |
| `home-summary.json` | Totals and the latest items per feed |
| `search-index.json` | Search documents for every release |
| `district-mentions.json` | The latest 12 releases or DVAC cases whose title names each district, and the total |
| `last-sync.json`, `data-version.json` | Sync status, copied from `Sync-Config/` |

Because the names never change, a deploy can replace these files without rebuilding the app (see [GITHUB_ACTIONS.md](GITHUB_ACTIONS.md#data-only-deploys)). The browser revalidates them on every load (`cache: "no-cache"`), and the service worker fetches them network-first. The home page and freshness lines show the bundled copy at once and switch to the fetched one when it arrives. A tab left open checks `data-version.json` every 10 minutes and reloads the feeds after a sync.

On the dev server and in tests the same data is served inline from the repository, so neither needs a build. To write the folder by hand: `node --experimental-strip-types web/build/runtimeData.ts <site dir>`.

## Schemas

Every data file has a JSON Schema in [docs/schemas/](schemas/), and CI checks each committed file against it (`Sync-Config/test_data_files.py`). The schemas check the items, not only the envelope: a release needs a title, a date and a working link, a seat number is 1 to 234, a booth's votes are whole numbers. The same test file checks what a schema can't: each `count` equals the number of items, seat numbers run 1 to 234 once each, there is one chief minister, and each Form 20 booth has one vote figure per candidate.

| Schema | Files |
|--------|-------|
| `dipr-daily` | `TN-DIPR-Press-Release/Response-JSON/*.json` |
| `dvac-daily` | `TN-DVAC-Press-Release/Response-JSON/*.json` |
| `gov-photo-daily` | `TN-GOV-Press-Release/Response-JSON/*.json` |
| `ministers`, `ministers-wikipedia` | `TN-GOV_Council-Of-Ministers/manifests/` |
| `districts` | `TN-GOV_Districts/manifests/tn_districts.json` |
| `constituencies` | `TN-Constituencies/manifests/tn_constituencies.json` |
| `election-2021-summary` | `TN-Election-Results/manifests/tn_assembly_2021_summary.json` |
| `election-roundwise` | `TN-Election-Results/manifests/*_roundwise.json`, `*_final_round.json` |
| `form20-index`, `form20-seat` | `TN-Election-Results/manifests/*_form20/` |
| `mospi` | `TN-MoSPI-Stats/manifests/*.json` |
| `rbi-statements` | `TN-RBI-State-Finances/manifests/statements.json` |
| `district-series` | `TN-District-Income/manifests/*.json` |
| `budget` | `TN-Budget/manifests/budget.json` |
| `geojson-map` | `TN-Map/*.geojson` |
| `daily-feed`, `go-order`, `manifest` | Paused feeds (envelope only) |

To add a feed, write its schema and add its file pattern to `FEED_SCHEMAS` in the test. A pattern that matches no file fails the test, as does a schema file that no pattern uses. The sync's own check of the base fields is in `Sync-Config/json_validate.py`.

## Related docs

- [SYNC_SCRIPTS.md](SYNC_SCRIPTS.md) — script reference and CLI flags
- [DATA_RETENTION.md](DATA_RETENTION.md) — retention and archival
- [GITHUB_ACTIONS.md](GITHUB_ACTIONS.md) — CI, sync, and deploy
- [DISCLAIMER.md](DISCLAIMER.md) — data usage and non-affiliation notice
