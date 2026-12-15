import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { Plugin } from "vite";

import { districtMatcher } from "../src/lib/districtMatcher.ts";
import { readPublicationFeeds, type SummaryItem } from "./dailyJsonBundlePlugin.ts";

export { DISTRICT_ALIASES, districtMatcher } from "../src/lib/districtMatcher.ts";

const ID = "virtual:district-mentions";
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
/** Items kept per district; the page shows these and the total. */
const KEEP = 12;

export type MentionSource = "dipr" | "gov" | "dvac";
export type DistrictMention = SummaryItem & { source: MentionSource };
export type DistrictMentions = Record<string, { total: number; latest: DistrictMention[] }>;

/** Newest-first items from each feed that name the district. */
export function findMentions(
  districts: string[],
  feeds: Record<MentionSource, SummaryItem[]>,
): DistrictMentions {
  const result: DistrictMentions = {};
  for (const name of districts) {
    const re = districtMatcher(name);
    const hits: DistrictMention[] = [];
    for (const source of Object.keys(feeds) as MentionSource[]) {
      for (const item of feeds[source]) {
        if (re.test(item.title)) hits.push({ ...item, source });
      }
    }
    hits.sort((a, b) => b.date.localeCompare(a.date));
    result[name] = { total: hits.length, latest: hits.slice(0, KEEP) };
  }
  return result;
}

/**
 * `import mentions from "virtual:district-mentions"`: for each district, the latest
 * press releases (DIPR, tn.gov.in, DVAC) whose title names it, found at build time so
 * a district page needn't load whole feeds.
 */
export function districtMentionsPlugin(): Plugin {
  return {
    name: "district-mentions",
    resolveId(id) {
      return id === ID ? `\0${ID}` : null;
    },
    load(id) {
      if (id !== `\0${ID}`) return null;
      const watch = (file: string) => this.addWatchFile(file);
      const manifestFile = path.join(REPO_ROOT, "TN-GOV_Districts/manifests/tn_districts.json");
      watch(manifestFile);
      const districts = (
        JSON.parse(readFileSync(manifestFile, "utf-8")) as { districts: { name: string }[] }
      ).districts.map((d) => d.name);
      const { dipr, gov, dvac } = readPublicationFeeds(watch);
      const mentions = findMentions(districts, { dipr: dipr.all, gov: gov.all, dvac: dvac.all });
      return `export default ${JSON.stringify(mentions)};`;
    },
  };
}
