# TN-District-Income

District domestic product of Tamil Nadu's 38 districts, from the **District Income Estimates**
report of the Department of Economics and Statistics (DES), Government of Tamil Nadu.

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
