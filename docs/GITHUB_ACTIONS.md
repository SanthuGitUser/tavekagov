# GitHub Actions

This repository uses GitHub Actions to **test**, **sync data**, **build**, and **deploy** the static web dashboard to GitHub Pages.

## Workflows overview

| Workflow | Purpose | Secret |
|----------|---------|--------|
| [ci-web.yml](../.github/workflows/ci-web.yml) | Lint, build, size budget, tests, Lighthouse | — |
| [ci-sync.yml](../.github/workflows/ci-sync.yml) | Compile every scraper, parse-check PowerShell, Python tests + committed-data checks | — |
| [deploy-web.yml](../.github/workflows/deploy-web.yml) | Build `web/dist` (or only its data, after a nightly sync) and deploy GitHub Pages | — |
| [sync-alert.yml](../.github/workflows/sync-alert.yml) | Every morning at 07:00 IST: open an issue if the nightly sync failed or a feed is stale | `GITHUB_TOKEN` (issues) |

## Deploy workflow

[deploy-web.yml](../.github/workflows/deploy-web.yml) builds and deploys the dashboard to GitHub Pages.

**Triggers:**

- **Push to `main`** — when GitHub accepts the push event
- **Manual** — Actions → Deploy Web Dashboard → Run workflow
- **`repository_dispatch`** — event type `deploy-web` (e.g. from `scripts/trigger-deploy.ps1` or another automation)
- **CLI** — `pwsh scripts/trigger-deploy.ps1` (requires [GitHub CLI](https://cli.github.com/) and `gh auth login`)
- **Weekly** — Monday 07:00 IST, a full build

### Data-only deploys

The site fetches the nightly data from fixed URLs under `data/` (the three daily press-release feeds, the home page summary, the search index, district mentions and the sync status; see [`web/build/runtimeData.ts`](../web/build/runtimeData.ts)). When a push changes nothing else, the workflow skips the build:

1. [`scripts/deploy_scope.py`](../scripts/deploy_scope.py) compares the push with the commit before it. It answers `data` when every changed file is a daily feed file, `Sync-Config/last-sync.json` or `data-version.json`, or a JSON file whose only change is its fetch time (`fetchedAt` and similar). Anything else, and manual, dispatched or scheduled runs, get a full build.
2. The workflow downloads the site uploaded by the last successful deploy (Pages artifacts are kept 7 days), writes the new `data/`, RSS and CSV files into it, and deploys that.
3. If no earlier site can be downloaded, it builds in full.

A data-only deploy leaves the link-preview pages and images, and `sitemap.xml`, as they were; the weekly full build brings them up to date. To force a full build, run the workflow by hand.

### Push did not start a deploy?

GitHub **does not run workflows on `push`** when the commit was pushed with certain tokens (including the default `GITHUB_TOKEN` from another Action, and **pushes from Cursor**). Billing is not the issue — your minutes are unused.

After committing from Cursor, deploy with either:

```powershell
pwsh scripts/trigger-deploy.ps1
```

or **Actions → Deploy Web Dashboard → Run workflow** on branch `main`.

Pushes from an external terminal with SSH or a personal access token usually auto-trigger deploy on `main`.

**Build settings:**

- Node.js 22
- `VITE_BASE_PATH=/tavekagov/` (project site URL)
- `SITE_ORIGIN` (optional, default `https://santhugituser.github.io`): used for absolute URLs in the preview pages and `sitemap.xml`

The build also writes a preview `index.html` for every district, constituency, MLA and minister page, draws 307 preview images and writes `sitemap.xml` (see [web/README.md](../web/README.md#what-the-build-adds)). That adds about a minute. Minister photos are downloaded from tn.gov.in during the build; the build log line `page-previews: … N photo(s) could not be fetched` tells you if any were left off their cards.

## Data sync (nightly on an Oracle Cloud VM)

There is **no scheduled sync workflow** on GitHub: Tamil Nadu government portals block GitHub-hosted runners. Instead, an Oracle Cloud **Always Free** VM in the Hyderabad region (Ubuntu 24.04, ARM) runs the sync every night from cron. The portals accept requests from it (`check_reachable.py` passes).

### What runs

The `tnsync` user's crontab (VM time zone is IST):

```cron
0 23 * * * cd $HOME/tavekagov && { flock -n /tmp/tavekagov-sync.lock $HOME/.local/bin/pwsh scripts/sync-all.ps1 -SkipInstall -FailOnError -Stage -Commit -Push || echo "SYNC FAILED (exit $?) at $(date "+\%F \%T")"; } >> logs/sync-cron.log 2>&1
```

Each night at 23:00 IST:

1. `flock` stops a second run from starting while one is still going.
2. `git pull --ff-only` picks up anything pushed from elsewhere.
3. The scrapers fetch from each feed's checkpoint in `Sync-Config/last-sync.json` up to today. Paused sections are skipped (see [SYNC_SCRIPTS.md](SYNC_SCRIPTS.md)).
4. Old daily files are archived, sync health is refreshed and the RSS feeds are rebuilt.
5. Only data outputs are staged and committed as `chore: sync data through <date>` by `tavekagov-sync-bot`. These are `TN-*/Response-JSON`, `manifests` and `archive` (except `TN-Election-Results`), `Sync-Config/last-sync.json`, `data-version.json` and map manifests. The RSS feeds and CSV files are not committed; the deploy generates them. If nothing changed, nothing is committed.
6. The push uses a **deploy key** with write access to this repo only (Settings → Deploy keys → `oracle-sync`). A push made with an SSH key starts [deploy-web.yml](../.github/workflows/deploy-web.yml), so the site updates a few minutes later. Ignore the "start deploy manually" hint in the log: it appears because `gh` isn't installed on the VM.

`-FailOnError` makes the script exit non-zero when any scraper failed. It does this at the very end, so whatever did sync is still committed and pushed, and a `SYNC FAILED` line is written to the log.

### Failure alerts

[sync-alert.yml](../.github/workflows/sync-alert.yml) runs every morning at 07:00 IST on GitHub, plus on demand from the Actions tab. It runs [Sync-Config/check_sync_alerts.py](../Sync-Config/check_sync_alerts.py), which reads `last-sync.json` and reports:

- **Missed syncs:** a nightly job that hasn't succeeded in 26 hours, or MoSPI after 35 days. Each scraper records `last_sync_at` only when it succeeds, so this catches a VM that is down, a scraper that failed and a push that never arrived.
- **Unhealthy feeds:** a live feed that `sync_health.py` marks stale or empty.
- **DIPR data quality:** two or more weekdays in the last 14 days with no press releases, or a release saved twice ([dipr_quality.py](../TN-DIPR-Press-Release/dipr_quality.py)). The nightly DIPR sync fetches the last 14 days again, because DIPR uploads some releases days late under their own date. Gaps in the P.R. numbers that the re-fetch can't fill are releases the portal doesn't serve; the report notes them without raising an alert.

When there is a problem it opens an issue labelled `sync-alert`, assigned to the repo owner so GitHub sends an email. If an alert is already open it adds a comment instead. It closes the issue on the first healthy morning. The check only reads the repo, so the portals blocking GitHub's runners doesn't affect it.

### VM layout

| Path | What |
|---|---|
| `~/tavekagov` | Clone of this repo; `origin` is `git@github-tavekagov:SanthuGitUser/tavekagov.git` |
| `~/tavekagov/.venv` | Python environment for the scrapers |
| `~/.local/bin/pwsh` | PowerShell 7, installed in the home folder (the user has no sudo) |
| `~/.ssh/tavekagov_deploy` | Deploy key; the `github-tavekagov` host alias in `~/.ssh/config` uses it |
| `~/tavekagov/logs/sync-cron.log` | Output of every nightly run (VM only, not committed) |

### Disk use

Each sync commit adds about 0.1–0.35 MB of JSON, so the clone grows by roughly 50–130 MB a year. The fixed setup (PowerShell about 190 MB, `.venv` about 25 MB) doesn't grow. The VM has well over 100 GB free.

Don't delete synced files on the VM after a commit. They are tracked files, so deleting them would make the next nightly commit delete them from the repo and from the site. The scrapers also read them to resume. To reclaim space, run `git gc` or shorten the retention window in `Sync-Config/data_retention.py`.

### Operating it

```bash
ssh tnsync@<vm-ip>
tail -50 ~/tavekagov/logs/sync-cron.log      # last run
crontab -l                                   # schedule
cd ~/tavekagov && .venv/bin/python Sync-Config/check_reachable.py   # portals still reachable?
```

- **Run a sync now:** `cd ~/tavekagov && ~/.local/bin/pwsh scripts/sync-all.ps1 -SkipInstall -Stage -Commit -Push`
- **Pull first:** the VM commits to `main` every night, so run `git pull` before you commit from your PC.
- **Local fallback:** you can still sync manually on a PC with `.\scripts\sync-all.ps1` and then commit and push, or use [scripts/setup-scheduled-sync.ps1](../scripts/setup-scheduled-sync.ps1) for Windows Task Scheduler.
- **New VM:** clone the repo, create `.venv` from `requirements-sync.txt`, install PowerShell, add a deploy key and the SSH host alias, run `check_reachable.py`, then add the crontab line above.

If the push does not start a deploy, run `pwsh scripts/trigger-deploy.ps1` (see above).

## CI (web)

[ci-web.yml](../.github/workflows/ci-web.yml) runs on pushes and PRs that touch `web/` or the data folders it bundles (`TN-*/`, `Sync-Config/*.json`). It runs oxlint, the production build with `VITE_BASE_PATH=/tavekagov/`, the bundle size budget (`npm run size`), Vitest, and a Lighthouse audit.

## Fork setup

### 1. Enable GitHub Pages

- Repository **Settings → Pages**
- Source: **GitHub Actions**

### 2. Adjust base path (optional)

If your repo is not named `tavekagov`, run:

```powershell
pwsh scripts/configure-fork.ps1 -RepoName your-repo-name
```

Or set `VITE_BASE_PATH` manually in:

- `.github/workflows/deploy-web.yml`
- `.github/workflows/ci-web.yml`
- `web/.env.local` for local preview

For a user site (`username.github.io`), use `/` instead of `/tavekagov/`.

### 3. Enable Actions

Ensure **Settings → Actions → General** allows workflow runs on the default branch.

## Permissions

| Workflow | `contents` | Other |
|----------|------------|-------|
| CI Web | `read` | — |
| CI Sync | `read` | — |
| Deploy | `read` | `pages: write`, `id-token: write`, `actions: read` (to download the last deployed site) |
| Sync alert | `read` | `issues: write` |

## Related docs

- [SYNC_SCRIPTS.md](SYNC_SCRIPTS.md)
- [DATA.md](DATA.md)
- [DATA_RETENTION.md](DATA_RETENTION.md)
- [CONTRIBUTING.md](../CONTRIBUTING.md)
