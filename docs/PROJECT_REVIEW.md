# Project review and improvement log

A record of the project-wide review (SWOT and gap analysis), what was changed because of it, and what is still open. Update the **Status** and **Open items** sections as work lands.

- Review date: 10 November 2026
- Scope: data sync scripts (`Sync-Config/`, `TN-*/`), web dashboard (`web/`), GitHub workflows, docs

---

## 1. Original review (10 Nov 2026)

### Headline finding

The nightly data sync had been failing silently since at least 5 November. The scheduled workflow committed every night, but the commits only touched health metadata (`last-sync.json`, `data-version.json`), never new data.

Cause: the workflow ran `sync-all.ps1 -SkipInstall` on a fresh GitHub runner. With no `.venv`, the script stopped immediately, `continue-on-error: true` hid the failure, and `sync_health.py` then marked feeds stale and committed that.

### Strengths

- **Wide coverage.** About 16 sources in one place: DIPR, DVAC, government orders, IAS transfers, finance, ministers, districts, constituencies, Form 20 election results, schemes, news, magazine, maps.
- **Simple, cheap design.** Scrapers write JSON into git and a static React site is deployed to GitHub Pages. No database or server, near-zero running cost, full data history in git.
- **Solid shared helpers.** Retry HTTP session, write-only-if-changed (no pointless diffs), resume checkpoints in `last-sync.json`, health report.
- **Modern frontend.** React 19, Vite 8, Tailwind 4, lazy-loaded pages, MiniSearch, d3 maps, offline (PWA) support.
- **Good documentation.** README, DATA, SYNC_SCRIPTS, GITHUB_ACTIONS, disclaimer, contributing guide, code of conduct, security policy, issue templates.

### Weaknesses

- **Silent failures.** The sync bug above, plus `try/catch` blocks in `sync-all.ps1` that swallowed scraper errors.
- **Huge bundle.** `dist` was 28 MB across 770 files. The round-wise election JSON became one 10.4 MB JS chunk; the Constituencies page was 920 KB and the main bundle 670 KB.
- **Offline-cache bug.** The service worker tried to precache every JS file (up to 12 MB each, ~27 MB on a first visit), and its navigation fallback pointed at `/index.html` instead of the `/tavekagov/` base, which likely broke offline navigation or the install.
- **Very few tests.** One 13-line Python test for ~10,000 lines of scrapers; 2 web test files (5 tests) for ~7,400 lines of pages and feed code; no parser fixture tests.
- **Repeated code.** 15+ near-identical feed modules and search/view context providers; four copy-pasted `check_*_reachable.py` scripts.
- **Heavy, unpinned dependencies.** IAS transfer PDF parsing needs PaddleOCR (always skipped in CI); 15 separate `requirements.txt` files with no versions pinned.
- **Folder names with spaces** (`TN-GOV_Council Of Ministers`, `TN-DIPR-Press Release`, `Response JSON`) made scripts fragile.

### Opportunities

- **Publish the data as an open API or dataset:** stable JSON endpoints, CSV exports, RSS per source, or a Kaggle/HuggingFace dataset.
- **Cross-linking:** G.O.s ↔ departments ↔ ministers, press releases ↔ districts, MLAs ↔ constituency results.
- **Alerts:** "new G.O. from department X" by RSS, email or Telegram.
- **Full Tamil support:** the language toggle covered only ~15 labels.
- **Search engines and sharing:** no meta descriptions, Open Graph tags or sitemap.

### Threats

- **Source sites change** without notice and parsers break silently.
- **Legal / terms-of-use risk:** browser impersonation (`curl_cffi`) in the election importers; government PDFs re-hosted in the repo (the 11 MB Citizen Budget among them).
- **Neutrality:** a dedicated page for one party's manifesto (TVK) can make a "government open data" site look partisan.
- **Repo growth:** daily files plus election and PDF data grow without limit; GitHub Pages caps sites at 1 GB.
- **Single maintainer:** 49 of 60 commits from one person.

### Gaps identified

1. No alert when a feed fails or goes stale.
2. No schema validation beyond two fields (`fetchedAt`, `count`).
3. CI didn't lint, type-check or test the scrapers.
4. Data built into the app, so every data change needs a full rebuild.
5. No accessibility or performance checks (Lighthouse/axe) in CI.
6. Data retention policy documented but not automated.

---

## 2. Decisions taken

| Topic | Decision | Why |
|-------|----------|-----|
| Data sync | **Manual and local** at first; since 15 Dec 2026 **nightly on a free Oracle Cloud VM in India** (see section 4). The scheduled GitHub workflow stays removed. | TN government portals block GitHub-hosted runners; a self-hosted runner in India or a paid proxy costs money. |
| Re-hosted PDFs | **Link to source sites only.** Finance PDFs removed from the repo; the sync no longer downloads them. | Avoids redistributing government documents; shrinks the repo by ~15 MB. |
| Manifestos | **Keep only the TVK manifesto.** | Maintainer's choice of scope. |
| Tamil translation | **English only.** The language toggle and Tamil labels were removed. | Partial translation (15 labels) gave an inconsistent experience. |

---

## 3. Changes made

### Round 1 — sync reliability, website fixes, CI

**Sync**
- `sync-all.ps1` runs every scraper even if one fails, then lists the failures (`-FailOnError` exits 1). Python output is no longer swallowed.
- `sync_health.py`: `--fail-on-stale`; DVAC and IAS (irregular publishers) are judged by the scraper's last successful run, with a 14-day window; `data-version.json` only changes when feed health changes.
- Fixed a job key saved as the literal text `"JOB_WIKI_DEPARTMENTS_MINISTERS"` (now `wiki_departments_ministers`).
- The four `check_*_reachable.py` scripts were merged into `Sync-Config/check_reachable.py` (handles the IAS site's broken TLS chain like its scraper does).
- `requirements-sync.txt`: pinned dependency set used by CI.

**Website**
- Offline cache: fallback fixed to `index.html` (relative to `/tavekagov/`); only the app shell is precached (~4.4 MB instead of up to ~27 MB); data is cached when first used.
- Election data: the 11.5 MB round-wise file is fetched on demand by the Election Results page only. The dashboard uses a 518 KB final-round copy built by `TN-Election-Results/build_final_round_results.py`; a test checks both give identical results.
- Deep links: refreshing or sharing e.g. `/tavekagov/news` now opens that page (the saved path from `404.html` is restored).
- Government Orders page crash fixed: a hook ran after an early return, so going from some search results to none crashed the page. This was also failing lint.
- Open Graph / Twitter meta tags for link previews.

**CI**
- `ci-sync.yml`: compiles every Python script, parse-checks PowerShell, runs Python tests plus checks on all committed JSON, and verifies the election final-round copy is current.
- `ci-web.yml` also runs when data folders change, since the build bundles them.
- Tests: Python 1 → 1,055; web 5 → 17.

### Round 2 — manual sync, PDFs, refactor, renames, retention

- **Nightly workflow removed** (`.github/workflows/sync-data.yml`). `sync-all.ps1` now runs `git pull --ff-only` first (skipped with a warning when you have local changes; `-NoPull` to skip) and no longer stages its own code files when used with `-Stage`/`-Commit`.
- **PDFs:** `TN-Finance-Notifications/PDFs/` removed and git-ignored; the finance sync only records titles and source links; the UI's "Saved" marker removed.
- **Folder renames** (spaces → hyphens, history kept with `git mv`):

  | Before | After |
  |--------|-------|
  | `TN-DIPR-Press Release` | `TN-DIPR-Press-Release` |
  | `TN-GOV-Press Release` | `TN-GOV-Press-Release` |
  | `TN-DVAC-Press Release` | `TN-DVAC-Press-Release` |
  | `TN-Government Orders` | `TN-Government-Orders` |
  | `TN-GOV_Council Of Ministers` | `TN-GOV_Council-Of-Ministers` |
  | `*/Response JSON` | `*/Response-JSON` |

  All scripts, web imports and docs updated.
- **Data retention automated:** `Sync-Config/data_retention.py` moves daily files older than N months (default 12, `DATA_RETENTION_MONTHS` in `.env`) to `<feed>/archive/YYYY/`. Runs on every `sync-all.ps1` (`-SkipRetention` to skip). With data starting May 2026, nothing is archived until mid-2027.
- **Shared code:**
  - `web/src/lib/lazyDailyJsonFeed.ts` → `createLazyFeed()`: the load-once cache used by the six daily feeds (DIPR, tn.gov.in press releases, DVAC, IAS transfers, G.O.s, magazine). Bonus fix: a failed load is no longer cached forever, so pages can retry.
  - `web/src/context/createStateContext.tsx`: one factory replacing eight hand-written providers (DVAC, G.O. search and view, transfers, DIPR and tn.gov.in press-release views, MLA, constituencies). Consumer code unchanged.

### Round 3 — English-only interface

- Removed the English/தமிழ் toggle from the top navigation, the `LocaleContext` provider and the Tamil labels. `web/src/i18n/messages.ts` is now a plain English label list (`t(key)`), used by the navigation and search page.

### Round 4 — navigation quick wins

- **Bug fix:** six page search contexts (Press Releases, tn.gov.in images, Magazine, Districts, Ministers, Departments) were aliases of one shared context, so those pages showed the **TVK manifesto** search bar and counts instead of their own controls (live since 5 Nov 2026). Each now has its own context.
- **Persistent top bar:** the top bar is rendered once (`RootLayout`) instead of being rebuilt on every page change; the content area is the scroll container.
- **Fixed heights:** top bar (48 px) and section strip (36 px) never change height; page headers have a minimum height, so content doesn't jump between sections.
- **Three distinct styles:** main menu = text tabs with an underline; section links = small plain text, active in primary colour; view switches = boxed segmented control (`web/src/lib/navStyles.ts`).
- **Shorter menu:** 8 → 6 items; Search and About moved to icons on the right.
- **Merged tabs:** "Press Releases" covers DIPR releases and tn.gov.in images; "Constituencies & MLAs" covers both pages. A segmented switch next to the page title moves between them (`VariantSwitch`).
- **No loading flash:** one Suspense boundary at the root keeps the current page visible while the next page's code loads; pages with cached data skip the spinner; hovering a menu link preloads that page's code and data (`web/src/lib/routePrefetch.ts`).

---

## 4. Open items

### Sync automation alternatives (for discussion)

Manual sync works but depends on someone remembering to run it. Free or cheap options, all running from an Indian IP:

1. **Windows Task Scheduler on your PC** (free, simplest): run `scripts\setup-scheduled-sync.ps1` (as Administrator) to register a nightly task that runs `scripts\sync-all.ps1 -SkipInstall -FailOnError -Stage -Commit` and optionally `-Push`. Only runs while the PC is on. Logs to `logs/sync-scheduled.log`
2. **Self-hosted GitHub runner on your PC** (free; self-hosted runners use no paid minutes): restores a workflow and run history, but the PC must be on and it's more setup than option 1.
3. **Always-free cloud VM in an Indian region** with a cron job. **In use since 15-12-2026:** an Oracle Cloud VM in Hyderabad runs the sync nightly at 23:00 IST and pushes the data. All portals are reachable from it. See [GITHUB_ACTIONS.md](GITHUB_ACTIONS.md#data-sync-nightly-on-an-oracle-cloud-vm).

### Navigation redesign (partly done, see round 5)

Option A + B from the UI review: a left sidebar replacing the two top rows, and one combined "Publications" timeline with source chips (DIPR, tn.gov.in, DVAC, Finance, G.O., IAS). Mobile page headers with many filters (e.g. MLA) still overflow sideways and need a "Filters" drawer.

### Other backlog

- Fixture tests for each parser (saved HTML page → expected JSON).
- ~~Per-feed JSON Schemas~~ Done in round 6.
- Constituencies page (920 KB, mostly GeoJSON) and main bundle (670 KB) could be split further.
- Lighthouse/axe checks in CI.
- Open data exports: CSV via `scripts/export_csv.py` (+ CI check), cross-entity links, alerts.
- ~~Decide on `curl_cffi` browser impersonation~~ Removed in round 6.

---

## 5. Second review (11 Dec 2026)

Scope: the whole repository, with a closer read of the newer code (RSS, CSV export, navigation) and the shared sync helpers. Checks run: Python tests (1,517 passing), web type-check (clean), web lint (0 errors, 10 warnings), web tests (34 passing).

### Bugs found and fixed

| # | Where | Problem | Fix |
|---|-------|---------|-----|
| 1 | `scripts/sync-all.ps1` | The news step's regex ended in a stray backslash, and its `if (!$SkipNews) {` block was never closed, so PowerShell could not parse the script and **no sync ran at all**. | Pattern back to `"^NEWSDATA_API_KEY=."`; block closed. |
| 2 | `scripts/generate_rss.py` | Items were sorted as finished XML text, which in effect sorts by title, so the "latest 50" were not the latest. | Sort by parsed date, newest first; undated items last. |
| 3 | `scripts/generate_rss.py` | DIPR links (`/uploads/...`) were joined to this site's GitHub Pages address, so every link was a 404. | Per-feed `link_base`; DIPR uses `https://dipr.tn.gov.in/dipr_api/v1`, as the web app does. |
| 4 | `scripts/generate_rss.py` | Date-only values produced a `pubDate` without a time zone, which is invalid RSS. | Every `pubDate` now ends in a zone (`+0000`). |
| 5 | `scripts/export_csv.py` | The DVAC export read `postings` instead of `releases`, so the CSV was always empty. | Pointer corrected (113 rows today). |
| 6 | Both scripts | Daily feeds only matched `2026-*.json`, so exports would stop updating in 2027. | Match `YYYY-MM-DD.json` for any year. |
| 7 | `scripts/export_csv.py` | Wrong type on the feed table; DIPR rows not sorted by `pr_date`. Unused `html` import in `generate_rss.py`. | Corrected. |

Tests: `Sync-Config/test_exports.py` (9 tests). Seven of them fail on the old code.

### Still open from this review

- ~~**Hidden pages are still live.**~~ Done: hidden sections are listed in `web/src/lib/pausedSections.ts`, left out of search and redirected home; the News (NewsData.io) page was removed on 16 Dec 2026.
- **Lint warnings:** missing hook dependencies in `MlaPage.tsx:91` and `TVKManifestoPage.tsx:83` can show stale results; the other eight warnings are minor.
- **Large components:** `Header.tsx` (1,014 lines) and several dashboard widgets (400–750 lines) should be split up.
- ~~**Python lint in CI**~~ Enabled in round 6.

### SWOT (Dec 2026)

**Strengths**
- About 16 Tamil Nadu government sources in one place.
- Cheap to run: JSON in git and a static site, with no server or database.
- Strong test base: 1.5k Python tests including parser fixtures and JSON schema checks; CI covers Python, PowerShell parsing, lint, build, Lighthouse and data freshness.
- Solid shared helpers: HTTP retries, files written only when content changes, resume checkpoints, retention, health report.
- The project keeps its own review log (this document).

**Weaknesses**
- Sync depends on the maintainer's PC (manual or Task Scheduler).
- New code arrives with less testing than the old code; that is how the RSS and CSV bugs above got in.
- Very large React components.
- Python lint not enforced in CI.
- Every data change needs a full site rebuild.
- One maintainer.

**Opportunities**
- Offer the fixed RSS and CSV output as an open dataset (Kaggle, Hugging Face) and use the RSS for alerts (for example "new G.O. from department X").
- Fetch JSON at runtime so data updates don't need a rebuild.
- Carry out the planned sidebar and combined publications timeline.
- Done: a free Oracle Cloud VM in India runs the sync nightly without the maintainer's PC.

**Threats**
- Source sites change without notice; a parser can return valid-looking empty data.
- Neutrality: the TVK-only manifesto page is hidden from the menu but still live.
- Legal and terms-of-use risk: the `curl_cffi` browser impersonation in the election importers is still undecided.
- Growth toward the 1 GB GitHub Pages cap; the newsdata.io free plan is rate-limited.
- Key-person risk.

---

## 6. Round 5: navigation, sharing and search engines (16 Dec 2026)

### Navigation
- **Menu regrouped by what people look for** instead of by source: TN in Numbers · People (Ministers, MLAs) · Places (Districts, Constituencies) · Election Results · News. URLs are unchanged.
- **News** has four pages: **All** (press and photo releases in one day-by-day feed with a Both / Press / Photo filter), Press releases, Photo releases (formerly "tn.gov.in Images") and Vigilance (DVAC), whose Releases and Tracker views moved into the header switch.
- Page and view switches sit **above the page title**, so they stay in the same place on every page. Each menu section has its own colour.
- Fixes: the Ministers page didn't scroll; the DVAC tracker showed two scrollbars.

### Pages
- Minister cards: the portfolio count opens the list of portfolios.
- DVAC tracker: a **map of trap cases by district**; click a district to open it.
- The freshness line is short ("Updated 11 h ago") with the details on hover; "Data as of" became "Source checked up to", since it is the date the source was checked to, not the date of the latest release.
- Paused sections start collapsed on the Data freshness page.
- Consistent names: Press releases, Photo releases, Vigilance, on minister and district pages as well.

### Sharing and search engines
- The build writes an `index.html` for every district, constituency, MLA and minister page (554 pages) with its own title, description, canonical URL and Open Graph / Twitter tags, plus `sitemap.xml`.
- **Preview images** (307, 1200×630): a seat's winner, party and margin, a district's figures, a minister's photo and portfolios. Drawn with resvg at build time.
- **Share buttons** (WhatsApp, X, copy link) on constituency, MLA and DVAC pages.

### Tidy-up
- Removed the hidden NewsData.io page and two unused view-tab components. The news feed library stays for the paused dashboard.
- DVAC title parsing (`dvacParse.ts`) and party codes (`partyCodes.ts`) moved to modules the build can import.

### Still open after round 5
- **Search Console:** submit `sitemap.xml` in Google Search Console (a project site can't serve a root `robots.txt`). A custom domain would also allow one.
- **Tamil interface:** most readers prefer Tamil. Round 3 removed the partial translation; a full one is still the largest missing piece.
- **Garbled MLA names** in previews and pages (for example "Kumar Hon. Dr. R.") come from the Assembly roster's display names.
- **Minister photos at build time** depend on tn.gov.in answering GitHub's runners; a missing photo only drops it from the card.
- **Build time** went up by about a minute for the preview images.

---

## 7. Round 6: runtime data, schemas, lint and tests (22 Dec 2026)

### Data
- **Nightly data at run time.** The three daily feeds, the home summary, search index, district mentions and sync status are published at fixed URLs under `data/` and fetched while the site runs ([DATA.md](DATA.md#data-fetched-at-run-time)). A push that only brings nightly data skips the build: the deploy reuses the last built site and rewrites `data/`, RSS and CSV ([GITHUB_ACTIONS.md](GITHUB_ACTIONS.md#data-only-deploys)). A weekly full build refreshes the preview pages and sitemap. Open tabs pick up a sync within 10 minutes.
- **A JSON schema for every feed**, checking items, not only the envelope, plus checks of counts, seat numbers, the chief minister and Form 20 vote columns ([DATA.md](DATA.md#schemas)). They found a phantom all-zero "booth 0" in the Form 20 results of AC 27, 30, 34 and 35; the parser now drops it and the files are corrected.
- **No browser impersonation.** The election importers use plain `requests` and a user agent that names the project; `curl_cffi` is gone.

### Code
- **Python lint in CI:** `ruff.toml` and a `ruff check` step; the existing issues are fixed. Deliberate `except Exception` catches and `zip(strict=)` are not flagged.
- **Smaller components:** `StatsPage.tsx` 1,767 → 690 lines (modules in `components/stats/`), `ElectionDashboardWidgets.tsx` 746 → 249 (modules in `widgets/election/`).
- **Web tests:** 22 → 31 files, 122 → 174 tests. A paused-sections test found that the TVK manifesto sub-menu skipped the paused filter; fixed.
- **TVK manifesto:** already paused (redirected, out of menus, search, sitemap and sync); unchanged.

### Still open after round 6
- Tamil interface, Search Console and garbled MLA names, as in round 5.
- The first data-only deploy needs an earlier artifact kept 7 days; runs before this change kept theirs for 1 day, so the first nightly push after merging may build in full.
