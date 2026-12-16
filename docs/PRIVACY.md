# Privacy

TavekaGov is a static website. It has no accounts, no sign-in, no forms, no cookies, no analytics and no advertising. This page lists everything the site stores or sends when you use it.

Last updated: 16 December 2026.

## What the site keeps in your browser

| What | Where | Why | How long |
|---|---|---|---|
| Your light or dark theme choice (`tavekagov-theme`) | `localStorage` | So the site opens in the theme you picked | Until you clear site data |
| Weather for the district map (`tn-district-weather-v2`) | `sessionStorage` | So the map doesn't fetch the forecast again on every page | Until you close the tab |
| The page you asked for (`gh-pages-redirect`) | `sessionStorage` | Opening a deep link reloads the site once; this remembers where to take you | Removed straight away |
| The site's code and the data you have viewed | Service worker cache | So the site loads quickly and works offline | Up to 30 days, or until you clear site data |

None of this leaves your device or identifies you. Clearing your browser's data for the site removes all of it.

## Who receives requests from your browser

Your browser sends a request, which includes your IP address and browser details, to:

- **GitHub Pages**, which hosts the site. GitHub may log these requests; see the [GitHub Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). TavekaGov can't see these logs.
- **Open-Meteo** (`api.open-meteo.com`, `air-quality-api.open-meteo.com`), for the weather on district pages and the district map. The request contains the coordinates of Tamil Nadu's districts, **not your location**: the site never asks for your location. See the [Open-Meteo terms](https://open-meteo.com/en/terms).
- **Government websites** whose images appear on the site: tn.gov.in and cms.tn.gov.in (photo releases, minister and district photos) and assembly.tn.gov.in (MLA photos). Their own policies apply.
- **Any site you open from a link**, such as a press release PDF on dipr.tn.gov.in or dvac.tn.gov.in.

## Share buttons

The WhatsApp and X buttons are plain links. Nothing is sent to WhatsApp or X until you click one, and then it opens their site with the text filled in; their privacy policies apply from there. "Copy link" only writes the page address to your clipboard.

## People named in the data

The site republishes public records about public office holders and official proceedings: ministers, MLAs (including their sworn affidavit declarations as summarised by myneta.info) and officials named in DVAC press releases. Everything comes from official or public sources and is linked to them. An arrest reported by DVAC is an allegation, not a conviction; see [METHODOLOGY.md](METHODOLOGY.md#5-dvac-tracker).

If you are named and something is wrong, out of date or should no longer be shown, open an [issue](https://github.com/santhugituser/tavekagov/issues) or contact the maintainer through GitHub. Please don't post sensitive details in a public issue: ask for a private contact first.

## Changes

If the site starts collecting anything new (for example a privacy-friendly visitor counter), this page will be updated **before** it is turned on, with what is collected and who processes it. Past versions are in this file's git history.

## Contact

Open an issue in the [repository](https://github.com/santhugituser/tavekagov/issues), or for a private matter use the contact options on the maintainer's GitHub profile.
