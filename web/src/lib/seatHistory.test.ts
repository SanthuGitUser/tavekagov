import { describe, expect, it } from "vitest";

import { seatSwing, type Seat2021 } from "@/lib/seatHistory";
import type { SeatResult } from "@/lib/seatPages";
import results2021 from "../../../TN-Election-Results/manifests/tn_assembly_2021_summary.json";

const candidate = (code: string, share: number) => ({ name: code, party: code, code, votes: share * 10, share });
const result = (...candidates: ReturnType<typeof candidate>[]): SeatResult => ({
  candidates,
  totalVotes: 1000,
  winner: candidates[0],
  runnerUp: candidates[1] ?? null,
  margin: 0,
  marginShare: 0,
});
const past: Seat2021 = {
  ac_number: 1,
  name: "A",
  turnout: 78,
  winner: { name: "W", party: "Dravida Munnetra Kazhagam", votes: 500, share: 50 },
  runner_up: { name: "R", party: "Pattali Makkal Katchi", votes: 300, share: 30 },
  margin: 200,
};

describe("2021 results", () => {
  it("covers every seat with a positive margin", () => {
    expect(results2021.results.map((r) => r.ac_number)).toEqual(Array.from({ length: 234 }, (_, i) => i + 1));
    for (const r of results2021.results) expect(r.margin).toBe(r.winner.votes - r.runner_up.votes);
    expect(results2021.results.filter((r) => r.winner.party === "Dravida Munnetra Kazhagam")).toHaveLength(133);
  });

  it("works out a seat that changed hands", () => {
    const swing = seatSwing(past, result(candidate("TVK", 45), candidate("DMK", 35)))!;
    expect(swing).toMatchObject({ from: "DMK", to: "TVK", held: false });
    expect(swing.parties).toEqual([
      { code: "TVK", share2021: null, share2026: 45, change: null },
      { code: "DMK", share2021: 50, share2026: 35, change: -15 },
      { code: "PMK", share2021: 30, share2026: null, change: null },
    ]);
  });

  it("recognises a held seat and missing data", () => {
    expect(seatSwing(past, result(candidate("DMK", 52)))?.held).toBe(true);
    expect(seatSwing(null, result(candidate("DMK", 52)))).toBeNull();
    expect(seatSwing(past, null)).toBeNull();
  });
});
