/**
 * Helpers for the constituency pages (/constituencies/:seat) and MLA pages
 * (/mla/:seat): URLs, looking a seat up, and summarising its election results.
 */
import { districtSlug, seatMla } from "@/lib/districtPages";
import { getFinalRound, getRoundCandidatesSorted, partyCodeFromEciName } from "@/lib/electionResultsUtils";
import { tamilNaduAssemblyConstituenciesFeed } from "@/lib/tamilNaduAssemblyConstituenciesFeed";
import type { TnForm20ConstituencyData } from "@/lib/tamilNaduElectionForm20Feed";
import type { TnElectionResultsFeedData } from "@/lib/tamilNaduElectionResultsFeed";
import type { TnMlaCandidateSummary } from "@/lib/tamilNaduMlaFeed";
import type { TnConstituency } from "@/types/models";

/** The Assembly's display name without its "(Party) (Seat)" notes, else the plain name. */
export function memberName(seat: TnConstituency): string {
  // Names never contain brackets, so everything from the first "(" is notes.
  const display = (seat.member_display_name ?? "").split("(")[0].trim();
  return display || seat.member_name;
}

/** "/constituencies/26-mylapore" */
export function seatPath(seat: TnConstituency): string {
  return `/constituencies/${seat.ac_number}-${districtSlug(seat.name)}`;
}

/** "/mla/26-dr-ravi-m-s": keyed by seat, as each seat has one MLA. */
export function mlaPath(seat: TnConstituency): string {
  return `/mla/${seat.ac_number}-${districtSlug(memberName(seat))}`;
}

/** The seat for a "26-mylapore" style URL part (only the number counts). */
export function findSeatByParam(param: string | undefined): TnConstituency | null {
  const ac = Number.parseInt(param ?? "", 10);
  if (!Number.isFinite(ac)) return null;
  return tamilNaduAssemblyConstituenciesFeed.constituencies.find((c) => c.ac_number === ac) ?? null;
}

let seatByCandidate: Map<string, TnConstituency> | null = null;

/** The seat a MyNeta record belongs to, when it matches one. */
export function seatForMla(mla: TnMlaCandidateSummary): TnConstituency | null {
  if (!seatByCandidate) {
    seatByCandidate = new Map();
    for (const seat of tamilNaduAssemblyConstituenciesFeed.constituencies) {
      const match = seatMla(seat);
      if (match) seatByCandidate.set(match.candidate_id, seat);
    }
  }
  return seatByCandidate.get(mla.candidate_id) ?? null;
}

/** Other seats in the same district, in Assembly order. */
export function seatsInDistrict(seat: TnConstituency): TnConstituency[] {
  return tamilNaduAssemblyConstituenciesFeed.constituencies
    .filter((c) => c.district === seat.district)
    .sort((a, b) => a.ac_number - b.ac_number);
}

export type CandidateResult = {
  name: string;
  party: string;
  code: string;
  votes: number;
  /** Share of all votes counted, per cent. */
  share: number;
};

export type SeatResult = {
  candidates: CandidateResult[];
  totalVotes: number;
  winner: CandidateResult;
  runnerUp: CandidateResult | null;
  margin: number;
  /** Margin as a share of all votes, per cent. */
  marginShare: number;
};

function totalRowVotes(candidates: { name: string; party: string; total: number }[]): number | null {
  const row = candidates.find((c) => c.party.trim().toLowerCase() === "total" || c.name.trim().toLowerCase() === "total");
  return row ? row.total : null;
}

/** The seat's final count from a results feed, or null if the seat is not in it. */
export function seatResult(feed: TnElectionResultsFeedData | null, ac: number): SeatResult | null {
  const result = feed?.results.find((r) => r.ac_number === ac);
  if (!result) return null;
  const round = getFinalRound(result);
  const sorted = getRoundCandidatesSorted(round);
  if (sorted.length === 0) return null;
  const totalVotes = totalRowVotes(round?.candidates ?? []) ?? sorted.reduce((sum, c) => sum + c.total, 0);
  const candidates = sorted.map((c) => ({
    name: c.name,
    party: c.party,
    code: partyCodeFromEciName(c.party),
    votes: c.total,
    share: totalVotes > 0 ? (c.total / totalVotes) * 100 : 0,
  }));
  const [winner, runnerUp = null] = candidates;
  const margin = winner.votes - (runnerUp?.votes ?? 0);
  return {
    candidates,
    totalVotes,
    winner,
    runnerUp,
    margin,
    marginShare: totalVotes > 0 ? (margin / totalVotes) * 100 : 0,
  };
}

/** Where the seat's margin ranks among all seats in the feed: 1 = closest contest. */
export function closenessRank(feed: TnElectionResultsFeedData | null, ac: number): { rank: number; of: number } | null {
  if (!feed) return null;
  const margins = feed.results
    .map((r) => ({ ac: r.ac_number, margin: seatResult(feed, r.ac_number)?.margin }))
    .filter((m): m is { ac: number; margin: number } => m.margin !== undefined)
    .sort((a, b) => a.margin - b.margin);
  const index = margins.findIndex((m) => m.ac === ac);
  return index < 0 ? null : { rank: index + 1, of: margins.length };
}

export type BoothSummary = {
  booths: number;
  /** Booths where each candidate came first, in Form 20 candidate order. */
  led: { name: string; booths: number }[];
  /** All candidates' votes summed over the booths. */
  votes: number;
  nota: number;
  rejected: number;
  /** Read by OCR from a scanned sheet; booths that could not be read are left out. */
  fromScan: boolean;
  /** Each polling station in serial order, with the candidate who came first there. */
  grid: BoothWinner[];
};

export type BoothWinner = {
  serial: number;
  /** Candidate with the most votes, or null for a booth with no votes. */
  winner: string | null;
  /** Lead over the second candidate at this booth. */
  margin: number;
  votes: number;
};

/** Booth-level summary of a Form 20 return. */
export function summariseBooths(form20: TnForm20ConstituencyData | null): BoothSummary | null {
  if (!form20 || form20.booths.length === 0) return null;
  const led = form20.candidates.map((name) => ({ name, booths: 0 }));
  let nota = 0;
  let rejected = 0;
  let votes = 0;
  const grid: BoothWinner[] = [];
  for (const booth of form20.booths) {
    votes += booth.votes.slice(0, led.length).reduce((sum, v) => sum + (v || 0), 0);
    nota += booth.nota ?? 0;
    rejected += booth.rejected_votes ?? 0;
    let best = -1;
    let bestVotes = -1;
    booth.votes.slice(0, led.length).forEach((v, i) => {
      if (v > bestVotes) {
        best = i;
        bestVotes = v;
      }
    });
    if (best >= 0 && bestVotes > 0) led[best].booths += 1;
    const counts = booth.votes.slice(0, led.length).map((v) => v || 0);
    const second = [...counts].sort((a, b) => b - a)[1] ?? 0;
    grid.push({
      serial: booth.polling_station_serial,
      winner: best >= 0 && bestVotes > 0 ? led[best].name : null,
      margin: bestVotes > 0 ? bestVotes - second : 0,
      votes: counts.reduce((sum, v) => sum + v, 0),
    });
  }
  grid.sort((a, b) => a.serial - b.serial);
  return {
    booths: form20.booths.length,
    led: led.filter((c) => c.booths > 0).sort((a, b) => b.booths - a.booths),
    votes,
    nota,
    rejected,
    fromScan: form20.layout === "ocr",
    grid,
  };
}

/**
 * Whether a Form 20 summary agrees with the official count: its booth votes must come
 * to 85-110% of the candidates' total (postal votes are not in Form 20). A guard against
 * a Form 20 file that is parsed wrongly.
 */
export function boothsMatchResult(booths: BoothSummary | null, result: SeatResult | null): boolean {
  if (!booths || !result) return false;
  const counted = result.candidates.reduce((sum, c) => sum + c.votes, 0);
  if (counted <= 0) return false;
  const ratio = booths.votes / counted;
  return ratio >= 0.85 && ratio <= 1.1;
}
