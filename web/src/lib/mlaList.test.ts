import { describe, expect, it } from "vitest";

import { filterMembers } from "@/lib/mlaList";
import { tamilNaduAssemblyConstituenciesFeed } from "@/lib/tamilNaduAssemblyConstituenciesFeed";

const seats = tamilNaduAssemblyConstituenciesFeed.constituencies;
const all = { search: "", party: "all", district: "all" };

describe("filterMembers", () => {
  it("lists every member without filters", () => {
    expect(filterMembers(seats, all)).toHaveLength(234);
  });

  it("combines party, district and search", () => {
    const rows = filterMembers(seats, { search: "gummidi", party: "TVK", district: "Tiruvallur" });
    expect(rows.map((s) => s.ac_number)).toEqual([1]);
    expect(filterMembers(seats, { ...all, search: "zzz" })).toEqual([]);
  });
});
