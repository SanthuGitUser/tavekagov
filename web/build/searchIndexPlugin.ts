import type { Plugin } from "vite";

import type { SearchDocument } from "../src/lib/siteSearchOptions.ts";
import { readPublicationFeeds, type SummaryItem } from "./dailyJsonBundlePlugin.ts";

const ID = "virtual:search-index";

function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return y && m && d ? `${d}-${m}-${y}` : iso;
}

/** Search documents for every DIPR release, tn.gov.in image and DVAC release. */
export function publicationSearchDocuments(feeds: Record<"dipr" | "gov" | "dvac", SummaryItem[]>): SearchDocument[] {
  const docs: SearchDocument[] = [];
  const add = (source: string, dataset: string, items: SummaryItem[], fallback: string) =>
    items.forEach((item, n) =>
      docs.push({
        id: `${source}-${n}`,
        title: item.title,
        subtitle: [item.tag, formatDate(item.date)].filter(Boolean).join(" · "),
        href: item.href || fallback,
        dataset,
      }),
    );
  add("dipr", "DIPR Press Releases", feeds.dipr, "/press-releases");
  add("gov", "Press Release Images", feeds.gov, "/gov-press-releases");
  add("dvac", "DVAC Press Releases", feeds.dvac, "/dvac-press-releases");
  return docs;
}

/**
 * `import { loadSearchDocuments } from "virtual:search-index"`: the search documents
 * of all press releases, made at build time and emitted as one JSON asset that is
 * fetched when search opens, so search needn't download the whole feeds. Shipping
 * the documents rather than a serialized MiniSearch index is 2.5x smaller gzipped;
 * indexing them in the browser takes a few tens of milliseconds.
 */
export function searchIndexPlugin(): Plugin {
  let isBuild = false;
  return {
    name: "search-index",
    configResolved(config) {
      isBuild = config.command === "build";
    },
    resolveId(id) {
      return id === ID ? `\0${ID}` : null;
    },
    load(id) {
      if (id !== `\0${ID}`) return null;
      const { dipr, gov, dvac } = readPublicationFeeds((file) => this.addWatchFile(file));
      const json = JSON.stringify(publicationSearchDocuments({ dipr: dipr.all, gov: gov.all, dvac: dvac.all }));
      if (!isBuild) return `export async function loadSearchDocuments() { return ${json}; }`;
      const referenceId = this.emitFile({ type: "asset", name: "search-index.json", source: json });
      return `export async function loadSearchDocuments() {
  const response = await fetch(import.meta.ROLLUP_FILE_URL_${referenceId});
  if (!response.ok) throw new Error("Failed to load the search index (" + response.status + ")");
  return response.json();
}`;
    },
  };
}
