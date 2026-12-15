/**
 * Margin views for the Election Results page: closest seats, narrow wins, seats where
 * NOTA polled more than the margin, and the biggest wins.
 */
import { findSeatByParam, seatPath, seatResult, type SeatResult } from "@/lib/seatPages";
import type { TnElectionResultsFeedData } from "@/lib/tamilNaduElectionResultsFeed";

export type SeatMargin = {
  ac: number;
  name: string;
  /** Constituency page, when the seat is in the constituencies feed. */
  path: string | null;
  result: SeatResult;
  /** NOTA's votes in the seat. */
  nota: number;
};

export type MarginViews = {
  seats: SeatMargin[];
  /** All seats, closest first. */
  closest: SeatMargin[];
  /** Won by fewer than NARROW_WIN votes. */
  narrow: SeatMargin[];
  /** NOTA polled more than the winning margin. */
  notaOverMargin: SeatMargin[];
  /** All seats, largest margin first. */
  biggest: SeatMargin[];
  /** Per party: seats won, and how many of them by under 5% of the vote. */
  parties: { code: string; won: number; close: number }[];
};

export const NARROW_WIN = 1000;
/** A win under this share of the vote counts as close in the party table. */
export const CLOSE_SHARE = 5;

const isNota = (name: string) => name.trim().toUpperCase() === "NOTA";

export function marginViews(feed: TnElectionResultsFeedData | null): MarginViews | null {
  if (!feed) return null;
  const seats: SeatMargin[] = [];
  for (const r of feed.results) {
    const raw = seatResult(feed, r.ac_number);
    if (!raw) continue;
    // NOTA cannot win or come second; measure the margin between real candidates.
    const people = raw.candidates.filter((c) => !isNota(c.name));
    if (people.length === 0) continue;
    const [winner, runnerUp = null] = people;
    const margin = winner.votes - (runnerUp?.votes ?? 0);
    const result: SeatResult = {
      ...raw,
      winner,
      runnerUp,
      margin,
      marginShare: raw.totalVotes > 0 ? (margin / raw.totalVotes) * 100 : 0,
    };
    const nota = raw.candidates.find((c) => isNota(c.name))?.votes ?? 0;
    const seat = findSeatByParam(String(r.ac_number));
    seats.push({
      ac: r.ac_number,
      name: seat?.name ?? `AC ${r.ac_number}`,
      path: seat ? seatPath(seat) : null,
      result,
      nota,
    });
  }
  const closest = [...seats].sort((a, b) => a.result.margin - b.result.margin);
  const parties = new Map<string, { won: number; close: number }>();
  for (const s of seats) {
    const p = parties.get(s.result.winner.code) ?? { won: 0, close: 0 };
    p.won += 1;
    if (s.result.marginShare < CLOSE_SHARE) p.close += 1;
    parties.set(s.result.winner.code, p);
  }
  return {
    seats,
    closest,
    narrow: closest.filter((s) => s.result.margin < NARROW_WIN),
    notaOverMargin: closest.filter((s) => s.nota > s.result.margin),
    biggest: [...closest].reverse(),
    parties: [...parties.entries()]
      .map(([code, p]) => ({ code, ...p }))
      .sort((a, b) => b.won - a.won),
  };
}
