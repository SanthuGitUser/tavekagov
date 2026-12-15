import { describe, expect, it } from "vitest";

import { marginViews } from "@/lib/electionMargins";
import type { TnElectionResultsFeedData } from "@/lib/tamilNaduElectionResultsFeed";

function feed(seats: { ac: number; votes: [string, string, number][] }[]): TnElectionResultsFeedData {
  return {
    results: seats.map(({ ac, votes }) => ({
      ac_number: ac,
      source_url: "",
      evm_round_status: null,
      total_rounds: 1,
      rounds: [{ round: 1, candidates: votes.map(([name, party, total]) => ({ name, party, total })) }],
    })),
  } as unknown as TnElectionResultsFeedData;
}

describe("marginViews", () => {
  const data = feed([
    { ac: 1, votes: [["A", "Tamilaga Vettri Kazhagam", 50000], ["B", "Dravida Munnetra Kazhagam", 49500], ["NOTA", "None of the Above", 900]] },
    { ac: 2, votes: [["C", "Dravida Munnetra Kazhagam", 60000], ["D", "Tamilaga Vettri Kazhagam", 40000], ["NOTA", "None of the Above", 700]] },
    { ac: 3, votes: [["E", "Tamilaga Vettri Kazhagam", 30000], ["NOTA", "None of the Above", 29990], ["F", "Naam Tamilar Katchi", 29000]] },
  ]);
  const views = marginViews(data)!;

  it("orders seats by margin and ignores NOTA as a runner-up", () => {
    expect(views.closest.map((s) => [s.ac, s.result.margin])).toEqual([
      [1, 500],
      [3, 1000],
      [2, 20000],
    ]);
    expect(views.biggest[0].ac).toBe(2);
  });

  it("finds narrow wins and seats where NOTA beat the margin", () => {
    expect(views.narrow.map((s) => s.ac)).toEqual([1]);
    expect(views.notaOverMargin.map((s) => s.ac)).toEqual([1, 3]);
  });

  it("counts each party's close wins", () => {
    expect(views.parties).toEqual([
      { code: "TVK", won: 2, close: 2 },
      { code: "DMK", won: 1, close: 0 },
    ]);
  });

  it("is null without a feed", () => {
    expect(marginViews(null)).toBeNull();
  });
});
