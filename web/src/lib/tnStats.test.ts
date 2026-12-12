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

describe("virtual:tn-stats, added datasets", () => {
  it("summarizes schools, colleges, spending, health and energy", () => {
    expect(stats.schools.counts.length).toBeGreaterThan(3);
    expect(stats.schools.ger.length).toBe(4);
    expect(stats.higher.institutions.at(-1)!.values.colleges).toBeGreaterThan(1000);
    expect(stats.spending.mpce.urban).toBeGreaterThan(stats.spending.mpce.rural ?? Infinity);
    expect(stats.spending.shares.some((s) => /total/i.test(s.label))).toBe(false);
    expect(stats.health.length).toBeGreaterThanOrEqual(10);
  });

  it("keeps the renewable capacity total equal to its parts", () => {
    for (const p of stats.energy.capacity) {
      const { solar, wind, hydro, bio, total } = p.values;
      expect(total).toBeCloseTo(solar! + wind! + hydro! + bio!, 1);
    }
    const xs = stats.energy.capacity.map((p) => p.x);
    expect(xs).toEqual([...xs].sort());
  });
});

describe("virtual:tn-stats, RBI state finances", () => {
  it("has debt, the budget table and all-states comparisons", () => {
    const finance = stats.finance!;
    expect(finance).not.toBeNull();
    // ₹ lakh crore: Tamil Nadu's debt is several lakh crore
    const debt = finance.debt.at(-1)!.values.tn!;
    expect(debt).toBeGreaterThan(3);
    expect(debt).toBeLessThan(50);
    expect(finance.debtGsdp.at(-1)!.values.all).not.toBeNull();
    expect(finance.budgetYears).toHaveLength(3);
    for (const row of finance.budget) expect(row.values.every((v) => v !== null)).toBe(true);
    for (const r of finance.ratios) expect(r.tn !== null && r.all !== null).toBe(true);
    // the "All States (Per cent of GDP)" row must not replace the all-states share of spending
    expect(finance.education.at(-1)!.values.all!).toBeGreaterThan(5);
  });
});

describe("virtual:tn-stats, RBI appendix breakdowns", () => {
  it("adds up to the budget's revenue receipts and revenue spending", () => {
    const finance = stats.finance!;
    const sum = (bars: { value: number }[]) => bars.reduce((a, b) => a + b.value, 0);
    const budget = (label: string) => finance.budget.find((b) => b.label === label)!.values.at(-1)!;
    expect(finance.revenueSources.length).toBeGreaterThan(5);
    // rounding each bar to whole crore leaves a few crore of difference at most
    expect(Math.abs(sum(finance.revenueSources) - budget("Revenue receipts"))).toBeLessThan(20);
    expect(Math.abs(sum(finance.spendingHeads) - budget("Revenue expenditure"))).toBeLessThan(20);
    expect(finance.spendingHeads.at(-1)!.label).toBe("Everything else");
  });
});
