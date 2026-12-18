import { describe, expect, it } from "vitest";

import { budget, demandRows, schemeCategories, schemeRows } from "@/lib/budget";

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

  it("finds schemes and puts those without an amount last", () => {
    expect(schemeRows("urimai", "ongoing")[0].crore).toBe(14414);
    expect(schemeRows("", "new").at(-1)!.crore).toBeNull();
    for (const c of schemeCategories("new")) expect(schemeRows("", "new", c).length).toBeGreaterThan(0);
  });

  it("marks the credit plan as loans, not spending", () => {
    expect(schemeRows("singappenngal", "new")[0].note).toMatch(/not budget spending/);
  });
});
