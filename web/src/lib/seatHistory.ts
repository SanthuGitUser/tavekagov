/**
 * A seat's 2021 result next to 2026.
 */
import { partyCodeFromEciName } from "@/lib/partyCodes";
import type { SeatResult } from "@/lib/seatPages";

type Side2021 = { name: string; party: string; votes: number; share: number };

export type Seat2021 = {
  ac_number: number;
  name: string;
  /** Votes polled as a share of electors, per cent. */
  turnout: number;
  winner: Side2021;
  runner_up: Side2021;
  margin: number;
};

export const RESULTS_2021_SOURCE = "https://en.wikipedia.org/wiki/2021_Tamil_Nadu_Legislative_Assembly_election";

export type PartySwing = {
  code: string;
  /** Vote share, per cent. Null in 2021: not in the top two. Null in 2026: no candidate. */
  share2021: number | null;
  share2026: number | null;
  /** Percentage points, when both years are known. */
  change: number | null;
};

export type SeatSwing = {
  from: string;
  to: string;
  held: boolean;
  /** The top two parties of each year, by 2026 share. */
  parties: PartySwing[];
};

/** How the seat moved between the 2021 and 2026 general elections. */
export function seatSwing(past: Seat2021 | null, now: SeatResult | null): SeatSwing | null {
  if (!past || !now) return null;
  const before = new Map(
    [past.winner, past.runner_up].map((c) => [partyCodeFromEciName(c.party), c.share]),
  );
  const codes = new Set([now.winner.code, ...(now.runnerUp ? [now.runnerUp.code] : []), ...before.keys()]);
  const parties = [...codes].map((code) => {
    const share2021 = before.get(code) ?? null;
    const share2026 = now.candidates.find((c) => c.code === code)?.share ?? null;
    return {
      code,
      share2021,
      share2026,
      change: share2021 !== null && share2026 !== null ? share2026 - share2021 : null,
    };
  });
  parties.sort((a, b) => (b.share2026 ?? -1) - (a.share2026 ?? -1));
  const from = partyCodeFromEciName(past.winner.party);
  return { from, to: now.winner.code, held: from === now.winner.code, parties };
}
