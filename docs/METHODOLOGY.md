# Methodology

How TavekaGov collects its data and works out the figures it shows. Most of the site republishes what official sources publish. Some figures are worked out by this project, for example a bribe amount read from a press release title, or which minister a release belongs to. This page explains those, and where they can go wrong.

If you quote a figure from TavekaGov, check it against the official source linked next to it. To report a mistake, open a [data issue](https://github.com/santhugituser/tavekagov/issues/new?template=data_issue.md).

## 1. Collecting the data

| Step | What happens |
|---|---|
| **Sources** | Only public pages and APIs: dipr.tn.gov.in, tn.gov.in, dvac.tn.gov.in, results.eci.gov.in (through the Internet Archive), the CEO Tamil Nadu Form 20 PDFs, MoSPI, the RBI, the state Department of Economics and Statistics, Wikipedia (portfolios) and Open-Meteo (weather). Sources are listed per page and in the [README](../README.md#whats-on-the-site). |
| **When** | Every night at 23:00 IST, from a server in India (the portals block many cloud and foreign addresses). Each scraper resumes from its last checkpoint up to today. The DIPR scraper re-reads the last 14 days, because DIPR uploads some releases days late under their original date. Statistics that are published yearly are checked monthly or added by hand. |
| **What is kept** | The source's own fields as JSON, one file per day for daily feeds. Government PDFs and images are **linked, not copied**. |
| **Checks** | Every run records, per feed, the date it was checked up to and how many items it holds (`Sync-Config/last-sync.json`). A feed is marked **stale** if it hasn't been checked within its window (2 days for daily feeds, 14 for irregular publishers such as DVAC, 45 for monthly ones) or if it is empty. Every morning a GitHub workflow opens an issue if a sync was missed or a feed is stale. CI also checks the committed JSON. |
| **Freshness on the site** | Each page shows when its source was last checked. "Source checked up to 16 Dec" means the scraper looked at the source up to that date. It does **not** mean the source published anything that day. |

Details: [SYNC_SCRIPTS.md](SYNC_SCRIPTS.md), [GITHUB_ACTIONS.md](GITHUB_ACTIONS.md).

## 2. Press releases (DIPR)

DIPR's API gives each release a title such as `DIPR-P.R.No.1235 - Water Resources Dept Press Release - Date-15.12.2026` and a PDF link. Nothing else is structured, so the site reads the rest from the title ([`web/src/lib/pressReleaseNameParser.ts`](../web/src/lib/pressReleaseNameParser.ts)):

- **Release number, type and topic:** the `P.R.No.` prefix, the date and language suffixes and known types (for example "Hon'ble CM Press Release") are removed; what is left is split into a department part and a topic.
- **Department:** the part ending in "Dept" or "Department" is matched to the tn.gov.in department list by closest spelling (a similarity of at least 0.55).
- **Minister,** tried in this order:
  1. a release by or about the Chief Minister ("Hon'ble CM") goes to the Chief Minister;
  2. the minister tn.gov.in lists for the matched department;
  3. a minister whose portfolios match the department;
  4. a "Minister for …" phrase in the title, matched to portfolios;
  5. a designation hint in the title.
- Each match is recorded as **high, medium or low confidence**. Releases with no match keep no minister.

**Limits:** a release about several departments goes to the first one named. A title that names no department or minister isn't linked to anyone.

## 3. Photo releases (tn.gov.in)

tn.gov.in publishes images with a caption-like title. At sync time ([`TN-GOV-Press-Release/tn_gov_press_release_parse_titles.py`](../TN-GOV-Press-Release/tn_gov_press_release_parse_titles.py)) the title is read for:

- the **minister** named (the Chief Minister when the title is about the CM), with a portfolio phrase used to find the **department**;
- **tags** found by keywords: CM visit, review meeting, inspection, budget, tribute, postings, portfolio change, other.

Each match has a confidence level. The `district_id` field exists but is empty in every release so far.

## 4. Linking pages

| Link | How |
|---|---|
| **Minister ↔ press and photo releases** | The minister match above (`minister_id`). |
| **Minister ↔ DVAC cases** | Not by name. The accused official's post in the title points to a department (see section 5), which is matched to the minister's portfolios. These are cases **in the minister's departments, never cases against the minister**. |
| **District ↔ releases and cases** | A release is linked to a district when its title names the district as a whole word, or one of its other spellings (Trichy for Tiruchirappalli, Tuticorin for Thoothukudi, Nilgiris or Ooty for The Nilgiris; [`web/src/lib/districtMatcher.ts`](../web/src/lib/districtMatcher.ts)). A title naming a place inside a district but not the district isn't linked. A district page shows the 12 latest matches and the total. |
| **Constituency ↔ MLA ↔ district** | Seat numbers join the election results, the district list and the map. The member is the latest election winner. |

## 5. DVAC tracker

DVAC publishes a PDF and a one-line title per case, for example:

> V&AC - Press Release-147 - Trapped and arrested, Tr.Subramani, Assistant Engineer, TANGEDCO, O&M, Keelanur, Thiruvallur District for demand and acceptance of bribe Rs.20,000/- …

Everything in the tracker is read from these titles ([`web/src/lib/dvacParse.ts`](../web/src/lib/dvacParse.ts), [`dvacTracker.ts`](../web/src/lib/dvacTracker.ts)):

| Figure | Rule |
|---|---|
| **Kind of release** | "judgement", "sentenced" or "convicted" → judgement; "trapped" or "trap" → trap case; "performance" → report; "surprise check", "search", "raid" or "disproportionate" → search; otherwise other. Checked in that order. |
| **Bribe** (trap cases) | The first rupee amount within 40 characters after the word "bribe". |
| **Sentence and fine** (judgements) | The longest "N years" in the title, and the first amount after "fine". |
| **District** | The name before the word "District" if it is a known district, else the only district named. If Chennai and another district are both named, Chennai is dropped, because it is often where the special court sits. If it is still unclear, the district is left blank. |
| **Department** | From the accused official's post, using a fixed list: a Village Administrative Officer or Tahsildar → Revenue, a lineman or TANGEDCO → Energy, a sub-registrar → Registration, and so on ([`ministerPages.ts`](../web/src/lib/ministerPages.ts)). An unknown post leaves the department blank. |
| **Typical bribe, typical sentence** | Medians over the cases where the amount or term could be read. |

**Read this before quoting the tracker:**

- A **trap case is an arrest on an allegation, not a conviction**. Only judgements are convictions.
- Trap cases aren't linked to judgements: this year's judgements are mostly for traps from years before these records begin.
- Counts cover the releases DVAC has published since the records begin (May 2026), not all of DVAC's work.
- A title with an unusual wording may be put under "other", or lose its amount or district. Totals count only the cases where a figure could be read; the tracker says how many those are.

## 6. Election results

| Figure | Rule |
|---|---|
| **Winner and runner-up** | The two candidates with the most votes in the final round of the ECI round-wise results. The "Total" row isn't a candidate. |
| **Margin** | Winner's votes minus the runner-up's. |
| **Margin %** and **vote share** | Divided by the total votes in ECI's "Total" row, which includes NOTA. |
| **Bye-elections** | For seats with a bye-election (AC 35 and AC 101, October 2026), the bye-election result is shown as the current one, next to the May result. |
| **Booth results (Form 20)** | Read from the CEO Tamil Nadu Form 20 PDFs. The parser uses the vote totals to line up each row's columns, and every text-based PDF was checked against the official count. Seats 151–159 were published as scanned images and were read with OCR; booths whose numbers didn't add up were left out, so those seats may miss a few booths. |
| **2021 to 2026** | 2021 winners, runners-up and turnout come from Wikipedia's results table, because the ECI's 2021 result pages are offline. Margins are recalculated from the votes: six seats' printed margins didn't match, and Dindigul's winning vote was corrected from the seat's own article. Change is in percentage points of vote share, between the two general elections (not bye-elections). Parties are by the symbol contested on, so allies on the DMK symbol count as DMK. Only the top two of 2021 are known. |
| **Source note** | Round-wise counts come from the ECI results site as archived by the Internet Archive (each seat's record keeps its archive link). |

## 7. People and places

- **Ministers:** the tn.gov.in council of ministers list. Portfolios come from Wikipedia's list wherever the minister's name matches one there, otherwise from the tn.gov.in text. **"Minister" on an MLA page** comes from the Assembly list.
- **MLAs:** the winners of the May 2026 election, replaced by the October 2026 bye-election winners, from ECI results. Names are put in one style, initials first ("VIGNESH K" becomes "K. Vignesh"). Ministers are matched to their seats by name. Vacant seats are listed by hand in `TN-Constituencies/vacancies.csv` from news reports and Wikipedia, and compared every morning with Wikipedia's [members table](https://en.wikipedia.org/wiki/17th_Tamil_Nadu_Assembly) (`check_wikipedia.py`), which opens an issue when something differs. Districts come from the same table. Phone numbers, addresses and photos from the Assembly website were removed in December 2026, because its terms ask for permission first.
- **Districts:** tn.gov.in district profiles (population and area as tn.gov.in states them). Maps use public boundary files; see [DATA_LICENSE.md](DATA_LICENSE.md#map-boundaries).
- **Weather** on the district map is a live Open-Meteo forecast, fetched by your browser.

## 8. TN in Numbers

The figures are the publishers' own: MoSPI (state accounts, prices, jobs, health, energy), the RBI (state finances) and the state Department of Economics and Statistics (district income and inflation). The site picks series and converts units for display (for example ₹ crore to ₹ lakh crore). Growth rates are the publisher's own series, not calculated here. Each chart names its source, year and base year. Budget estimates (BE) and revised estimates (RE) are labelled as such and are not actual spending.

**Budget tab.** Department figures are the demands in the Tamil Nadu Appropriation (No. 3) Act, 2026, typed in from the scanned Act and checked to the rupee against its printed totals. They are gross, so they add up to slightly more than the total in the Citizen's Guide. Repayment of debt is left out of the list. Scheme amounts come from the Citizen's Guide; some are total costs, multi-year costs or loan targets rather than this year's spending, and are noted where the Guide says so. All are plans, not money spent.

**Changes by department** compare this year's revised budget with two earlier figures from the Finance Department's demand books: the 2025-26 revised estimate and the 2026-27 interim budget. The books are read by a script, and their figures for this year match the Act exactly. Amounts are gross and not adjusted for inflation.

**Budgets on minister pages** link each demand to the minister whose portfolios name it ([`ministerBudget.ts`](../web/src/lib/ministerBudget.ts)). The link is our reading of the portfolio list, not an official table. Where one demand covers several ministers' portfolios (for example youth welfare and sports), it is listed as shared and left out of the minister's total, because the Act gives no split. Debt charges and the demand for the Governor and Council of Ministers are not linked to anyone.

## 9. Preview images and share text

The images shown when a link is shared are drawn at build time from the same data: a seat's winner, party and margin; a district's population, seats, trap cases and releases naming it; a minister's photo and portfolios. They are as current as the last build. Party colours are the site's own and imply no endorsement.

## 10. Changes to this page

This page describes the code as of 16 Dec 2026. When a rule changes, update the section and the date. [PROJECT_REVIEW.md](PROJECT_REVIEW.md) is the change log.
