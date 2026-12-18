import { describe, expect, it } from "vitest";

import { budget, changeRows, demandRows, demandsCsv, schemeCategories, schemeRows } from "@/lib/budget";

describe("budget", () => {
  it("lists every demand, largest first, with shares of the whole", () => {
    const rows = demandRows("", "total");
    expect(rows).toHaveLength(56);
    expect(rows[0].name).toBe("Debt Charges");
    expect(rows.reduce((s, r) => s + r.share, 0)).toBeCloseTo(100);
    // Gross demands exceed the guide's net total by well under 1%.
    expect(budget.demands_total / budget.total_spending).toBeGreaterThan(1);
    expect(budget.demands_total / budget.total_spending).toBeLessThan(1.01);
  });

  it("filters by kind of spending and by department, keeping shares of the whole", () => {
    expect(demandRows("", "capital")[0].name).toBe("Highways and Minor Ports");
    const police = demandRows("police", "total");
    expect(police.map((r) => r.name)).toEqual(["Police"]);
    expect(police[0].share).toBeLessThan(5);
    expect(demandRows("home excise", "total").length).toBeGreaterThan(3);
    expect(demandRows("zzz", "total")).toEqual([]);
  });

  it("compares departments with last year and the interim budget", () => {
    const police = changeRows("police", "total", "last_year")[0];
    expect(police.before).toBeCloseTo(12476.23, 1);
    expect(police.change).toBeCloseTo(2075.81, 1);
    expect(police.percent).toBeCloseTo(16.6, 1);
    const rows = changeRows("", "total", "interim");
    expect(rows[0].name).toBe("Pension and Other Retirement Benefits");
    expect(rows[0].change).toBeLessThan(0);
    for (let i = 1; i < rows.length; i++)
      expect(Math.abs(rows[i].change)).toBeLessThanOrEqual(Math.abs(rows[i - 1].change));
  });

  it("exports every department", () => {
    const csv = demandsCsv();
    expect(csv.rows).toHaveLength(56);
    expect(csv.rows[0]).toHaveLength(csv.head.length);
  });

  it("finds schemes and puts those without an amount last", () => {
    expect(schemeRows("urimai", "ongoing")[0].crore).toBe(14414);
    expect(schemeRows("", "new").at(-1)!.crore).toBeNull();
    for (const c of schemeCategories("new")) expect(schemeRows("", "new", c).length).toBeGreaterThan(0);
  });

  it("marks the credit plan as loans, not spending", () => {
    expect(schemeRows("singappenngal", "new")[0].note).toMatch(/not budget spending/);
  });
});
