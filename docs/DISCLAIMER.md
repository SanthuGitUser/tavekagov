# Disclaimer

Please read this before using TavekaGov data, code, or the hosted dashboard.

## Not an official government website

**TavekaGov is an independent open-data project.** It is **not** affiliated with, endorsed by, or operated by:

- The Government of Tamil Nadu
- The Department of Public Relations (DIPR)
- Any Tamil Nadu government department or agency

Official information remains on the source portals linked in the [About page](https://santhugituser.github.io/tavekagov/) and in the root [README](../README.md).

## Data accuracy and completeness

- Data is collected by automated scripts from public websites and APIs.
- Records may be **incomplete, delayed, incorrectly parsed, or outdated**.
- Empty daily JSON files can occur when a source publishes nothing for that date or when the scraper fails silently.
- Always verify important information on the **original official source** before relying on it for legal, administrative, or news purposes.

## Copyright and usage of content

- Press release PDFs, G.O. documents, images, and other materials belong to their respective publishers (typically Tamil Nadu government bodies or third parties).
- This project **republishes metadata and links** (and in some cases cached JSON fields) for transparency and research.
- You are responsible for complying with applicable **copyright, attribution, and government publication policies** when downloading or reusing content.
- Tamil Arasu magazine PDFs are hosted by the [Tamil Virtual Academy Digital Library](https://tamildigitallibrary.in/).

## Figures read from titles

How each figure is worked out is in [METHODOLOGY.md](METHODOLOGY.md); reuse terms are in [DATA_LICENSE.md](DATA_LICENSE.md).


Some figures are worked out by this project, not published by the government:

- **DVAC tracker:** the kind of case, bribe amount, district and department are read from each press release title. A trap case is an **arrest, not a conviction**; only judgements are convictions. A department is judged from the accused official's post and is never a case against a minister.
- **Links between pages:** releases are matched to ministers and districts by name, so a few may be missed or matched wrongly.
- **Preview images** show the winner and margin from the official round-wise results; check the ECI source for anything formal.

## News feed (paused)

The NewsData.io news feed (`TN-News/`) is no longer shown on the site. If it is turned back on, it is third-party content, not official government communication, and subject to NewsData.io's terms.

## No warranty

This software and data are provided **"as is"** without warranty of any kind. See the [LICENSE](../LICENSE) for full terms.

## Scraping and rate limits

Sync scripts access public endpoints respectfully (delays between requests, daily schedules). If you run scripts yourself:

- Do not overload source servers
- Respect robots.txt and site terms where applicable
- Use your own API keys for NewsData.io (only needed with `-IncludePaused`)

## Contact

For corrections to data parsing or source links, open a GitHub Issue in this repository.
