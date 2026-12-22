# TavekaGov

Open data for Tamil Nadu: government press releases, DVAC vigilance cases, ministers, MLAs, districts, constituencies, state statistics and booth-level 2026 election results, in one searchable site. Python scripts collect the data from official sources into JSON files in this repository every night, and a static React site presents it.

**Live site:** [santhugituser.github.io/tavekagov](https://santhugituser.github.io/tavekagov/)

> **Disclaimer:** This is an independent project, not affiliated with the Government of Tamil Nadu. Always check important information on the official source. See [docs/DISCLAIMER.md](docs/DISCLAIMER.md).

## Quick start (site only)

```powershell
git clone https://github.com/santhugituser/tavekagov.git
cd tavekagov/web
npm install
npm run dev
```

Open the URL shown in the terminal (usually `http://localhost:5173`). The data is already in the repository, so you don't need Python to browse locally.

## What's on the site

The top menu has five sections. Pages under one section are switched with the buttons above the page title.

| Menu | Pages | Source |
|------|-------|--------|
| **TN in Numbers** | State economy, finances, prices, jobs, schools, health, energy; district income | [MoSPI](https://api.mospi.gov.in/), [RBI](https://www.rbi.org.in/), [DES Tamil Nadu](https://des.tn.gov.in/) |
| **People** | Ministers (with their own pages), MLAs (election results; one page each) | [tn.gov.in](https://www.tn.gov.in/minister_list.php), [Wikipedia](https://en.wikipedia.org/) (portfolios), [ECI results](https://results.eci.gov.in/) |
| **Places** | Districts (map, profiles, one page each), Constituencies (one page each, with booth-level results) | [tn.gov.in](https://www.tn.gov.in/district_list.php), [ECI results](https://results.eci.gov.in/), [OpenStreetMap](https://www.openstreetmap.org/copyright) (district borders) |
| **Election Results** | 2026 Assembly and October 2026 bye-election: round-by-round counts, margins, Form 20 booth results | ECI round-wise results and Form 20 returns |
| **News** | All releases (one combined feed), Press releases, Photo releases, Vigilance (DVAC): Releases and Tracker | [dipr.tn.gov.in](https://dipr.tn.gov.in/press-release1.html), [tn.gov.in](https://www.tn.gov.in/press_release.php), [dvac.tn.gov.in](https://www.dvac.tn.gov.in/Press_Release.html) |

Also: site-wide **Search** (Ctrl+K), **Data freshness** (when each source was last checked) and **About**.

Pages link to each other: a minister's page lists their press releases, photo releases and the DVAC cases in their departments; a district's page lists the releases and cases that name it; a constituency's page links to its MLA and district. Constituency, MLA and DVAC pages have WhatsApp, X and copy-link share buttons.

**Paused sections.** Finance notifications, Government Orders, IAS transfers, the Tamil Arasu magazine, Departments, the Dashboard and the TVK manifesto are hidden while their sources have no current data. Their code and data stay in the repository; links to them go to the home page. The list is in [`web/src/lib/pausedSections.ts`](web/src/lib/pausedSections.ts), and `sync-all.ps1` skips them unless run with `-IncludePaused`.

## How it works

```
Official sources ──▶ Python sync scripts ──▶ JSON in this repo ──▶ Vite build ──▶ GitHub Pages
   (nightly, 23:00 IST, Oracle Cloud VM)        (git history)      (static site)
```

- **No database or server.** The site is static. Feeds are bundled or split into chunks at build time and loaded when a page needs them.
- **Nightly sync.** An Oracle Cloud VM in India runs `scripts/sync-all.ps1` at 23:00 IST, commits the new data as `tavekagov-sync-bot` and pushes it, which starts the deploy. (Tamil Nadu government portals block GitHub's own runners.) A GitHub workflow checks every morning that the sync ran and opens an issue if it didn't. See [docs/GITHUB_ACTIONS.md](docs/GITHUB_ACTIONS.md).
- **Nightly data at fixed URLs.** The daily feeds, home page summary, search index, district mentions and sync status are published under `data/` and fetched while the site runs. A push with only nightly data skips the build: the deploy reuses the last built site and replaces those files.
- **Build-time extras** (in [`web/build/`](web/build/)): per-seat election chunks, TN in Numbers data, and for link previews an HTML page per district, constituency, MLA and minister with its own title and a 1200×630 preview image, plus `sitemap.xml`.
- **Open data outputs:** RSS feeds and CSV files, rebuilt on every deploy and linked from the [About page](https://santhugituser.github.io/tavekagov/about). They are generated, not committed: run `python scripts/generate_rss.py` and `python scripts/export_csv.py` to get them locally (in `web/public/rss/` and `web/public/csv/`).

See [docs/DATA.md](docs/DATA.md) for file formats and how each page loads its data.

## Repository layout

```
tavekagov/
├── web/                          # Vite + React site (see web/README.md)
│   └── build/                    # Vite plugins run at build time
├── Sync-Config/                  # Shared sync settings, checkpoints, health, alerts, tests
├── scripts/                      # sync-all.ps1, election import, RSS, CSV export, deploy helpers
├── docs/                         # Project documentation
├── TN-DIPR-Press-Release/        # DIPR press releases (daily JSON)
├── TN-GOV-Press-Release/         # tn.gov.in photo releases (daily JSON)
├── TN-DVAC-Press-Release/        # DVAC vigilance press releases (daily JSON)
├── TN-GOV_Council-Of-Ministers/  # Council of ministers (+ Wikipedia portfolios)
├── TN-GOV_Districts/             # District directory
├── TN-Constituencies/            # Assembly constituencies and their members
├── TN-Election-Results/          # 2026 round-wise results and Form 20 returns
├── TN-Map/                       # District and constituency boundaries (GeoJSON)
├── TN-MoSPI-Stats/               # MoSPI state statistics
├── TN-RBI-State-Finances/        # RBI state finances
├── TN-Budget/                    # State budget by department and scheme
├── TN-District-Income/           # DES district income and inflation
├── TN-GOV_Departments/           # Department directory (paused)
├── TN-Government-Orders/         # Government Orders, G.O.s (paused)
├── TN-IAS_Transfers-Postings/    # IAS transfers and postings (paused)
├── TN-Finance-Notifications/     # Finance Department notifications (paused)
├── TN-TVA-Magazine/              # Tamil Arasu magazine (paused)
├── TN-TVK-Manifesto/             # TVK manifesto, manual PDF extract (paused)
└── .github/workflows/            # CI, deploy and sync alerts
```

`TN-GOV_Departments` is the **department directory**; `TN-Government-Orders` holds **Government Orders** (G.O.s), the official orders each department issues.

## Documentation

| Document | What it covers |
|----------|----------------|
| [web/README.md](web/README.md) | Site development: pages, build steps, tests, deploy |
| [docs/METHODOLOGY.md](docs/METHODOLOGY.md) | How the data is collected and how derived figures (DVAC tracker, links, margins) are worked out |
| [docs/DATA_LICENSE.md](docs/DATA_LICENSE.md) | Licences for the code, TavekaGov's data and the source material; how to credit |
| [docs/PRIVACY.md](docs/PRIVACY.md) | What the site stores in your browser and which services your browser contacts |
| [docs/RUNBOOK.md](docs/RUNBOOK.md) | What to do when the sync, a scraper, the VM or a deploy fails; routine jobs |
| [docs/DATA.md](docs/DATA.md) | JSON formats, feed modules, build-time data |
| [docs/SYNC_SCRIPTS.md](docs/SYNC_SCRIPTS.md) | Every sync script and its options |
| [docs/GITHUB_ACTIONS.md](docs/GITHUB_ACTIONS.md) | CI, deploy, the nightly VM sync and failure alerts |
| [docs/DATA_RETENTION.md](docs/DATA_RETENTION.md) | How old daily files are archived |
| [docs/PROJECT_REVIEW.md](docs/PROJECT_REVIEW.md) | Reviews, change log and open items |
| [docs/DISCLAIMER.md](docs/DISCLAIMER.md) | Non-affiliation, accuracy, reuse |
| [docs/GIT_IDENTITY.md](docs/GIT_IDENTITY.md) | Git author settings for this repo |
| [Sync-Config/README.md](Sync-Config/README.md) | Shared Python configuration |
| [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | Contributing, security reports, community standards |

Each `TN-*` folder with its own sync steps has a README too.

## Prerequisites

- **Node.js 22+** for the site
- **Python 3.12+** for the sync scripts (only to refresh data yourself)
- **PowerShell 7** (`pwsh`) to run `scripts/sync-all.ps1`

## Refreshing data yourself

The VM does this every night, so you only need it for a fork or to test a scraper.

```powershell
copy "Sync-Config\.env.example" "Sync-Config\.env"   # optional: source URLs, start dates
python Sync-Config/check_reachable.py                 # can this machine reach the portals?
.\scripts\sync-all.ps1 -DryRun                        # show what would be fetched
.\scripts\sync-all.ps1                                # fetch everything new up to today
```

`sync-all.ps1` pulls the latest commit first, runs every scraper from its last checkpoint, archives old daily files and leaves the changes for you to review, commit and push. Pull before committing: the VM commits to `main` every night. Every script and option is in [docs/SYNC_SCRIPTS.md](docs/SYNC_SCRIPTS.md).

## Deploying

Every push to `main` runs [`.github/workflows/deploy-web.yml`](.github/workflows/deploy-web.yml), which builds `web/` with `VITE_BASE_PATH=/tavekagov/` and publishes it to GitHub Pages. The build takes a few minutes, about one of them drawing the preview images.

### Fork and deploy your own

1. Fork the repository and enable **Settings → Pages → Source: GitHub Actions**.
2. If your repository isn't called `tavekagov`, run `pwsh scripts/configure-fork.ps1 -RepoName your-repo-name` (it updates `VITE_BASE_PATH`). Use `/` for a user site at `username.github.io`.
3. Set `SITE_ORIGIN` in the deploy workflow if your site isn't on `santhugituser.github.io`; the preview pages, sitemap and RSS feeds use it for absolute URLs.
4. Push to `main`.

For nightly data on a fork you need a machine in India that can reach the portals; see [docs/GITHUB_ACTIONS.md](docs/GITHUB_ACTIONS.md#data-sync-nightly-on-an-oracle-cloud-vm).

## Security

No secrets are needed to build or deploy the site. Keep any local keys in `Sync-Config/.env` (gitignored). To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md) before opening a pull request. For wrong or missing data, open a [data issue](https://github.com/santhugituser/tavekagov/issues/new?template=data_issue.md) with the official source link.

## License

Code: [MIT License](LICENSE) — Copyright (c) 2026 SanthuGitUser. TavekaGov's own data work: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Source material stays under its publishers' terms. See [docs/DATA_LICENSE.md](docs/DATA_LICENSE.md).
