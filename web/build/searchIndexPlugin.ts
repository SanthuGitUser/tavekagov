import type { SearchDocument } from "../src/lib/siteSearchOptions.ts";
import type { SummaryItem } from "./dailyJsonBundlePlugin.ts";

function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return y && m && d ? `${d}-${m}-${y}` : iso;
}

/**
 * Search documents for every DIPR release, tn.gov.in image and DVAC release, published
 * as data/search-index.json (build/runtimeData.ts) and fetched when search opens.
 * Shipping the documents rather than a serialized MiniSearch index is 2.5x smaller
 * gzipped; indexing them in the browser takes a few tens of milliseconds.
 */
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
