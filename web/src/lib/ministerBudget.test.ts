import { describe, expect, it } from "vitest";

import { budget } from "@/lib/budget";
import { DEMAND_PORTFOLIOS, ministerBudget } from "@/lib/ministerBudget";
import { tamilNaduMinistersFeed } from "@/lib/tamilNaduMinistersFeed";
import type { TnMinister } from "@/types/models";

const minister = (id: number, ...portfolios: string[]) => ({ id, name: `M${id}`, portfolios }) as TnMinister;

describe("ministerBudget", () => {
  it("adds up a minister's own demands and lists shared ones apart", () => {
    const a = minister(1, "Police", "Youth Welfare");
    const b = minister(2, "Sports Development");
    const result = ministerBudget(a, [a, b]);
    expect(result.own.map((d) => d.name)).toEqual(["Police"]);
    expect(result.total).toBeCloseTo(14552, 0);
    expect(result.shared.map((d) => [d.name, d.sharedWith.map((m) => m.id)])).toEqual([
      ["Youth Welfare and Sports Development", [2]],
    ]);
    // One minister holding both halves has the whole demand.
    const both = minister(3, "Youth Welfare", "Sports Development");
    expect(ministerBudget(both, [both]).shared).toEqual([]);
  });

  it("doesn't confuse portfolios with similar words", () => {
    const names = (...p: string[]) => ministerBudget(minister(1, ...p), []).own.map((d) => d.name);
    expect(names("Rural Industries including Cottage Industries, Small Industries")).toEqual([
      "Micro, Small and Medium Enterprises",
    ]);
    expect(names("Agriculture, Agro Service Co-operatives, Sugar")).toEqual(["Agriculture and Farmer's Welfare"]);
    expect(names("Public, General Administration, Indian Police Service")).toEqual(["Public Department"]);
  });

  it("links every demand but the two left out on purpose", () => {
    const numbers = budget.demands.flatMap((d) => (d.demand === null ? [] : [d.demand]));
    expect(numbers.filter((n) => !DEMAND_PORTFOLIOS[n])).toEqual([2]);
  });

  it("never counts a demand for two ministers in the current council", () => {
    const own = tamilNaduMinistersFeed.ministers.flatMap((m) => ministerBudget(m).own.map((d) => d.demand));
    expect(new Set(own).size).toBe(own.length);
  });
});
