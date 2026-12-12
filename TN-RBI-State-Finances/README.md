# TN RBI State Finances

Tamil Nadu's budget, deficits, debt and spending from the Reserve Bank of India's annual
study, [State Finances: A Study of Budgets](https://www.rbi.org.in/Scripts/AnnualPublications.aspx?head=State%20Finances%20:%20A%20Study%20of%20Budgets).
The "State finances" section of the site's *TN in Numbers* page is built from it.

RBI's file server blocks automated downloads, so the Excel files are saved by hand once a
year. The script only converts them; it makes no network requests.

## Files

| Path | What it is |
|---|---|
| `raw/<YYYY-MM>/` | The statements as downloaded from RBI, one folder per edition (its release month). |
| `manifests/statements.json` | Tamil Nadu and all-states values from every statement in the newest edition. |
| `tn_rbi_state_finances.py` | The converter. |

`statements.json` also holds `appendices`: Tamil Nadu's line-by-line budget from the state-wise
appendix files (`NAPPENDIX*.XLSX`): I revenue receipts, II revenue spending, III capital
receipts, IV capital spending, in ₹ lakh. They are optional; without them the list is empty.

Each value in `statements.json` has its column path, for example
`["2024-25 (Revised Estimates)", "Gross"]`, and the statement's unit (`₹ Crore` or `Per cent`).
Years are marked Accounts (final), RE (revised estimates) or BE (budget estimates).

## Each year (RBI usually publishes between December and February)

1. Open the publication page linked above; it shows the newest edition.
2. Download the Excel (XLSX) file of every **Statement** (1 to 37), and the first block of
   state-wise appendix files ("States: ..."; the one with Tamil Nadu is enough).
3. Save them unrenamed in `raw/<YYYY-MM>/`, using the release month, e.g. `raw/2027-01/`.
   Check one opens in Excel: a web page instead means the download failed.
4. Run `python TN-RBI-State-Finances/tn_rbi_state_finances.py` (`scripts/sync-all.ps1` also runs it).
   It uses the newest folder and fails if any statement has no Tamil Nadu row.

Browser duplicates such as `x (1).XLSX` are ignored. The sync health check warns when the
edition is more than about 13 months old.
