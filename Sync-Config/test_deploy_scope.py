"""Tests for scripts/deploy_scope.py: which pushes may skip the full site build."""

from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
from pathlib import Path

import pytest

_SCRIPT = Path(__file__).resolve().parent.parent / "scripts" / "deploy_scope.py"
_spec = importlib.util.spec_from_file_location("deploy_scope", _SCRIPT)
deploy_scope = importlib.util.module_from_spec(_spec)
sys.modules["deploy_scope"] = deploy_scope
_spec.loader.exec_module(deploy_scope)


def _run(repo: Path, *args: str) -> str:
    return subprocess.run(["git", *args], cwd=repo, check=True, capture_output=True, text=True).stdout.strip()


def _write(repo: Path, rel: str, payload: object) -> None:
    path = repo / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2) if not isinstance(payload, str) else payload, encoding="utf-8")


def _commit(repo: Path) -> str:
    _run(repo, "add", "-A")
    _run(repo, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-q", "-m", "c")
    return _run(repo, "rev-parse", "HEAD")


@pytest.fixture()
def repo(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    _run(tmp_path, "init", "-q")
    _write(tmp_path, "TN-DIPR-Press-Release/Response-JSON/2026-12-01.json", {"date": "2026-12-01"})
    _write(tmp_path, "Sync-Config/last-sync.json", {"jobs": {}})
    _write(tmp_path, "TN-GOV_Council-Of-Ministers/manifests/tn_ministers.json", {"fetchedAt": "a", "ministers": [1]})
    _write(tmp_path, "web/src/App.tsx", "app")
    monkeypatch.chdir(tmp_path)
    return tmp_path


def _scope(repo: Path, base: str) -> str:
    head = _commit(repo)
    scope, _reason = deploy_scope.classify(deploy_scope.changed_files(base, head), base, head)
    return scope


def test_new_daily_files_and_sync_status_are_data_only(repo: Path) -> None:
    base = _commit(repo)
    _write(repo, "TN-DIPR-Press-Release/Response-JSON/2026-12-02.json", {"date": "2026-12-02"})
    _write(repo, "Sync-Config/last-sync.json", {"jobs": {"dipr": {}}})
    assert _scope(repo, base) == "data"


def test_a_new_fetch_time_alone_is_data_only(repo: Path) -> None:
    base = _commit(repo)
    _write(repo, "TN-GOV_Council-Of-Ministers/manifests/tn_ministers.json", {"fetchedAt": "b", "ministers": [1]})
    assert _scope(repo, base) == "data"


def test_a_real_manifest_change_needs_a_full_build(repo: Path) -> None:
    base = _commit(repo)
    _write(repo, "TN-GOV_Council-Of-Ministers/manifests/tn_ministers.json", {"fetchedAt": "b", "ministers": [1, 2]})
    assert _scope(repo, base) == "full"


def test_code_changes_need_a_full_build(repo: Path) -> None:
    base = _commit(repo)
    _write(repo, "TN-DIPR-Press-Release/Response-JSON/2026-12-02.json", {"date": "2026-12-02"})
    _write(repo, "web/src/App.tsx", "app v2")
    assert _scope(repo, base) == "full"


def test_a_non_daily_file_in_a_feed_folder_needs_a_full_build(repo: Path) -> None:
    base = _commit(repo)
    _write(repo, "TN-DIPR-Press-Release/Response-JSON/notes.json", {})
    assert _scope(repo, base) == "full"


def test_no_base_commit_means_full(capsys: pytest.CaptureFixture[str]) -> None:
    deploy_scope.main(["--base", "0000000000000000000000000000000000000000"])
    assert capsys.readouterr().out.strip() == "scope=full"


def test_unknown_base_commit_means_full(repo: Path, capsys: pytest.CaptureFixture[str]) -> None:
    _commit(repo)
    deploy_scope.main(["--base", "deadbeef" * 5])
    assert capsys.readouterr().out.strip() == "scope=full"
