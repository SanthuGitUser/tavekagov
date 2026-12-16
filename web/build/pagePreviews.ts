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
    });
  }

  for (const s of seats) {
    const seatName = titleCase(s.name);
    const mla = memberName(s);
    const reserved = s.reserved_category ? ` (${s.reserved_category})` : "";
    pages.push({
      path: `/constituencies/${s.ac_number}-${slug(s.name)}`,
      title: `${seatName}${reserved} constituency${s.district ? `, ${s.district}` : ""}: MLA and 2026 results`,
      description: `${seatName} (AC ${s.ac_number}${s.district ? `, ${s.district} district` : ""}): MLA ${mla}${s.party ? ` (${s.party})` : ""}, 2026 round-by-round and booth-level results.`,
      image: s.photo_url ?? undefined,
    });
    pages.push({
      path: `/mla/${s.ac_number}-${slug(mla)}`,
      title: `${mla}, MLA for ${seatName}`,
      description: `${mla}${s.party ? ` (${s.party})` : ""}, MLA for ${seatName}${s.district ? ` in ${s.district} district` : ""}${s.is_minister ? ", a minister" : ""}: declared assets, liabilities, criminal cases and education.`,
      image: s.photo_url ?? undefined,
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
      image: m.photo_url ?? undefined,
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
  const image = page.image ?? `${siteUrl}${DEFAULT_IMAGE}`;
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
    `<meta name="twitter:card" content="${page.image ? "summary" : "summary_large_image"}" />`,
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
    closeBundle() {
      const siteUrl = `${SITE_ORIGIN}${base}`;
      const shell = readFileSync(path.join(outDir, "index.html"), "utf-8");
      const pages = buildPagePreviews();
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
