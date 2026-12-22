/// <reference types="vite/client" />

declare module "*.geojson" {
  const value: {
    type: "FeatureCollection";
    features: Array<{
      type: "Feature";
      properties: Record<string, unknown>;
      geometry: {
        type: string;
        coordinates: unknown;
      };
    }>;
  };
  export default value;
}

// Large JSON emitted as a separate asset; the import is its URL (see vite.config.ts).
declare module "*.json?json-asset" {
  const url: string;
  export default url;
}

// GeoJSON emitted as a separate asset; the import is its URL (see vite.config.ts).
declare module "*.geojson?json-asset" {
  const url: string;
  export default url;
}

interface ImportMetaEnv {
  readonly VITE_BASE_PATH?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// Data fetched at run time from data/ (see build/runtimeData.ts and src/lib/runtimeData.ts).
declare module "virtual:runtime-data" {
  export function fetchRuntimeData(name: string): Promise<unknown>;
}

// Build-time home page summary: totals and latest items per feed (see build/dailyJsonBundlePlugin.ts).
declare module "virtual:home-summary" {
  type SummaryItem = { title: string; date: string; href: string; image?: string; tag?: string };
  type FeedSummary = { total: number; days: number; latestDate: string; firstDate: string; latest: SummaryItem[] };
  const summary: { dipr: FeedSummary; gov: FeedSummary; dvac: FeedSummary };
  export default summary;
}

// Build-time Tamil Nadu statistics from TN-MoSPI-Stats (see build/tnStatsPlugin.ts).
declare module "virtual:tn-stats" {
  const stats: import("../build/tnStatsPlugin").TnStats;
  export default stats;
}

// Headline figures only, for the home page.
declare module "virtual:tn-stats-headline" {
  const headline: import("../build/tnStatsPlugin").TnStatsHeadline;
  export default headline;
}

declare module "virtual:tn-district-income" {
  const districts: import("../build/tnStatsPlugin").DistrictIncome | null;
  export default districts;
}

declare module "virtual:tn-district-elections" {
  const elections: import("../build/districtElections").DistrictElections | null;
  export default elections;
}

// One seat's round-wise election result, split per seat at build time (see build/electionRoundsPlugin.ts).
declare module "virtual:election-rounds" {
  import type { TnElectionConstituencyResult } from "@/lib/tamilNaduElectionResultsFeed";
  export function loadSeatRounds(kind: "may" | "bye", ac: number): Promise<TnElectionConstituencyResult | null>;
}
