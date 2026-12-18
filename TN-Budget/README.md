# TN Budget

The state budget by department and scheme, for the Budget tab of *TN in Numbers*.
Source: [Finance Department, Government of Tamil Nadu](https://financedept.tn.gov.in/en/).

| Path | What it is |
|---|---|
| `raw/<year>/demands.csv` | The schedule of the Appropriation Act: every demand for grants, in rupees, voted and charged. |
| `raw/<year>/demand_books.csv` | Each demand's totals (₹ thousand) from its demand book: earlier accounts, last year's revised estimate, the interim budget and the revised budget. Written by `read_demand_books.py`. |
| `raw/<year>/schemes.csv` | Named schemes and amounts (₹ crore) from the Citizen's Guide. |
| `raw/<year>/summary.json` | Totals and "Budget at a glance" from the Citizen's Guide, and the Act's printed totals. |
| `manifests/budget.json` | Built by `build_budget.py`; don't edit by hand. |

The figures are typed in by hand, because the Act is a scanned PDF and the Guide is a brochure
whose text order doesn't follow its layout. The script checks every column of the Act to the
rupee, and the Guide's parts against its totals. Scheme amounts have no printed total to check
against, so read them twice. The demand books' column for this year must match the Act exactly,
which also shows that the other columns were read from the right rows.

## Each year

The budget usually comes out in February or March, with a revised one after an election. The
nightly sync says when the Finance Department lists a newer Citizen's Guide.

1. Copy the last `raw/<year>/` folder to the new year.
2. Enter the figures from the Citizen's Guide and the Appropriation Act, reading them from the
   page image rather than from copied text. Update `act_totals` from the Act's last page.
3. Download the year's demand books from [Budget publications](https://financedept.tn.gov.in/en/budget-publications/)
   and run `read_demand_books.py` (its docstring has the steps). A year without an interim budget
   has different columns, so check the headings first.
4. Run `python TN-Budget/build_budget.py`.
