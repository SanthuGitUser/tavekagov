import { describe, expect, it } from "vitest";

import {
  dvacMatchesMinister,
  dvacPortfolioWords,
  findMinisterByParam,
  ministerDisplayName,
  ministerPath,
} from "@/lib/ministerPages";
import { tamilNaduMinistersFeed } from "@/lib/tamilNaduMinistersFeed";
import type { TnMinister } from "@/types/models";

const minister = (portfolios: string[], name = "Thiru N. Anand"): TnMinister => ({
  id: 2,
  name,
  designation: "Minister",
  portfolios,
  photo_url: null,
  display_order: 2,
  is_chief_minister: false,
});

describe("minister pages", () => {
  it("builds paths and finds ministers by them", () => {
    const m = minister([]);
    expect(ministerDisplayName(m)).toBe("N. Anand");
    expect(ministerPath(m)).toBe("/ministers/2-n-anand");
    const first = tamilNaduMinistersFeed.ministers[0];
    expect(findMinisterByParam(ministerPath(first).split("/").pop())).toBe(first);
    expect(findMinisterByParam("nope")).toBeNull();
  });

  it("reads the department from a DVAC title", () => {
    expect(dvacPortfolioWords("Trapped and arrested, Tr.X, Village Administrative Officer, Kayamozhi")).toEqual(["Revenue"]);
    expect(dvacPortfolioWords("Trapped and arrested, Tmt.Y, Assistant Commissioner of Commercial Tax")).toEqual([
      "Commercial Taxes",
    ]);
    expect(dvacPortfolioWords("Monthly Performance Report of DVAC")).toEqual([]);
  });

  it("matches DVAC cases to the minister holding that department", () => {
    const revenue = minister(["Revenue, District Revenue Establishment, Deputy Collectors"]);
    const rural = minister(["Rural Development, Panchayats and Panchayat Union"]);
    const title = "Trapped and arrested, Tr.A, Panchayat Secretary, Osatty Village";
    expect(dvacMatchesMinister(title, rural)).toBe(true);
    expect(dvacMatchesMinister(title, revenue)).toBe(false);
  });
});
