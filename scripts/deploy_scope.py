"""Decide whether a push needs a full site build or only new data files.

The site fetches the nightly data (daily press-release feeds and sync status) from
fixed URLs under data/ (web/build/runtimeData.ts). When a push changes nothing else,
the deploy workflow can reuse the last built site and rewrite just those files,
instead of rebuilding the app and its 300 preview images.

Prints ``scope=data`` or ``scope=full`` (GitHub Actions output format) and why.

    python scripts/deploy_scope.py --base <sha> --head <sha>
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys

# Daily feeds published under data/ (keep in step with DAILY_FEED_FILES in web/build/runtimeData.ts).
DAILY_FEED_DIRS = (
    "TN-DIPR-Press-Release/Response-JSON/",
    "TN-GOV-Press-Release/Response-JSON/",
    "TN-DVAC-Press-Release/Response-JSON/",
)
DAILY_FILE_RE = re.compile(r"\d{4}-\d{2}-\d{2}\.json$")
# Sync status files, also published under data/.
SYNC_FILES = {"Sync-Config/last-sync.json", "Sync-Config/data-version.json"}
# Top-level keys a sync rewrites on every run even when the data is unchanged.
VOLATILE_KEYS = {"fetchedAt", "fetched_at", "lastFetchedAt", "converted_at"}


def _git(*args: str) -> str:
    return subprocess.run(["git", *args], check=True, capture_output=True, text=True, encoding="utf-8").stdout


def _json_at(rev: str, path: str) -> object:
    return json.loads(_git("show", f"{rev}:{path}"))


def _without_volatile(value: object) -> object:
    if isinstance(value, dict):
        return {k: v for k, v in value.items() if k not in VOLATILE_KEYS}
    return value


def classify(changes: list[tuple[str, str]], base: str, head: str) -> tuple[str, str]:
    """Return (scope, reason) for (status, path) pairs from ``git diff --name-status``."""
    if not changes:
        return "full", "no changed files found"
    for status, path in changes:
        if path.startswith(DAILY_FEED_DIRS) and DAILY_FILE_RE.search(path):
            continue
        if path in SYNC_FILES and status == "M":
            continue
        if status == "M" and path.endswith(".json"):
            try:
                same = _without_volatile(_json_at(base, path)) == _without_volatile(_json_at(head, path))
            except (subprocess.CalledProcessError, json.JSONDecodeError):
                same = False
            if same:
                continue
        return "full", f"{path} ({status}) changed"
    return "data", f"{len(changes)} data files changed"


def changed_files(base: str, head: str) -> list[tuple[str, str]]:
    out = _git("diff", "--name-status", "--no-renames", base, head)
    pairs = []
    for line in out.splitlines():
        status, _, path = line.partition("\t")
        if path:
            pairs.append((status[:1], path))
    return pairs


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--base", default="", help="Commit before the push (github.event.before).")
    parser.add_argument("--head", default="HEAD", help="Commit after the push.")
    args = parser.parse_args(argv)

    if not args.base or set(args.base) == {"0"}:
        scope, reason = "full", "no earlier commit to compare with"
    else:
        try:
            scope, reason = classify(changed_files(args.base, args.head), args.base, args.head)
        except subprocess.CalledProcessError as exc:
            scope, reason = "full", f"could not compare commits ({exc.stderr.strip() or exc})"
    print(f"scope={scope}")
    print(f"Deploy scope: {scope}: {reason}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
