import type { TnElectionCandidateRound, TnElectionConstituencyResult } from "@/lib/tamilNaduElectionResultsFeed";

import { partyCodeFromEciName } from "@/lib/partyCodes";

export { partyCodeFromEciName };

export function getFinalRound(result: TnElectionConstituencyResult) {
  const rounds = result.rounds;
  if (rounds.length === 0) return null;
  return rounds.reduce((latest, round) => (round.round > latest.round ? round : latest), rounds[0]);
}

function isSummaryOrInvalidCandidate(row: TnElectionCandidateRound): boolean {
  const name = row.name.trim();
  const party = row.party.trim().toLowerCase();
  if (!name) return true;
  if (party === "total" || name.toLowerCase() === "total") return true;
  return false;
}

export function getRoundCandidatesSorted(
  round: { candidates: TnElectionCandidateRound[] } | null | undefined,
): TnElectionCandidateRound[] {
  if (!round) return [];
  return [...round.candidates]
    .filter((row) => !isSummaryOrInvalidCandidate(row))
    .sort((left, right) => right.total - left.total);
}

export function getLeadingCandidate(
  result: TnElectionConstituencyResult,
  roundNumber: number,
): TnElectionCandidateRound | null {
  const round = result.rounds.find((item) => item.round === roundNumber);
  const sorted = getRoundCandidatesSorted(round);
  return sorted[0] ?? null;
}

export function computePartySeatCounts(
  results: TnElectionConstituencyResult[],
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const result of results) {
    const leader = getLeadingCandidate(result, getFinalRound(result)?.round ?? 0);
    if (!leader || leader.name.toUpperCase() === "NOTA") continue;
    const code = partyCodeFromEciName(leader.party);
    counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  return counts;
}
