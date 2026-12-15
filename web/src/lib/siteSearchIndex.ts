import MiniSearch from "minisearch";

import { SEARCH_OPTIONS, type SearchDocument } from "@/lib/siteSearchOptions";

export type { SearchDocument } from "@/lib/siteSearchOptions";

let index: MiniSearch<SearchDocument> | null = null;

export function buildSearchIndex(items: SearchDocument[]): void {
  index = new MiniSearch<SearchDocument>(SEARCH_OPTIONS);
  index.addAll(items);
}

export function querySearchIndex(query: string, limit = 40): SearchDocument[] {
  if (!index || !query.trim() || query.trim().length < 2) return [];
  const results = index.search(query.trim(), { combineWith: "AND" });
  return results.slice(0, limit).map((result) => ({
    id: String(result.id),
    title: String(result.title ?? result.id),
    subtitle: String(result.subtitle ?? ""),
    href: String(result.href ?? "/"),
    dataset: String(result.dataset ?? ""),
  }));
}
