import { describe, expect, it } from "vitest";
import stats from "virtual:tn-stats";

describe("virtual:tn-stats", () => {
  it("has every series in year order", () => {
    const series = [stats.nas.gsdp, stats.nas.growth, stats.nas.perCapita, stats.cpi.inflation, stats.plfs.unemployment, stats.asi.factories];
    for (const points of series) {
      expect(points.length).toBeGreaterThan(3);
      const xs = points.map((p) => p.x);
      expect(xs).toEqual([...xs].sort());
      expect(new Set(xs).size).toBe(xs.length);
    }
  });

  it("converts units for the headline figures", () => {
    const gsdp = stats.nas.gsdp.at(-1)!.values.current!;
    // ₹ lakh crore: Tamil Nadu's GSDP is tens of lakh crore, not millions.
    expect(gsdp).toBeGreaterThan(10);
    expect(gsdp).toBeLessThan(200);
    expect(stats.nas.sectors.every((s) => !s.label.startsWith("Total"))).toBe(true);
    expect(stats.cpi.divisions.length).toBe(12);
  });
});
