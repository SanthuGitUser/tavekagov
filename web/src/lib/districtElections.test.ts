import { describe, expect, it } from "vitest";
import elections from "virtual:tn-district-elections";

import { summarizeDistrictElections } from "../../build/districtElections";

describe("virtual:tn-district-elections", () => {
  const d = elections!;

  it("covers all 38 districts and 234 seats", () => {
    expect(Object.keys(d.districts)).toHaveLength(38);
    const seats = Object.values(d.districts).flatMap((x) => x.seats);
    expect(seats.reduce((s, x) => s + x.seats, 0)).toBe(234);
  });

  it("vote shares add up to about 100 in every district, with Others last", () => {
    for (const x of Object.values(d.districts)) {
      const total = x.votes.reduce((s, v) => s + v.share, 0);
      expect(total).toBeGreaterThan(99.5);
      expect(total).toBeLessThan(100.5);
      expect(x.votes.at(-1)!.party).toBe("Others");
      expect(x.votes.map((v) => v.party)).not.toContain("Total");
    }
  });

  it("gives Madurai its 10 seats and a closest contest with a positive margin", () => {
    const m = d.districts["Madurai"];
    expect(m.seats.reduce((s, x) => s + x.seats, 0)).toBe(10);
    expect(m.closest!.margin).toBeGreaterThan(0);
  });
});

describe("summarizeDistrictElections", () => {
  it("skips the Total row and picks the narrowest win", () => {
    const out = summarizeDistrictElections(
      {
        results: [
          {
            ac_number: 1,
            rounds: [
              {
                round: 1,
                candidates: [
                  { name: "A", party: "Dravida Munnetra Kazhagam", total: 100 },
                  { name: "B", party: "Tamilaga Vettri Kazhagam", total: 90 },
                  { name: "Total", party: "Total", total: 190 },
                ],
              },
            ],
          },
          {
            ac_number: 2,
            rounds: [
              {
                round: 1,
                candidates: [
                  { name: "C", party: "Tamilaga Vettri Kazhagam", total: 300 },
                  { name: "D", party: "Dravida Munnetra Kazhagam", total: 100 },
                ],
              },
            ],
          },
        ],
      },
      {
        constituencies: [
          { ac_number: 1, name: "NORTH TOWN", district: "X" },
          { ac_number: 2, name: "SOUTH TOWN", district: "X" },
        ],
      },
    );
    const x = out.districts["X"];
    expect(x.seats).toEqual([
      { party: "DMK", seats: 1 },
      { party: "TVK", seats: 1 },
    ]);
    expect(x.totalVotes).toBe(590);
    expect(x.closest).toEqual({
      constituency: "North Town",
      winner: "DMK",
      runnerUp: "TVK",
      margin: 10,
    });
    expect(x.votes).toEqual([
      { party: "TVK", share: 66.1 },
      { party: "DMK", share: 33.9 },
    ]);
  });
});
