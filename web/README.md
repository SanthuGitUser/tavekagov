# TavekaGov site

The static site for TavekaGov, built with Vite and served from GitHub Pages. It reads the JSON that the sync scripts commit to this repository; there is no database or API server.

See also the root [README](../README.md) and [docs/DATA.md](../docs/DATA.md).

## Stack

- Vite 8, React 19, TypeScript, React Router
- Tailwind CSS v4 with shadcn-style components
- TanStack Table, d3 (maps and charts), MiniSearch (site search)
- vite-plugin-pwa (offline app shell)
- Vitest and oxlint
- Build only: `@resvg/resvg-js` and `@expo-google-fonts/inter` draw the link-preview images

## Pages

The menu ([`src/lib/navConfig.ts`](src/lib/navConfig.ts)) has five sections. Pages that share a section are switched with buttons above the page title ([`VariantSwitch`](src/components/layout/VariantSwitch.tsx)); a second row switches a page's views where it has them.

| Section | Route | Notes |
|---------|-------|-------|
| TN in Numbers | `/stats` | State and district statistics |
| People | `/ministers`, `/ministers/:minister` | Minister cards (click the portfolio count to list portfolios); a page per minister with their releases and DVAC cases in their departments |
| | `/mla`, `/mla/:seat` | MLA table with filters; a page per MLA |
| Places | `/districts`, `/districts/:slug` | Map with weather (Open-Meteo), tiles, a page per district |
| | `/constituencies`, `/constituencies/:seat` | A page per seat with results and a booth grid |
| Election Results | `/election-results` | Round-by-round results, margins, Form 20 |
| News | `/releases` | Press and photo releases in one feed (Both / Press / Photo filter) |
| | `/press-releases`, `/gov-press-releases` | Calendar, Department and Minister views (`?view=`) |
| | `/dvac-press-releases` | Releases, and the Tracker (`?view=tracker`): trap cases, bribes, judgements, map by district |

Also `/` (home), `/search`, `/data-freshness` and `/about`. `/government` redirects to `/ministers`; unknown URLs show a 404 page.

**Paused sections** (Dashboard, Departments, TVK manifesto, Finance, Government Orders, IAS transfers, Magazine) are listed in [`src/lib/pausedSections.ts`](src/lib/pausedSections.ts). They're hidden from the menu and search, and their URLs redirect home. Remove a path there to bring a section back.

Pages are code-split with `lazy()`; hovering a menu link preloads its code and data ([`src/lib/routePrefetch.ts`](src/lib/routePrefetch.ts)).

## Local development

```powershell
cd web
npm install
npm run dev
```

Set `VITE_BASE_PATH=/tavekagov/` in `web/.env.local` (see `.env.example`) to preview the GitHub Pages layout.

| Command | What it does |
|---------|--------------|
| `npm run dev` | Dev server |
| `npm run build` | Type-check and production build into `dist/` |
| `npm run preview` | Serve `dist/` |
| `npm run test` | Vitest (`npm run test:watch` to keep it running) |
| `npm run lint` | oxlint |
| `npm run size` | Checks bundle sizes against the budget in [`scripts/check-size.mjs`](scripts/check-size.mjs); CI fails over budget |
| `npm run analyze` | Build plus a bundle treemap at `dist/stats.html` |

On Windows, run the tests from `D:\...` with a capital drive letter: Vitest fails with a "reading config" error when the path starts with a lowercase `d:`.

## What the build adds

Vite plugins in [`build/`](build/) prepare data at build time:

| Plugin | Output |
|--------|--------|
| `runtimeData.ts` | The nightly data at fixed URLs under `data/`: daily feeds, home summary, search index (`searchIndexPlugin.ts`), district mentions (`districtMentions.ts`) and sync status. Fetched while the site runs, so a data-only deploy can update them ([docs/DATA.md](../docs/DATA.md#data-fetched-at-run-time)) |
| `dailyJsonBundlePlugin.ts` | Home page summary bundled for the first paint (`virtual:home-summary`) |
| `electionRoundsPlugin.ts` | One small round-wise chunk per seat (`virtual:election-rounds`) |
| `tnStatsPlugin.ts` (with `districtElections.ts`) | TN in Numbers data and per-district election summaries (`virtual:tn-stats`, `virtual:tn-stats-headline`, `virtual:tn-district-income`, `virtual:tn-district-elections`) |
| `pagePreviews.ts` + `previewImages.ts` | Link previews, see below |

### Link previews and sitemap

The site is a single-page app, so without help every URL would share one title and preview. After the build, `pagePreviews.ts` writes an `index.html` for each district, constituency, MLA and minister page and the main sections (554 pages). Each has its own title, description, canonical URL and Open Graph / Twitter tags. It also writes `sitemap.xml`.

`previewImages.ts` draws a 1200×630 PNG for each constituency (winner, party, margin; also used for its MLA), district (population, seats, trap cases, releases naming it) and minister (photo, portfolios): 307 images, about 18 MB, about a minute of build time. Minister photos are downloaded from tn.gov.in during the build, four at a time; a photo that can't be fetched is left off its card and the build carries on. Other pages use [`public/og-image.png`](public/og-image.png).

URLs end in `/` because GitHub Pages serves each folder's `index.html` there. Absolute URLs use `SITE_ORIGIN` (default `https://santhugituser.github.io`) plus the base path. These pages are left out of the offline cache. [`src/lib/pagePreviews.test.ts`](src/lib/pagePreviews.test.ts) checks that every page the app links to has a preview page.

Share buttons ([`src/components/shared/ShareButtons.tsx`](src/components/shared/ShareButtons.tsx)) on constituency, MLA and DVAC pages share these URLs, so WhatsApp and X show the page's own card.

## Deploy

[`.github/workflows/deploy-web.yml`](../.github/workflows/deploy-web.yml) builds with `VITE_BASE_PATH=/tavekagov/` and deploys `dist/` on every push to `main`. Use `/` for a user site at `username.github.io`. No secrets are needed.

GitHub Pages has no server-side routing: `public/404.html` saves the requested path and reloads the app, which restores it. Pages that have a preview `index.html` load directly.
