/**
 * Site search types and settings, shared by the build (build/searchIndexPlugin.ts,
 * which makes the press release documents) and the browser (siteSearchIndex.ts).
 * No imports here: the build loads this file without the "@/" alias.
 */
export type SearchDocument = {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  dataset: string;
};

export const SEARCH_OPTIONS = {
  fields: ["title", "subtitle", "dataset"],
  storeFields: ["title", "subtitle", "href", "dataset"],
  searchOptions: {
    prefix: true,
    fuzzy: 0.15,
    boost: { title: 2, dataset: 1.5 },
  },
};
