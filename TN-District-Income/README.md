# TN-District-Income

District statistics from the Department of Economics and Statistics (DES), Government of Tamil Nadu:

- **District income** (`tn_district_income.py`): district domestic product of the 38 districts,
  from the yearly District Income Estimates report. The PDF is saved by hand.
- **District inflation** (`tn_district_inflation.py`): monthly year-on-year consumer price
  inflation for each district, downloaded automatically. See [District inflation](#district-inflation).

## District income

`tn_district_income.py` reads the report PDF and writes `manifests/district_income.json`:

| Key | What it holds |
| --- | --- |
| `series.gddp_current`, `series.gddp_constant` | Gross district domestic product, ₹ lakh, at current and constant (2011-12) prices |
| `series.nddp_current`, `series.nddp_constant` | Net district domestic product, ₹ lakh |
| `per_capita_income` | Net district product per person, ₹, at current prices |
| `sectors` | The latest year's GDDP at current prices split into 24 sectors and subtotals, ₹ lakh |

Each list follows `years`, and every table has a `Tamil Nadu` entry (the report's STATE row).
The latest year is provisional (`provisional_years`).

Only years published for today's 38 districts are kept (2020-21 on in the 2023-24 report).
Earlier years cover the old 32 districts and can't be compared district by district.

The converter checks that the districts add up to the state row and that sector subtotals match
their parts, and stops if a table doesn't. District names are mapped to the spellings in
`TN-GOV_Districts/manifests/tn_districts.json`; an unknown spelling stops the conversion too.

## Updating each year

1. Open the [DES downloads page](https://des.tn.gov.in/node/346) and find
   "District Income Estimates - 2011-12 to YYYY-YY". The link opens the PDF on Google Drive; download it.
2. Save it into a new folder `raw/<YYYY-YY>/` named after the latest year the report covers,
   for example `raw/2024-25/`. Keep one PDF per folder.
3. Run `python TN-District-Income/tn_district_income.py` (or `scripts/sync-all.ps1`, which runs it).
4. If it stops with an error, a table's layout changed: the message names the page and table.

Needs `pdfplumber` (`pip install -r requirements.txt`).

## District inflation

`tn_district_inflation.py` finds the "CPI (RUC) State series Inflation" PDF on the
[DES downloads page](https://des.tn.gov.in/node/346), saves it into `raw/inflation/` when its
file name is new, and writes `manifests/district_inflation.json`:

| Key | What it holds |
| --- | --- |
| `months` | `YYYY-MM`, oldest first |
| `series.rural`, `series.urban`, `series.combined` | Year-on-year inflation, per cent, per district and `Tamil Nadu`; `null` where DES prints "-" (Chennai has no rural figure) |

The index is the state's own consumer price index (base 2019-20 = 100), not MoSPI's all-India
CPI. It covers the 32 districts that existed before 2019-20; Chengalpattu, Tirupathur, Ranipet,
Kallakurichi, Tenkasi and Mayiladuthurai are not published separately.

`scripts/sync-all.ps1` runs it on every sync. If DES can't be reached, the newest saved PDF is
converted instead. `--offline` skips the download.
