import { describe, expect, it } from "vitest";

import { buildDvacTracker, dvacKind, median, parseDvacRelease, rupees } from "@/lib/dvacTracker";

const rel = (title: string, release_date = "2026-08-19") => ({ title, release_date, pdf_url: "https://x/a.pdf" });

describe("DVAC tracker", () => {
  it("reads Indian rupee amounts", () => {
    expect(rupees("bribe Rs.1,00,000/- for")).toBe(100000);
    expect(rupees("Rs 2,500")).toBe(2500);
    expect(rupees("no amount")).toBeNull();
  });

  it("sorts releases into kinds", () => {
    expect(dvacKind("V&AC - Press Release-47 - Trapped and arrested, Tr.A, Lineman")).toBe("trap");
    expect(dvacKind("V&AC - Judgement - PDJ Court, Karur sentences the then Officer")).toBe("judgement");
    expect(dvacKind("V&AC - Press Release-40 - Conducted surprise check at Taluk Offices")).toBe("search");
    expect(dvacKind("V&AC - Weekly Performance of DVAC from 13.06.2026")).toBe("report");
  });

  it("reads a trap case: bribe, district and department", () => {
    const c = parseDvacRelease(
      rel("V&AC - Press Release-64 - Trapped and arrested, Tr.Kathiravan, Forest Ranger, Forest Range Office, Sivagiri, Tenkasi District, for demand and acceptance of bribe Rs.1,00,000/- for sanctioning work on 19-08-2026."),
    );
    expect(c).toMatchObject({ kind: "trap", bribe: 100000, district: "Tenkasi", department: "Forests" });
    expect(c.summary.startsWith("Trapped and arrested")).toBe(true);
  });

  it("takes the bribe, not an earlier amount, and other district spellings", () => {
    const c = parseDvacRelease(
      rel("V&AC - Trapped and arrested, Tr.D, Village Administrative Officer, Kayamozhi, Tiruchendur Taluk, Tuticorin District for demand and acceptance of bribe Rs.2,500/-"),
    );
    expect(c).toMatchObject({ bribe: 2500, district: "Thoothukudi", department: "Revenue" });
  });

  it("reads a judgement: longest term and fine", () => {
    const c = parseDvacRelease(
      rel("V&AC - Judgement - PDJ Court, Krishnagiri sentences then Rural Welfare Officer, Mathur Block, Krishnagiri District, to 7 years Rigorous Imprisonment with total fine of Rs.4,000/- in a bribery case"),
    );
    expect(c).toMatchObject({ kind: "judgement", sentenceYears: 7, fine: 4000, district: "Krishnagiri", bribe: null });
  });

  it("totals traps by month, including empty months", () => {
    const t = buildDvacTracker([
      rel("Trapped and arrested, Tr.A, Salem District, bribe Rs.1,000/-", "2026-06-02"),
      rel("Trapped and arrested, Tr.B, Salem District, bribe Rs.3,000/-", "2026-08-10"),
      rel("Judgement - Court sentences to 3 years with fine of Rs.2,000/-", "2026-08-11"),
    ]);
    expect(t.traps).toMatchObject({ count: 2, total: 4000, median: 2000 });
    expect(t.traps.byMonth.map((m) => [m.month, m.cases])).toEqual([["2026-06", 1], ["2026-07", 0], ["2026-08", 1]]);
    expect(t.traps.byDistrict[0]).toEqual({ name: "Salem", cases: 2, bribes: 4000 });
    expect(t.judgements).toMatchObject({ count: 1, medianYears: 3, medianFine: 2000 });
    expect(median([5, 1, 3, 2])).toBe(2.5);
  });
});
