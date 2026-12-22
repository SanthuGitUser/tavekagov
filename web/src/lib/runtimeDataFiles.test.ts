import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { DAILY_FEED_FILES, runtimeDataFiles } from "../../build/runtimeData";

const repoRoot = path.resolve(__dirname, "../../..");
const files = runtimeDataFiles();
const parse = (name: string) => JSON.parse(files[name]!) as unknown;

describe("data/ files (build/runtimeData.ts)", () => {
  it("has the files the site fetches", () => {
    expect(Object.keys(files).sort()).toEqual(
      [
        "data-version.json",
        "district-mentions.json",
        "dipr-daily.json",
        "dvac-daily.json",
        "gov-daily.json",
        "home-summary.json",
        "last-sync.json",
        "search-index.json",
      ].sort(),
    );
  });

  it.each(Object.entries(DAILY_FEED_FILES))("%s holds every daily file", (folder, name) => {
    const expected = readdirSync(path.join(repoRoot, folder)).filter((n) => /^\d{4}-\d{2}-\d{2}\.json$/.test(n));
    expect(Object.keys(parse(name) as object)).toHaveLength(expected.length);
  });

  it("copies the sync status as committed", () => {
    const committed = JSON.parse(readFileSync(path.join(repoRoot, "Sync-Config/last-sync.json"), "utf-8"));
    expect(parse("last-sync.json")).toEqual(committed);
  });

  it("counts the same releases in the home summary and the search index", () => {
    const summary = parse("home-summary.json") as Record<string, { total: number }>;
    const index = parse("search-index.json") as { id: string }[];
    const total = summary.dipr!.total + summary.gov!.total + summary.dvac!.total;
    expect(index).toHaveLength(total);
  });
});
