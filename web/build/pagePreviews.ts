/**
 * After the build, writes an index.html for every page people link to (each district,
 * constituency, MLA and minister, and the main sections), each with its own title,
 * description and link-preview tags, plus sitemap.xml.
 *
 * The app is a single-page app, so without this every URL is the same HTML shell:
 * search engines see one title and WhatsApp / X previews look the same for every link.
 * The pages still load the app as before; only the <head> differs.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { Plugin } from "vite";

import { dvacDistrictIn, dvacKind, makeDistrictMatchers, rupees } from "../src/lib/dvacParse.ts";
import { partyCodeFromEciName } from "../src/lib/partyCodes.ts";
import { readPublicationFeeds } from "./dailyJsonBundlePlugin.ts";
import { findMentions } from "./districtMentions.ts";
import { fetchPhoto, mapLimit, renderCard, type Card } from "./previewImages.ts";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SITE_ORIGIN = process.env.SITE_ORIGIN ?? "https://santhugituser.github.io";
const SITE_NAME = "TavekaGov";
const DEFAULT_IMAGE = "og-image.png";

export type PagePreview = {
  /** Path without the base, e.g. "/districts/salem" ("" for the home page). */
  path: string;
  title: string;
  description: string;
  /** Absolute URL of a preview image; the site image when absent. */
  image?: string;
  /** A preview image to draw for this page, saved at `imageFile` (under the site). */
  card?: Card;
  imageFile?: string;
  /** Photo to fetch and put on the card (minister pages). */
  photoUrl?: string;
};

type Constituency = {
  ac_number: number;
  name: string;
  district: string | null;
  member_name: string;
  member_display_name: string | null;
  party: string | null;
  photo_url: string | null;
  reserved_category: string | null;
  is_minister: boolean;
};
type District = { name: string; population?: string; area_size?: string };
type Minister = {
  id: number;
  name: string;
  designation: string;
  portfolios?: string[];
  portfolio?: string;
  photo_url: string | null;
};

/** Same rule as districtSlug in src/lib/districtPages.ts. */
export function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Same rule as memberName in src/lib/seatPages.ts. */
export function memberName(seat: Pick<Constituency, "member_name" | "member_display_name">): string {
  const display = (seat.member_display_name ?? "").split("(")[0].trim();
  return display || seat.member_name;
}

/** Same rule as ministerDisplayName in src/lib/ministerPages.ts. */
export function ministerName(name: string): string {
  return name.replace(/^(Thiru|Tmt|Selvi|Dr)\.?\s+/i, "").trim() || name;
}

const titleCase = (s: string) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
const clean = (s: string) => s.replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

function readJson<T>(relative: string): T {
  return JSON.parse(readFileSync(path.join(REPO_ROOT, relative), "utf-8")) as T;
}

type ResultCandidate = { name: string; party: string; total: number };
type SeatResult = { ac_number: number; rounds: { round: number; candidates: ResultCandidate[] }[] };

const inr = new Intl.NumberFormat("en-IN");

/** Winner, party and margin of each seat; a bye-election replaces the general result. */
export function seatWinners(): Map<number, { winner: string; party: string; margin: string; election: string }> {
  const general = readJson<{ results: SeatResult[] }>("TN-Election-Results/manifests/tn_assembly_2026_final_round.json");
  const bye = readJson<{ election_label?: string; results: SeatResult[] }>(
    "TN-Election-Results/manifests/tn_assembly_2026_bye_final_round.json",
  );
  const out = new Map<number, { winner: string; party: string; margin: string; election: string }>();
  const add = (results: SeatResult[], election: string) => {
    for (const r of results) {
      const last = r.rounds.reduce((a, b) => (b.round > a.round ? b : a), r.rounds[0]);
      if (!last) continue;
      const total = last.candidates.find((c) => c.party === "Total")?.total ?? 0;
      const ranked = last.candidates
        .filter((c) => c.party !== "Total" && c.party !== "None of the Above")
        .sort((a, b) => b.total - a.total);
      const [first, second] = ranked;
      if (!first) continue;
      const lead = first.total - (second?.total ?? 0);
      const pct = total ? ` (${((lead / total) * 100).toFixed(1)}%)` : "";
      out.set(r.ac_number, {
        winner: titleCase(first.name.replace(/\s+/g, " ").trim()),
        party: partyCodeFromEciName(first.party),
        margin: `won by ${inr.format(lead)} votes${pct}`,
        election: election,
      });
    }
  };
  add(general.results, "2026");
  const byeMonth = /([A-Z][a-z]+ \d{4})/.exec(bye.election_label ?? "")?.[1];
  add(bye.results, byeMonth ? `${byeMonth} bye-election` : "Bye-election");
  return out;
}

const STATIC_PAGES: PagePreview[] = [
  {
    path: "",
    title: "TavekaGov: Tamil Nadu open data",
    description:
      "Tamil Nadu government press releases, DVAC vigilance cases, ministers, MLAs, districts and booth-level election results, updated nightly from official sources.",
  },
  { path: "/stats", title: "Tamil Nadu in numbers", description: "Tamil Nadu's economy, districts, state finances, prices, jobs, schools, health and energy, from MoSPI, the RBI and the state DES." },
  { path: "/ministers", title: "Tamil Nadu council of ministers", description: "Every Tamil Nadu minister with their portfolios, press releases and the DVAC cases in their departments." },
  { path: "/mla", title: "Tamil Nadu MLAs: assets, cases and education", description: "All 234 Tamil Nadu MLAs with declared assets, liabilities, criminal cases and education." },
  { path: "/districts", title: "Tamil Nadu districts", description: "Profiles of Tamil Nadu's districts: population, economy, constituencies, MLAs and the news that names them." },
  { path: "/constituencies", title: "Tamil Nadu assembly constituencies", description: "All 234 Tamil Nadu assembly constituencies with their MLA, party and election results." },
  { path: "/releases", title: "Tamil Nadu government press and photo releases", description: "DIPR press releases and tn.gov.in photo releases together, day by day, searchable by department and minister." },
  { path: "/press-releases", title: "Tamil Nadu DIPR press releases", description: "Every DIPR press release, by date, department and minister." },
  { path: "/gov-press-releases", title: "Tamil Nadu photo releases", description: "tn.gov.in photo press releases, by date, department and minister." },
  { path: "/dvac-press-releases", title: "Tamil Nadu DVAC vigilance cases", description: "Directorate of Vigilance and Anti-Corruption press releases: trap cases, judgements and searches." },
  { path: "/dvac-press-releases?view=tracker", title: "DVAC tracker: bribery trap cases in Tamil Nadu", description: "Trap cases, bribe amounts and judgements by month, district and department, read from DVAC press releases." },
  { path: "/election-results", title: "Tamil Nadu 2026 assembly election results", description: "Round-by-round counting and booth-level Form 20 results for all 234 Tamil Nadu constituencies." },
  { path: "/data-freshness", title: "Data freshness", description: "When each TavekaGov source was last checked, how often it updates, and when it is checked next." },
  { path: "/about", title: "About TavekaGov", description: "What TavekaGov is, where its data comes from and how it is updated." },
];

/** Every page with its preview, from the manifests the app is built from. */
export function buildPagePreviews(): PagePreview[] {
  const seats = readJson<{ constituencies: Constituency[] }>("TN-Constituencies/manifests/tn_constituencies.json").constituencies;
  const districts = readJson<{ districts: District[] }>("TN-GOV_Districts/manifests/tn_districts.json").districts;
  const ministers = readJson<{ ministers: Minister[] }>("TN-GOV_Council-Of-Ministers/manifests/tn_ministers.json").ministers;

  const pages: PagePreview[] = STATIC_PAGES.filter((p) => !p.path.includes("?"));

  const winners = seatWinners();
  const feeds = readPublicationFeeds(() => {});
  const matchers = makeDistrictMatchers(districts.map((d) => d.name));
  const traps = new Map<string, { cases: number; bribes: number }>();
  for (const item of feeds.dvac.all) {
    if (dvacKind(item.title) !== "trap") continue;
    const district = dvacDistrictIn(item.title, matchers);
    if (!district) continue;
    const t = traps.get(district) ?? { cases: 0, bribes: 0 };
    t.cases += 1;
    t.bribes += rupees(/bribe[^R]{0,40}(Rs\.?\s*[\d,]+)/i.exec(item.title)?.[1] ?? "") ?? 0;
    traps.set(district, t);
  }
  const mentions = findMentions(
    districts.map((d) => d.name),
    { dipr: feeds.dipr.all, gov: feeds.gov.all, dvac: feeds.dvac.all },
  );

  for (const d of districts) {
    const count = seats.filter((s) => s.district === d.name).length;
    const facts = [
      d.population ? `population ${clean(d.population)}` : null,
      count ? `${count} assembly constituencies` : null,
    ].filter(Boolean);
    pages.push({
      path: `/districts/${slug(d.name)}`,
      title: `${d.name} district, Tamil Nadu`,
      description: `${d.name} district${facts.length ? `: ${facts.join(", ")}` : ""}. Its MLAs, election results, economy and the latest press releases and DVAC cases that name it.`,
      imageFile: `og/district/${slug(d.name)}.png`,
      card: {
        kind: "district",
        kicker: "Tamil Nadu district",
        title: d.name,
        stats: [
          d.population ? { label: "population", value: clean(d.population) } : null,
          { label: "assembly constituencies", value: String(count) },
          { label: "DVAC trap cases in 2026", value: String(traps.get(d.name)?.cases ?? 0) },
          { label: "releases name the district", value: inr.format(mentions[d.name]?.total ?? 0) },
        ].filter((x): x is { label: string; value: string } => x !== null),
      },
    });
  }

  for (const s of seats) {
    const seatName = titleCase(s.name);
    const mla = memberName(s);
    const reserved = s.reserved_category ? ` (${s.reserved_category})` : "";
    const result = winners.get(s.ac_number);
    const imageFile = result ? `og/seat/${s.ac_number}.png` : undefined;
    const card: Card | undefined = result
      ? {
          kind: "seat",
          kicker: `AC ${s.ac_number}${s.district ? ` · ${s.district} district` : ""}`,
          title: `${seatName}${reserved}`,
          ...result,
        }
      : undefined;
    pages.push({
      path: `/constituencies/${s.ac_number}-${slug(s.name)}`,
      title: `${seatName}${reserved} constituency${s.district ? `, ${s.district}` : ""}: MLA and 2026 results`,
      description: `${seatName} (AC ${s.ac_number}${s.district ? `, ${s.district} district` : ""}): MLA ${mla}${s.party ? ` (${s.party})` : ""}${result ? `, ${result.margin}` : ""}. 2026 round-by-round and booth-level results.`,
      card,
      imageFile,
    });
    pages.push({
      path: `/mla/${s.ac_number}-${slug(mla)}`,
      title: `${mla}, MLA for ${seatName}`,
      description: `${mla}${s.party ? ` (${s.party})` : ""}, MLA for ${seatName}${s.district ? ` in ${s.district} district` : ""}${s.is_minister ? ", a minister" : ""}: declared assets, liabilities, criminal cases and education.`,
      card,
      imageFile,
    });
  }

  for (const m of ministers) {
    const name = ministerName(m.name);
    const designation = clean(m.designation);
    const portfolios = (m.portfolios ?? []).map(clean).filter(Boolean);
    pages.push({
      path: `/ministers/${m.id}-${slug(name)}`,
      title: `${name}, ${designation}`,
      description: `${name}, ${designation}, Tamil Nadu.${portfolios.length ? ` Portfolios: ${portfolios.slice(0, 4).join(", ")}${portfolios.length > 4 ? " and more" : ""}.` : ""} Their press releases, photo releases and the DVAC cases in their departments.`,
      imageFile: `og/minister/${m.id}.png`,
      photoUrl: m.photo_url ?? undefined,
      card: {
        kind: "minister",
        kicker: /chief minister/i.test(designation) ? "Chief Minister of Tamil Nadu" : "Tamil Nadu minister",
        title: name,
        subtitle: designation,
        portfolios,
      },
    });
  }

  return pages;
}

/** The page's public URL. GitHub Pages serves a folder's index.html at its "/" URL. */
export function pageUrl(page: Pick<PagePreview, "path">, siteUrl: string): string {
  const rel = page.path.replace(/^\//, "");
  return rel ? `${siteUrl}${rel}/` : siteUrl;
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The built index.html with this page's title, description, canonical URL and preview tags. */
export function renderPage(shell: string, page: PagePreview, siteUrl: string): string {
  const url = pageUrl(page, siteUrl);
  const image = page.image ?? `${siteUrl}${page.imageFile ?? DEFAULT_IMAGE}`;
  const title = page.path ? `${page.title} | ${SITE_NAME}` : page.title;
  const t = escapeHtml(title);
  const d = escapeHtml(page.description);
  const head = [
    `<title>${t}</title>`,
    `<meta name="description" content="${d}" />`,
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:title" content="${t}" />`,
    `<meta property="og:description" content="${d}" />`,
    `<meta property="og:url" content="${escapeHtml(url)}" />`,
    `<meta property="og:image" content="${escapeHtml(image)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:title" content="${t}" />`,
    `<meta name="twitter:description" content="${d}" />`,
    `<meta name="twitter:image" content="${escapeHtml(image)}" />`,
  ].join("\n    ");

  const stripped = shell
    .replace(/<title>[\s\S]*?<\/title>\s*/i, "")
    .replace(/<meta\s+name="description"[\s\S]*?\/>\s*/i, "")
    .replace(/<meta\s+(property="og:[a-z_]+"|name="twitter:[a-z_]+")[\s\S]*?\/>\s*/gi, "")
    .replace(/<link\s+rel="canonical"[\s\S]*?\/>\s*/i, "");
  // Text for crawlers that don't run scripts; the app replaces #root's contents.
  const fallback = `<noscript><h1>${t}</h1><p>${d}</p></noscript>`;
  return stripped
    .replace(/<\/head>/i, `    ${head}\n  </head>`)
    .replace(/<body([^>]*)>/i, `<body$1>\n    ${fallback}`);
}

export function renderSitemap(pages: PagePreview[], siteUrl: string, lastmod: string): string {
  const urls = pages
    .map((p) => `  <url><loc>${escapeHtml(pageUrl(p, siteUrl))}</loc><lastmod>${lastmod}</lastmod></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** Draws each page's card once (an MLA shares its seat's image) into outDir. */
export async function writePreviewImages(pages: PagePreview[], outDir: string): Promise<void> {
  const started = Date.now();
  const cards = new Map<string, PagePreview>();
  for (const p of pages) if (p.card && p.imageFile && !cards.has(p.imageFile)) cards.set(p.imageFile, p);
  const photos = await mapLimit([...cards.values()], 4, (p) => fetchPhoto(p.photoUrl));
  let i = 0;
  let missingPhotos = 0;
  for (const [file, p] of cards) {
    const photo = photos[i++];
    if (p.photoUrl && !photo) missingPhotos += 1;
    const card = p.card!.kind === "minister" ? { ...p.card!, photo } : p.card!;
    const target = path.join(outDir, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, renderCard(card));
  }
  const note = missingPhotos ? `, ${missingPhotos} photo(s) could not be fetched` : "";
  console.log(`page-previews: ${cards.size} preview images in ${((Date.now() - started) / 1000).toFixed(1)}s${note}`);
}

export function pagePreviewsPlugin(): Plugin {
  let base = "/";
  let outDir = "dist";
  return {
    name: "page-previews",
    apply: "build",
    configResolved(config) {
      base = config.base.endsWith("/") ? config.base : `${config.base}/`;
      outDir = path.resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      const siteUrl = `${SITE_ORIGIN}${base}`;
      const shell = readFileSync(path.join(outDir, "index.html"), "utf-8");
      const pages = buildPagePreviews();
      await writePreviewImages(pages, outDir);
      for (const page of pages) {
        const dir = path.join(outDir, page.path);
        mkdirSync(dir, { recursive: true });
        writeFileSync(path.join(dir, "index.html"), renderPage(shell, page, siteUrl));
      }
      const lastmod = new Date().toISOString().slice(0, 10);
      writeFileSync(path.join(outDir, "sitemap.xml"), renderSitemap(pages, siteUrl, lastmod));
    },
  };
}
