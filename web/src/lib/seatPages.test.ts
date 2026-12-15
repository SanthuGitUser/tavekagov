import { describe, expect, it } from "vitest";

import {
  boothsMatchResult,
  closenessRank,
  findSeatByParam,
  memberName,
  mlaPath,
  seatForMla,
  seatPath,
  seatResult,
  seatsInDistrict,
  summariseBooths,
} from "@/lib/seatPages";
import { tamilNaduAssemblyConstituenciesFeed } from "@/lib/tamilNaduAssemblyConstituenciesFeed";
import type { TnElectionResultsFeedData } from "@/lib/tamilNaduElectionResultsFeed";
import { tamilNaduMlaFeed } from "@/lib/tamilNaduMlaFeed";

const feed = (results: { ac: number; votes: [string, string, number][] }[]): TnElectionResultsFeedData => ({
  electionId: "t",
  electionLabel: "t",
  sourceBase: "",
  archiveSnapshot: null,
  fetchedAt: "",
  constituencyCount: results.length,
  results: results.map(({ ac, votes }) => ({
    ac_number: ac,
    source_url: "",
    evm_round_status: null,
    total_rounds: 1,
    rounds: [
      {
        round: 1,
        candidates: votes.map(([name, party, total]) => ({
          name,
          party,
          brought_forward: 0,
          current_round: total,
          total,
        })),
      },
    ],
  })),
});

describe("seat URLs", () => {
  it("round-trips every seat", () => {
    for (const seat of tamilNaduAssemblyConstituenciesFeed.constituencies) {
      const fromSeat = seatPath(seat).split("/").pop();
      const fromMla = mlaPath(seat).split("/").pop();
      expect(findSeatByParam(fromSeat)?.ac_number).toBe(seat.ac_number);
      expect(findSeatByParam(fromMla)?.ac_number).toBe(seat.ac_number);
    }
    expect(findSeatByParam("999-nowhere")).toBeNull();
    expect(findSeatByParam(undefined)).toBeNull();
  });

  it("strips the party and seat notes from member names", () => {
    for (const seat of tamilNaduAssemblyConstituenciesFeed.constituencies) {
      expect(memberName(seat)).not.toMatch(/\)$/);
    }
  });

  it("lists the district's seats including this one", () => {
    const seat = tamilNaduAssemblyConstituenciesFeed.constituencies[0];
    expect(seatsInDistrict(seat).some((s) => s.ac_number === seat.ac_number)).toBe(true);
  });
});

describe("seat results", () => {
  const data = feed([
    {
      ac: 1,
      votes: [
        ["", "Total", 1000],
        ["A", "Tamilaga Vettri Kazhagam", 500],
        ["B", "Dravida Munnetra Kazhagam", 400],
        ["NOTA", "None of the Above", 100],
      ],
    },
    { ac: 2, votes: [["C", "Bharatiya Janata Party", 300], ["D", "Indian National Congress", 290]] },
  ]);

  it("skips the total row and works out shares and margin", () => {
    const r = seatResult(data, 1)!;
    expect(r.totalVotes).toBe(1000);
    expect(r.winner).toMatchObject({ name: "A", code: "TVK", share: 50 });
    expect(r.runnerUp?.code).toBe("DMK");
    expect(r.margin).toBe(100);
    expect(r.marginShare).toBe(10);
  });

  it("ranks closeness, closest first", () => {
    expect(closenessRank(data, 2)).toEqual({ rank: 1, of: 2 });
    expect(closenessRank(data, 1)).toEqual({ rank: 2, of: 2 });
    expect(seatResult(data, 3)).toBeNull();
  });
});

describe("booths", () => {
  it("counts the booths each candidate won", () => {
    const booth = (votes: number[]) => ({
      polling_station_serial: 1,
      location: null,
      electors: null,
      votes,
      valid_votes: 0,
      rejected_votes: 1,
      nota: 2,
      total: 0,
      tendered_votes: 0,
    });
    const summary = summariseBooths({
      ac_number: 1,
      election_id: "t",
      source_url: "",
      layout: "",
      candidates: ["A", "B"],
      booth_count: 3,
      booths: [booth([10, 5]), booth([3, 9]), booth([7, 1])],
    })!;
    expect(summary.booths).toBe(3);
    expect(summary.votes).toBe(35);
    expect(summary.led).toEqual([
      { name: "A", booths: 2 },
      { name: "B", booths: 1 },
    ]);
    expect(summary.nota).toBe(6);
    expect(summary.fromScan).toBe(false);
    expect(summary.grid.map((b) => [b.winner, b.margin])).toEqual([
      ["A", 5],
      ["B", 6],
      ["A", 6],
    ]);
    expect(summariseBooths(null)).toBeNull();
  });

  it("only trusts booth data that adds up to the official count", () => {
    const result = seatResult(
      feed([{ ac: 1, votes: [["A", "Tamilaga Vettri Kazhagam", 600], ["B", "Dravida Munnetra Kazhagam", 400]] }]),
      1,
    );
    const booths = (votes: number) => ({ booths: 10, led: [], votes, nota: 0, rejected: 0, fromScan: false, grid: [] });
    expect(boothsMatchResult(booths(960), result)).toBe(true);
    expect(boothsMatchResult(booths(30), result)).toBe(false);
    expect(boothsMatchResult(booths(5_000_000), result)).toBe(false);
    expect(boothsMatchResult(null, result)).toBe(false);
  });
});

describe("MLA to seat", () => {
  it("finds the seat for nearly every MyNeta record", () => {
    const found = tamilNaduMlaFeed.mlas.filter((m) => seatForMla(m) !== null).length;
    expect(found).toBeGreaterThanOrEqual(230);
  });
});
