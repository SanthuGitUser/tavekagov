/**
 * Data fetched while the site runs, from fixed URLs under `data/` (see
 * build/runtimeData.ts). A data-only deploy rewrites these files without rebuilding
 * the app, so they are always the latest data the site has.
 */
import { fetchRuntimeData } from "virtual:runtime-data";

import type { DistrictMentions } from "../../build/districtMentions";
import type { SearchDocument } from "@/lib/siteSearchOptions";

type DailyFiles = Record<string, unknown>;
type SummaryItem = { title: string; date: string; href: string; image?: string; tag?: string };
export type FeedSummary = { total: number; days: number; latestDate: string; firstDate: string; latest: SummaryItem[] };
export type HomeSummary = { dipr: FeedSummary; gov: FeedSummary; dvac: FeedSummary };
export type DataVersion = { version?: string };

/** Every daily file of a feed, keyed by repo-relative path (`<feed>/Response-JSON/YYYY-MM-DD.json`). */
export const loadDiprDailyFiles = () => fetchRuntimeData("dipr-daily.json") as Promise<DailyFiles>;
export const loadGovDailyFiles = () => fetchRuntimeData("gov-daily.json") as Promise<DailyFiles>;
export const loadDvacDailyFiles = () => fetchRuntimeData("dvac-daily.json") as Promise<DailyFiles>;

export const loadHomeSummary = () => fetchRuntimeData("home-summary.json") as Promise<HomeSummary>;
export const loadSearchDocuments = () => fetchRuntimeData("search-index.json") as Promise<SearchDocument[]>;
export const loadDistrictMentions = () => fetchRuntimeData("district-mentions.json") as Promise<DistrictMentions>;
export const loadSyncState = () => fetchRuntimeData("last-sync.json") as Promise<{ jobs?: Record<string, unknown> }>;
export const loadDataVersion = () => fetchRuntimeData("data-version.json") as Promise<DataVersion>;
