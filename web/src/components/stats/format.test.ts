import { describe, expect, it } from "vitest";

import { headlineTiles } from "@/components/stats/headlineTiles";
import { TABS } from "@/components/stats/statsTabs";
import { crore, lakhCrore, last, lastX, monthLabel, percent, percentFixed, rupees, shortYear } from "@/components/stats/format";

describe("TN in Numbers formats", () => {
  it("formats money and shares the Indian way", () => {
    expect(rupees(1234567)).toBe("₹12,34,567");
    expect(crore(4500)).toBe("₹4,500 cr");
    expect(lakhCrore(31.456)).toBe("₹31.46L cr");
    expect(percent(8.04)).toBe("8%");
    expect(percentFixed(8)).toBe("8.0%");
  });

  it("names months and budget stages", () => {
    expect(monthLabel("2026-11")).toBe("Nov 2026");
    expect(monthLabel("not a month")).toBe("not a month");
    expect(shortYear("2024-25 (Revised Estimates)")).toBe("2024-25 revised");
    expect(shortYear("2023-24 (Accounts)")).toBe("2023-24 actual");
    expect(shortYear("2025-26 (BE)")).toBe("2025-26 budget");
  });

  it("takes the last item", () => {
    expect(last([1, 2, 3])).toBe(3);
    expect(last([])).toBeUndefined();
    expect(lastX([{ x: "a" }, { x: "b" }])).toBe("b");
    expect(lastX(undefined)).toBe("");
  });
});

describe("headline tiles", () => {
  const tiles = headlineTiles();

  it("each opens a tab that exists", () => {
    const tabs = new Set<string>(TABS.map((t) => t.id));
    for (const tile of tiles) expect(tabs.has(tile.tab), tile.label).toBe(true);
  });

  it("has a value for every tile", () => {
    for (const tile of tiles) expect(tile.value, tile.label).not.toBe("–");
  });

  it("shows the budget before prices", () => {
    const labels = tiles.map((t) => t.label);
    expect(labels.indexOf("State budget")).toBeLessThan(labels.indexOf("Inflation"));
  });
});
