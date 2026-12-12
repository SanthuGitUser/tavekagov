# TN-MoSPI-Stats

Tamil Nadu statistics from the Ministry of Statistics and Programme Implementation
(MoSPI) eSankhyiki API, `https://api.mospi.gov.in/api` (public, no API key).

| File | Dataset | Coverage |
|---|---|---|
| `manifests/nas.json` | National Accounts Statistics | GSDP, NSDP, per-capita NSDP and GSDP, growth rates, gross and net state value added by industry, state taxes and subsidies. Base 2011-12, annual, 2011-12 onwards. |
| `manifests/cpi.json` | Consumer Price Index | Monthly index and inflation, rural / urban / combined. Base 2024 by division (2025 onwards) and the base 2012 general index (2013 to 2025). |
| `manifests/asi.json` | Annual Survey of Industries | 57 indicators (factories, workers, wages, capital, output, value added) for all industries, rural + urban, 2008-09 onwards. |
| `manifests/plfs.json` | Periodic Labour Force Survey | Participation rate, worker ratio, unemployment rate and average earnings, by gender, sector and age group. Agricultural years from 2017-18, calendar years from 2022. |
| `manifests/udise.json` | UDISE+ (schools) | Schools, enrolments, teachers, pupil-teacher ratio, gross enrolment ratio, gender parity, dropout and transition rates. School years from 2018-19. |
| `manifests/aishe.json` | AISHE (higher education) | Universities, colleges, enrolment, gross enrolment ratio, pupil-teacher ratio and teachers. 2017-18 to 2021-22. |
| `manifests/hces.json` | Household Consumption Expenditure Survey | Monthly spending per person, spending by category and shares, Gini coefficient; rural and urban. 2022-23 and 2023-24. |
| `manifests/nfhs.json` | National Family Health Survey | All indicator groups for NFHS-4 (2015-16) and NFHS-5 (2019-21); rural, urban and combined. |
| `manifests/mnre.json` | MNRE renewable energy | Installed capacity (MW) by source and category, monthly from 2020. Large hydro is reported as 0 before 2024. |

Each manifest has `dataset`, `title`, `description`, `source`, `fetched_at`,
`row_count` and `rows` (the API records as returned, filtered to Tamil Nadu).

## Sync

Runs monthly from `scripts/sync-all.ps1`: the script skips itself if the last
successful run was less than 28 days ago.

```
python tn_mospi_stats_sync.py              # monthly (skips if recent)
python tn_mospi_stats_sync.py --force      # fetch now
python tn_mospi_stats_sync.py --force --only nas cpi
```

Set `MOSPI_API_BASE_URL` in `Sync-Config/.env` to override the API address.
Tamil Nadu's state code is different in each dataset (NAS 24, CPI 2024 31,
CPI 2012 33, ASI 33, PLFS 25, UDISE 25, AISHE 24, HCES 24, NFHS 24, MNRE 24); they are constants at the top of the script.
