# Runbook

What to do when something goes wrong, and the routine jobs that keep the site running. Background on the setup is in [GITHUB_ACTIONS.md](GITHUB_ACTIONS.md) and [SYNC_SCRIPTS.md](SYNC_SCRIPTS.md).

## At a glance

| Part | Where | Normal state |
|---|---|---|
| Nightly sync | Oracle Cloud VM (Hyderabad), cron at 23:00 IST as user `tnsync` | A `chore: sync data through <date>` commit by `tavekagov-sync-bot` most nights |
| Morning check | [sync-alert.yml](../.github/workflows/sync-alert.yml), 07:00 IST | No open issue labelled `sync-alert` |
| Deploy | [deploy-web.yml](../.github/workflows/deploy-web.yml), on every push to `main` | Site updated a few minutes after each push |
| CI | [ci-web.yml](../.github/workflows/ci-web.yml), [ci-sync.yml](../.github/workflows/ci-sync.yml) | Green on `main` |
| Live freshness | [Data freshness page](https://santhugituser.github.io/tavekagov/data-freshness) | Every live source "Updated" within a day |

Commands below assume you are in the repository folder: `~/tavekagov` on the VM, your clone on a PC.

```bash
ssh tnsync@<vm-ip>
tail -80 ~/tavekagov/logs/sync-cron.log    # last night's run
grep "SYNC FAILED" ~/tavekagov/logs/sync-cron.log | tail
```

---

## 1. A `sync-alert` issue was opened

The morning check opens (or comments on) an issue and emails the owner. It closes the issue itself on the first healthy morning, so only act on it the same day.

1. **Read the issue.** It names each problem: a missed sync, a stale or empty feed, or a DIPR data-quality warning.
2. **Look at last night's log** on the VM (commands above).

| The log shows | Likely cause | Go to |
|---|---|---|
| Nothing for last night | VM down, cron not running, or the run was still locked | [§3](#3-the-vm-is-down-or-the-sync-didnt-run) |
| `SYNC FAILED` and one scraper's traceback | That source changed or was down | [§2](#2-one-scraper-fails) |
| Run finished but `git push` failed | Deploy key or GitHub problem | [§4](#4-the-push-from-the-vm-fails) |
| Run and push fine, but no new data | The source published nothing (holidays) | Wait a day; an irregular feed only goes stale after 14 days |

3. **DIPR quality warnings** (empty weekdays, a release saved twice): DIPR sometimes uploads late. The nightly sync re-reads the last 14 days, so gaps usually fill themselves. If a gap stays after 14 days, check the DIPR site for that date: if it isn't there either, the release was never served, so leave it.

## 2. One scraper fails

Other scrapers keep running, so only that feed falls behind.

1. **Can the VM reach the source?**
   ```bash
   cd ~/tavekagov && .venv/bin/python Sync-Config/check_reachable.py
   ```
   If not, the portal is down or blocking the VM. Wait a day; it usually comes back. If it stays blocked for several days, see [§3](#if-the-portals-block-the-vm).
2. **Run the one scraper by hand** to see the full error, for example:
   ```bash
   .venv/bin/python TN-DIPR-Press-Release/tn_press_release_sync.py --start-date 10-12-2026
   ```
   Folders and options are in [SYNC_SCRIPTS.md](SYNC_SCRIPTS.md).
3. **If the source changed its page or API,** fix the parser on a PC:
   - save a copy of the new page or response as a test fixture in `Sync-Config/tests/fixtures/` (see `test_parser_fixtures.py`);
   - change the parser until `python -m pytest -q` passes in `Sync-Config/`;
   - commit and push. The VM picks up the fix at its next run (`git pull`).
4. **Backfill** the missed days by running the scraper with `--start-date` from the first missing day, or just wait: the nightly run resumes from the last checkpoint.
5. **A parser that returns valid-looking empty data** is the worst case. If a feed's count drops to zero, or a new day is unexpectedly empty, treat it as a parser failure even if no error was raised.

## 3. The VM is down or the sync didn't run

1. In the Oracle Cloud console, check the instance is **Running**. Start or reboot it if not.
2. Log in and check:
   ```bash
   crontab -l                         # the 23:00 line is there
   ls -la /tmp/tavekagov-sync.lock    # a stale lock from a hung run?
   ps aux | grep sync-all             # still running?
   df -h ~                            # disk not full
   ```
   Kill a hung run if needed; `flock` frees the lock when the process ends.
3. **Run the sync now** instead of waiting for tonight:
   ```bash
   cd ~/tavekagov && ~/.local/bin/pwsh scripts/sync-all.ps1 -SkipInstall -Stage -Commit -Push
   ```
4. **If the VM can't be brought back,** sync from a PC in India for a few days (`.\scripts\sync-all.ps1`, review, commit, push), then build a new VM (below).

### Rebuilding the VM

1. Create an Always Free Ubuntu instance in an Indian region.
2. Create the user, clone the repository, make `.venv` from `requirements-sync.txt`, and install PowerShell 7 into `~/.local/bin`.
3. Make a new deploy key ([§4](#replacing-the-deploy-key)) and the `github-tavekagov` SSH host alias.
4. Run `.venv/bin/python Sync-Config/check_reachable.py`. Every portal must pass.
5. Copy `Sync-Config/.env` if you used one, then add the crontab line from [GITHUB_ACTIONS.md](GITHUB_ACTIONS.md#what-runs).
6. Run the sync once by hand and check the commit lands on GitHub.

### If the portals block the VM

The Tamil Nadu portals block GitHub's runners and many cloud addresses. If they start blocking the VM, move the sync to another machine in India: another cloud region or provider, or a PC with [scripts/setup-scheduled-sync.ps1](../scripts/setup-scheduled-sync.ps1). Check `check_reachable.py` passes there first.

## 4. The push from the VM fails

```bash
cd ~/tavekagov && git status && git log --oneline -3
ssh -T git@github-tavekagov      # should greet the repository
```

- **"rejected, fetch first":** someone pushed in between. Run `git pull --rebase` and push again.
- **"Permission denied (publickey)":** the deploy key was removed or changed. Replace it (below).

### Replacing the deploy key

Do this when the VM is rebuilt, the key may have leaked, or it was removed.

1. On the VM: `ssh-keygen -t ed25519 -f ~/.ssh/tavekagov_deploy -N ""`.
2. On GitHub: **Settings → Deploy keys**. Delete the old `oracle-sync` key, then add the new public key with **write access**.
3. Check: `ssh -T git@github-tavekagov`.

If the key may have leaked, also look through recent commits on `main` for anything not made by `tavekagov-sync-bot` or the maintainer.

## 5. The deploy didn't start or failed

- **Didn't start:** pushes made with some tokens (including other workflows and some editors) don't trigger workflows. Run `pwsh scripts/trigger-deploy.ps1` (needs the GitHub CLI) or **Actions → Deploy Web Dashboard → Run workflow**.
- **Build failed:** open the run's log. Common causes:
  - **Type or lint error** from a code change: fix it locally with `npm run build` in `web/`.
  - **New data broke the build** (a malformed JSON file): the CI Web run on the sync commit fails too. Fix or remove the file, commit, push.
  - **Size budget** (`npm run size`): a chunk grew past its limit. Split it or, if the growth is expected, raise the limit in `web/scripts/check-size.mjs`.
- **Built, but preview cards lack minister photos:** the log line `page-previews: … N photo(s) could not be fetched` shows tn.gov.in didn't answer GitHub's runner. The next deploy usually fetches them; nothing else breaks.
- **Site looks stale after a deploy:** the offline cache serves the old version until the page is reloaded. Reload twice, or test in a private window.

## 6. Someone reports wrong data or asks for removal

1. Find the item and its **official source**. If TavekaGov shows what the source says, the error is upstream: reply with the source link, and add a note if it misleads.
2. If a **rule worked a figure out wrongly** (a DVAC district, a minister match), fix the rule, add a test, and update [METHODOLOGY.md](METHODOLOGY.md) if the rule changed.
3. **Removal requests** (a named person, a copyright holder): move the conversation to a private channel, check the request, and decide within a few days. To hide an item, add an override where the data is read rather than editing past files by hand; past versions stay in git history. Record the decision in the issue.
4. Close the issue with what changed.

## 7. Routine jobs

| When | Job | How |
|---|---|---|
| Weekly | Glance at the [Data freshness](https://santhugituser.github.io/tavekagov/data-freshness) page and the last few sync commits | |
| Monthly | Update dependencies and check for known vulnerabilities | `npm update` and `npm audit` in `web/`, then build and test; update `requirements-sync.txt` the same way |
| When the sync log says **NEW EDITION** | Add the yearly RBI State Finances or DES District Income edition by hand | Steps in [TN-RBI-State-Finances/README.md](../TN-RBI-State-Finances/README.md) and [TN-District-Income/README.md](../TN-District-Income/README.md) |
| After any election import | Rebuild the dashboard copy of the results | `scripts/sync-election.ps1`, then `python TN-Election-Results/build_final_round_results.py` (CI checks it with `--check`) |
| Yearly | Check repository size and the GitHub Pages 1 GB limit | `git count-objects -vH`; shorten retention in `Sync-Config/data_retention.py` if needed |
| Before turning a paused section back on | Sync it and check its data is current | `.\scripts\sync-all.ps1 -IncludePaused`, then remove its path from `web/src/lib/pausedSections.ts` |

## 8. Pausing a section whose source has gone quiet

When a source stops publishing current data:

1. Add its paths to `web/src/lib/pausedSections.ts`. That hides it from the menu and search and sends its links home.
2. Add it to the paused list in `scripts/sync-all.ps1`, so the sync skips it.
3. Mark it paused on the Data freshness page: set `check: "paused"` for its source in `web/src/lib/dataFreshness.ts`.
4. Note it in [PROJECT_REVIEW.md](PROJECT_REVIEW.md).

Keep its code and data, so bringing it back is a matter of reversing these steps.
