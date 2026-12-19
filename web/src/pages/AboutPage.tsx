import { Link } from "react-router-dom";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/** Files written by scripts/generate_rss.py and scripts/export_csv.py before the build. */
const RSS_FEEDS = [
  ["Press releases (DIPR)", "rss/dipr_press_releases.xml"],
  ["Photo releases (tn.gov.in)", "rss/gov_press_release_images.xml"],
  ["Vigilance releases (DVAC)", "rss/dvac_press_releases.xml"],
] as const;

const CSV_FILES = [
  ["Press releases", "csv/dipr_press_releases.csv"],
  ["Photo releases", "csv/gov_press_release_images.csv"],
  ["Vigilance releases", "csv/dvac_press_releases.csv"],
  ["Ministers", "csv/ministers.csv"],
  ["Districts", "csv/districts.csv"],
  ["Constituencies and MLAs", "csv/constituencies.csv"],
] as const;

function FileLinks({ files, download }: { files: typeof RSS_FEEDS | typeof CSV_FILES; download?: boolean }) {
  return (
    <ul className="space-y-1">
      {files.map(([label, path]) => (
        <li key={path}>
          <a
            href={`${import.meta.env.BASE_URL}${path}`}
            className="text-primary hover:underline"
            download={download}
          >
            {label}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function AboutPage() {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto pb-6">
        <div className="mx-auto w-full max-w-5xl">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>About TavekaGov</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm leading-relaxed text-muted-foreground">
                <p>
                  TavekaGov is an open-data dashboard for Tamil Nadu government publications and
                  directories. Data is synchronized from official sources such as{" "}
                  <a
                    href="https://dipr.tn.gov.in/"
                    className="text-primary hover:underline"
                    target="_blank"
                    rel="noreferrer"
                  >
                    DIPR
                  </a>{" "}
                  and{" "}
                  <a
                    href="https://www.tn.gov.in/"
                    className="text-primary hover:underline"
                    target="_blank"
                    rel="noreferrer"
                  >
                    tn.gov.in
                  </a>{" "}
                  into JSON files in this repository using Python sync scripts.
                </p>
                <p>
                  Data is refreshed every night at 11 pm IST, and the site has no server or database: pages
                  load their data when they open. Use <strong>Search</strong> (Ctrl+K) to look across every
                  dataset. See{" "}
                  <Link to="/data-freshness" className="text-primary hover:underline">
                    Data freshness
                  </Link>{" "}
                  for when each source was last checked and when it is checked next.
                </p>
                <p>
                  TavekaGov is independent and not affiliated with the Government of Tamil Nadu. Some figures,
                  such as the DVAC tracker's bribe amounts and districts, are read from release titles by this
                  project; a trap case is an arrest, not a conviction. Check important details on the official
                  source.
                </p>
                <p>
                  The site has no accounts, cookies or analytics. See the{" "}
                  <a
                    href="https://github.com/santhugituser/tavekagov/blob/main/docs/PRIVACY.md"
                    className="text-primary hover:underline"
                    target="_blank"
                    rel="noreferrer"
                  >
                    privacy page
                  </a>{" "}
                  and the{" "}
                  <a
                    href="https://github.com/santhugituser/tavekagov/blob/main/docs/METHODOLOGY.md"
                    className="text-primary hover:underline"
                    target="_blank"
                    rel="noreferrer"
                  >
                    methodology
                  </a>{" "}
                  for how figures are worked out.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Navigation</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <p>TN in Numbers — The state's economy, finances, prices, jobs, schools, health and energy</p>
                <p>People — Ministers and MLAs, each with their own page</p>
                <p>Places — Districts (map and profiles) and constituencies, each with their own page</p>
                <p>Election Results — 2026 Assembly and bye-election results, round by round and booth by booth</p>
                <p>News — All releases together, press releases, photo releases, and Vigilance (DVAC) releases with a tracker</p>
                <p>Search, Data freshness and About — the icons on the right of the menu</p>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Follow or download the data</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-6 text-sm text-muted-foreground sm:grid-cols-2">
                <div className="space-y-2">
                  <h3 className="font-medium text-foreground">RSS feeds</h3>
                  <p>The latest 50 releases. Copy a link into any feed reader.</p>
                  <FileLinks files={RSS_FEEDS} />
                </div>
                <div className="space-y-2">
                  <h3 className="font-medium text-foreground">CSV files</h3>
                  <p>Open in Excel, Google Sheets or any data tool.</p>
                  <FileLinks files={CSV_FILES} download />
                </div>
                <p className="sm:col-span-2">
                  Both are rebuilt every night. Please credit TavekaGov and the original source; some fields
                  have their own terms. See the{" "}
                  <a
                    href="https://github.com/santhugituser/tavekagov/blob/main/docs/DATA_LICENSE.md"
                    className="text-primary hover:underline"
                    target="_blank"
                    rel="noreferrer"
                  >
                    data licence
                  </a>
                  .
                </p>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Data sources</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                <p>Press releases — DIPR press release API (daily JSON)</p>
                <p>Photo releases — tn.gov.in press release images (daily JSON)</p>
                <p>Vigilance — dvac.tn.gov.in press releases (daily JSON)</p>
                <p>Ministers — tn.gov.in minister list; portfolios enriched from Wikipedia</p>
                <p>Vacant Assembly seats — news reports and Wikipedia</p>
                <p>Districts — tn.gov.in district profiles; map borders © OpenStreetMap contributors (ODbL)</p>
                <p>Constituencies and MLAs — ECI election results</p>
                <p>Election Results — ECI 2026 round-wise counts and Form 20 booth returns</p>
                <p>TN in Numbers — MoSPI, the Reserve Bank of India and the state Department of Economics and Statistics</p>
                <p>Weather on the district map — Open-Meteo</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
