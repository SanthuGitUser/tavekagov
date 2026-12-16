# Sync-Config

Shared configuration for Python sync scripts in this repository.

See also [docs/SYNC_SCRIPTS.md](../docs/SYNC_SCRIPTS.md) and [docs/DATA.md](../docs/DATA.md).

This folder is **not** a database. It holds:

- `config.py`: source URLs, start dates and optional API keys loaded from `.env`
- `sync_state.py`: shared checkpoints in `last-sync.json`
- `daily_json.py`, `write_utils.py`: writing daily `Response-JSON/YYYY-MM-DD.json` files, only when the content changed
- `http_client.py`: HTTP session with retries
- `sync_health.py`: marks each feed fresh, stale or empty in `last-sync.json`; writes `data-version.json`
- `check_sync_alerts.py`: the morning check run by `.github/workflows/sync-alert.yml`
- `check_reachable.py`: checks the source portals answer from this machine
- `check_new_editions.py`: looks for new editions of the manually refreshed statistics
- `data_retention.py`: moves old daily files to `<feed>/archive/YYYY/`
- `json_validate.py`, `validate_schemas.py`: JSON checks against `docs/schemas/`
- `test_*.py`, `tests/`: the Python test suite (`python -m pytest -q`)
- `.env.example`, `last-sync.json.example`: templates

## Setup

```powershell
copy ".env.example" ".env"
```

Edit `.env` to adjust TN portal source URLs, start dates, `DATA_RETENTION_MONTHS`, or `NEWSDATA_API_KEY` (only for the paused news feed).

Sync scripts add `Sync-Config` to `sys.path` and import `config` (and sometimes `daily_json`).
