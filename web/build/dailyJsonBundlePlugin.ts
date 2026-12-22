import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { Plugin } from "vite";

const DAILY_FILE_RE = /^\d{4}-\d{2}-\d{2}\.json$/;

const HOME_SUMMARY_ID = "virtual:home-summary";
const DIPR_PDF_BASE = "https://dipr.tn.gov.in/dipr_api/v1";

export type SummaryItem = { title: string; date: string; href: string; image?: string; tag?: string };
/** Breaks ties between items of the same day: higher is newer (e.g. the DIPR release id). */
type Ranked = SummaryItem & { rank?: number };
type FeedSummary = { total: number; days: number; latestDate: string; firstDate: string; latest: SummaryItem[] };
/** Every item of a feed, newest first, plus its summary. */
type FeedItems = { summary: FeedSummary; all: SummaryItem[] };

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function readDaily(folder: string, watch: (file: string) => void): { date: string; file: Record<string, unknown> }[] {
  const dir = path.join(REPO_ROOT, folder);
  return readdirSync(dir)
    .filter((name) => DAILY_FILE_RE.test(name))
    .sort()
    .map((name) => {
      const file = path.join(dir, name);
      watch(file);
      return { date: name.slice(0, 10), file: JSON.parse(readFileSync(file, "utf-8")) as Record<string, unknown> };
    });
}

function summarise(
  files: { date: string; file: Record<string, unknown> }[],
  items: (file: Record<string, unknown>) => unknown[],
  toItem: (raw: Record<string, unknown>) => Ranked | null,
  keyOf: (item: SummaryItem) => string,
): FeedItems {
  const seen = new Map<string, Ranked>();
  const days = new Set<string>();
  for (const { file } of files) {
    for (const raw of items(file)) {
      if (!raw || typeof raw !== "object") continue;
      const item = toItem(raw as Record<string, unknown>);
      if (!item) continue;
      seen.set(keyOf(item), item);
      if (item.date) days.add(item.date);
    }
  }
  // Newest first; within a day, by rank, then later in the source files first.
  const all = [...seen.values()]
    .map((item, index) => ({ item, index }))
    .sort(
      (a, b) =>
        b.item.date.localeCompare(a.item.date) ||
        (b.item.rank ?? 0) - (a.item.rank ?? 0) ||
        b.index - a.index,
    )
    .map(({ item }) => {
      const { rank: _rank, ...rest } = item;
      return rest;
    });
  const dates = [...days].sort();
  return {
    all,
    summary: {
      total: all.length,
      days: dates.length,
      latestDate: dates.at(-1) ?? "",
      firstDate: dates[0] ?? "",
      latest: all.slice(0, 5),
    },
  };
}

const str = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** All items of the three publication feeds (DIPR, tn.gov.in images, DVAC), newest first. */
export function readPublicationFeeds(watch: (file: string) => void): {
  dipr: FeedItems;
  gov: FeedItems;
  dvac: FeedItems;
} {
  const dipr = summarise(
    readDaily("TN-DIPR-Press-Release/Response-JSON", watch),
    (file) => ((file.response as { data?: unknown[] } | undefined)?.data ?? []),
    (raw) => {
      const fileName = str(raw.press_file_name);
      const title = str(raw.press_name).replace(/\.pdf$/i, "");
      if (!title) return null;
      return {
        title,
        rank: typeof raw.id === "number" ? raw.id : Number(raw.id) || 0,
        date: str(raw.pr_date),
        href: /^https?:/i.test(fileName) ? fileName : fileName ? `${DIPR_PDF_BASE}/${fileName.replace(/^\//, "")}` : "",
      };
    },
    (item) => item.href || item.title,
  );
  const gov = summarise(
    readDaily("TN-GOV-Press-Release/Response-JSON", watch),
    (file) => (file.releases as unknown[]) ?? [],
    (raw) => {
      const title = str(raw.title);
      if (!title) return null;
      return {
        title,
        date: str(raw.release_date),
        href: str(raw.image_url),
        image: str(raw.image_url),
        tag: str(raw.department_name) || undefined,
      };
    },
    (item) => item.href || item.title,
  );
  const dvac = summarise(
    readDaily("TN-DVAC-Press-Release/Response-JSON", watch),
    (file) => (file.releases as unknown[]) ?? [],
    (raw) => {
      const title = str(raw.title);
      if (!title) return null;
      return { title, date: str(raw.release_date), href: str(raw.pdf_url) };
    },
    (item) => item.href || item.title,
  );
  return { dipr, gov, dvac };
}

/**
 * `import summary from "virtual:home-summary"`: totals and the latest few items per
 * feed, worked out at build time (a few KB), so the home page needn't load any feed.
 * The page shows it at once, then swaps in data/home-summary.json (build/runtimeData.ts),
 * which a data-only deploy keeps current.
 */
export function homeSummaryPlugin(): Plugin {
  return {
    name: "home-summary",
    resolveId(id) {
      return id === HOME_SUMMARY_ID ? `\0${HOME_SUMMARY_ID}` : null;
    },
    load(id) {
      if (id !== `\0${HOME_SUMMARY_ID}`) return null;
      const watch = (file: string) => this.addWatchFile(file);
      const { dipr, gov, dvac } = readPublicationFeeds(watch);
      return `export default ${JSON.stringify({ dipr: dipr.summary, gov: gov.summary, dvac: dvac.summary })};`;
    },
  };
}
