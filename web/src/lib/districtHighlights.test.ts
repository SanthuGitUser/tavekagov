import { describe, expect, it } from "vitest";

import { districtHighlights } from "@/lib/districtIncome";

describe("districtHighlights", () => {
  it("ranks income rise and growth, and counts months of inflation above the state", () => {
    const lines = districtHighlights("Madurai");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toMatch(
      /^Income per person rose \d+% from \d{4}-\d{2} to \d{4}-\d{2}, the \d+(st|nd|rd|th) fastest of 38 \(state \d+%\)\.$/,
    );
    expect(lines[1]).toMatch(
      /^Real growth in \d{4}-\d{2} was the \d+(st|nd|rd|th) fastest of 38\.$/,
    );
    expect(lines[2]).toMatch(
      /^Inflation was above the state's in \d+ of the last 12 months\.$/,
    );
  });

  it("leaves out inflation for districts formed in 2019-20", () => {
    const lines = districtHighlights("Chengalpattu");
    expect(lines).toHaveLength(2);
    expect(lines.join(" ")).not.toMatch(/Inflation/);
  });

  it("returns nothing for an unknown district", () => {
    expect(districtHighlights("Nowhere")).toEqual([]);
  });
});
