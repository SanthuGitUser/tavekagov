# Data licence and attribution

TavekaGov contains three kinds of material, and each has its own terms:

| What | Examples | Terms |
|---|---|---|
| **The code** | `web/`, the Python scripts, workflows | [MIT License](../LICENSE) |
| **TavekaGov's own data work** | The JSON and CSV structure, fields worked out by this project (departments, ministers, districts and DVAC figures read from titles, match confidence, links between pages), the tracker's totals, the RSS feeds, the preview-image designs, the docs | [Creative Commons Attribution 4.0 (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/) |
| **The source material** | Release titles and dates, election counts, directory entries, statistics, photos, PDFs and images | The original publisher's terms (see below). TavekaGov doesn't own it and can't license it to you. |

This page explains the terms as the project understands them. It is not legal advice; for anything important, read the source's own terms or ask a lawyer.

## Reusing TavekaGov's data

You may copy, share and adapt TavekaGov's own data work under CC BY 4.0, including commercially, **except for the material listed under [What CC BY doesn't cover](#what-cc-by-doesnt-cover)**, as long as you:

1. **credit TavekaGov** and link to the site or repository;
2. **say if you changed** the data;
3. **keep the source credits** for the underlying material (below).

### What CC BY doesn't cover

Some sources set terms that TavekaGov can't loosen. Data that comes from them keeps those terms, even in TavekaGov's files:

- **Booth-level results (Form 20)** from the Chief Electoral Officer, Tamil Nadu, and anything worked out from them: credit the source, and **no commercial use**.
- **Weather** from Open-Meteo's free service: **no commercial use** of the service.
- **District borders** from OpenStreetMap: ODbL, with credit and share-alike.
- **Text adapted from Wikipedia** (minister portfolios, vacancies, district lists, 2021 results): CC BY-SA, with credit and share-alike.

Suggested credit:

> Data: TavekaGov (https://santhugituser.github.io/tavekagov/), CC BY 4.0, compiled from official Tamil Nadu and Government of India sources.

For a figure the project worked out, such as a DVAC bribe total, also note that it was **read from press release titles** (see [METHODOLOGY.md](METHODOLOGY.md)), for example: *"Source: TavekaGov analysis of DVAC press releases."*

To cite TavekaGov in research, give the site URL, the date you accessed it and, for exact reproducibility, the git commit you used.

## Source material

| Source | Material | Notes |
|---|---|---|
| Directorate of Information and Public Relations, [dipr.tn.gov.in](https://dipr.tn.gov.in/) | Press release titles, dates, PDF links | PDFs are linked, not copied |
| Government of Tamil Nadu, [tn.gov.in](https://www.tn.gov.in/) | Photo releases, ministers, districts, departments, G.O.s | Images are linked from tn.gov.in, not copied |
| Directorate of Vigilance and Anti-Corruption, [dvac.tn.gov.in](https://www.dvac.tn.gov.in/) | Press release titles, PDF links | |
| Election Commission of India, [results.eci.gov.in](https://results.eci.gov.in/), via the [Internet Archive](https://web.archive.org/) | 2026 round-wise counts; MLA names and parties | |
| Chief Electoral Officer, Tamil Nadu, [elections.tn.gov.in](https://www.elections.tn.gov.in/) | Form 20 booth-level returns | Free to use with credit; **no commercial use** |
| Finance Department, Tamil Nadu, [financedept.tn.gov.in](https://financedept.tn.gov.in/en/) | State budget figures (Citizen's Guide, demand books, Appropriation Act) | Credit the department and the document |
| [MoSPI](https://www.mospi.gov.in/) eSankhyiki API, [RBI](https://www.rbi.org.in/), Department of Economics and Statistics, Tamil Nadu | Statistics | Credit the publisher and the publication or table |
| [Wikipedia](https://en.wikipedia.org/) | Minister portfolios; 2021 Assembly results; vacant seats; which district each seat is in | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/): credit Wikipedia, and share adaptations of these fields under the same licence |
| [Open-Meteo](https://open-meteo.com/) | Weather on the district map (fetched live, not stored) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); the free service is for non-commercial use |
| Tamil Digital Library, TVK manifesto | Paused sections | Their own terms |

**Government publications.** These are public information, and Indian copyright law allows several uses of government material without permission (for example, section 52 of the Copyright Act, 1957). That doesn't make every item free to reuse: the [Government Open Data License – India](https://www.data.gov.in/Godl) covers data published on data.gov.in, not automatically every state portal, and photographs may belong to their photographers. When in doubt, link to the official item rather than copying it, and credit the department that published it.

**Photos of people** (ministers) are shown from official sites to identify office holders. Don't use them to suggest that a person endorses anything.

## Map boundaries

| Map | Source | Licence |
|---|---|---|
| District boundaries | [OpenStreetMap](https://www.openstreetmap.org/copyright) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/): credit "© OpenStreetMap contributors". `TN-Map/tamil-nadu-districts.geojson` is itself under the ODbL, not CC BY |
| Assembly constituency boundaries | [DataMeet Community Maps](https://projects.datameet.org/maps/assembly-constituencies/) | [CC BY 2.5 India](https://creativecommons.org/licenses/by/2.5/in/) |

Boundaries are for display only. They aren't official survey boundaries and may not match the Survey of India's maps of India's external borders.

## No warranty

The data is provided as it is, without any guarantee that it is complete or correct. Check important figures against the official source. See [DISCLAIMER.md](DISCLAIMER.md).

## Asking for removal or correction

If you publish something used here and want it credited differently, corrected or removed, open an [issue](https://github.com/santhugituser/tavekagov/issues) or contact the maintainer through GitHub.
