import { readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { loadDailyBundle } from "@/lib/lazyDailyJsonFeed";
import { loadDailyFiles as loadDipr } from "virtual:daily-json/TN-DIPR-Press-Release/Response-JSON";
import { loadDailyFiles as loadDvac } from "virtual:daily-json/TN-DVAC-Press-Release/Response-JSON";
import { loadDailyFiles as loadGov } from "virtual:daily-json/TN-GOV-Press-Release/Response-JSON";

const repoRoot = path.resolve(__dirname, "../../..");

function dailyFileCount(folder: string): number {
  return readdirSync(path.join(repoRoot, folder)).filter((n) => /^\d{4}-\d{2}-\d{2}\.json$/.test(n))
    .length;
}

describe("merged daily JSON bundles", () => {
  it.each([
    ["TN-DIPR-Press-Release/Response-JSON", loadDipr],
    ["TN-GOV-Press-Release/Response-JSON", loadGov],
    ["TN-DVAC-Press-Release/Response-JSON", loadDvac],
  ])("%s contains every daily file, in date order", async (folder, load) => {
    const entries = await loadDailyBundle<Record<string, unknown>>(load);
    expect(entries.length).toBe(dailyFileCount(folder));
    expect(entries.length).toBeGreaterThan(0);
    const dates = entries.map((entry) => entry.date);
    expect(dates.every((date) => date !== null)).toBe(true);
    expect([...dates].sort()).toEqual(dates);
    expect(entries[0]?.path.startsWith(`${folder}/`)).toBe(true);
  });
});
