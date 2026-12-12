import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

/** Short names for parties, as used across the site (TN-Constituencies uses the same codes). */
const PARTY_SHORT: Record<string, string> = {
  "Tamilaga Vettri Kazhagam": "TVK",
  "Dravida Munnetra Kazhagam": "DMK",
  "All India Anna Dravida Munnetra Kazhagam": "AIADMK",
  "Naam Tamilar Katchi": "NTK",
  "Indian National Congress": "INC",
  "Bharatiya Janata Party": "BJP",
  "Pattali Makkal Katchi": "PMK",
  "Desiya Murpokku Dravida Kazhagam": "DMDK",
  "Viduthalai Chiruthaigal Katchi": "VCK",
  "Amma Makkal Munnettra Kazagam": "AMMK",
  "Communist Party of India": "CPI",
  "Communist Party of India (Marxist)": "CPI(M)",
  "Indian Union Muslim League": "IUML",
  "Bahujan Samaj Party": "BSP",
  Independent: "IND",
  "None of the Above": "NOTA",
};

export function shortParty(name: string): string {
  const trimmed = name.trim();
  return PARTY_SHORT[trimmed] ?? trimmed;
}

export type DistrictElection = {
  district: string;
  /** Seats won in the May 2026 general election, most first. */
  seats: { party: string; seats: number }[];
  /** Share of valid votes cast in the district's constituencies, per cent; top parties, then "Others". */
  votes: { party: string; share: number }[];
  totalVotes: number;
  /** The district's narrowest win. */
  closest: {
    constituency: string;
    winner: string;
    runnerUp: string;
    margin: number;
  } | null;
};

export type DistrictElections = {
  electionLabel: string;
  /** By district name, as in TN-GOV_Districts / TN-Constituencies. */
  districts: Record<string, DistrictElection>;
};

type Candidate = { name: string; party: string; total: number };
type ResultsManifest = {
  results: {
    ac_number: number;
    rounds: { round: number; candidates: Candidate[] }[];
  }[];
};
type ConstituencyManifest = {
  constituencies: { ac_number: number; name: string; district: string }[];
};

const titleCase = (s: string) =>
  s
    .toLowerCase()
    .replace(
      /(^|[\s(.-])([a-z])/g,
      (_, p: string, c: string) => p + c.toUpperCase(),
    );

/** Per-district seats, vote shares and closest contest from the final counting round. */
export function summarizeDistrictElections(
  results: ResultsManifest,
  constituencies: ConstituencyManifest,
  topParties = 4,
): DistrictElections {
  const byAc = new Map(
    constituencies.constituencies.map((c) => [c.ac_number, c]),
  );
  const acc = new Map<
    string,
    {
      seats: Map<string, number>;
      votes: Map<string, number>;
      total: number;
      closest: DistrictElection["closest"];
    }
  >();

  for (const r of results.results) {
    const seat = byAc.get(r.ac_number);
    const final = r.rounds.at(-1);
    if (!seat || !final) continue;
    // Each round lists a "Total" row alongside the candidates.
    const candidates = final.candidates
      .filter((c) => c.party !== "Total" && c.name !== "Total")
      .sort((a, b) => b.total - a.total);
    if (candidates.length < 2) continue;
    const d = acc.get(seat.district) ?? {
      seats: new Map(),
      votes: new Map(),
      total: 0,
      closest: null,
    };
    acc.set(seat.district, d);

    const [winner, runnerUp] = candidates;
    const w = shortParty(winner.party);
    d.seats.set(w, (d.seats.get(w) ?? 0) + 1);
    for (const c of candidates) {
      const p = shortParty(c.party);
      d.votes.set(p, (d.votes.get(p) ?? 0) + c.total);
      d.total += c.total;
    }
    const margin = winner.total - runnerUp.total;
    if (!d.closest || margin < d.closest.margin) {
      d.closest = {
        constituency: titleCase(seat.name),
        winner: w,
        runnerUp: shortParty(runnerUp.party),
        margin,
      };
    }
  }

  const districts: Record<string, DistrictElection> = {};
  for (const [district, d] of acc) {
    const ranked = [...d.votes].sort((a, b) => b[1] - a[1]);
    const top = ranked.slice(0, topParties);
    const others = ranked.slice(topParties).reduce((sum, [, v]) => sum + v, 0);
    const pct = (v: number) => Math.round((v / (d.total || 1)) * 1000) / 10;
    districts[district] = {
      district,
      seats: [...d.seats]
        .map(([party, seats]) => ({ party, seats }))
        .sort((a, b) => b.seats - a.seats || a.party.localeCompare(b.party)),
      votes: [
        ...top.map(([party, v]) => ({ party, share: pct(v) })),
        ...(others > 0 ? [{ party: "Others", share: pct(others) }] : []),
      ],
      totalVotes: d.total,
      closest: d.closest,
    };
  }
  return { electionLabel: "Tamil Nadu Assembly election, May 2026", districts };
}

export function readDistrictElections(
  repoRoot: string,
  watch: (file: string) => void,
): DistrictElections | null {
  const resultsFile = path.join(
    repoRoot,
    "TN-Election-Results",
    "manifests",
    "tn_assembly_2026_final_round.json",
  );
  const seatsFile = path.join(
    repoRoot,
    "TN-Constituencies",
    "manifests",
    "tn_constituencies.json",
  );
  if (!existsSync(resultsFile) || !existsSync(seatsFile)) return null;
  watch(resultsFile);
  watch(seatsFile);
  return summarizeDistrictElections(
    JSON.parse(readFileSync(resultsFile, "utf-8")) as ResultsManifest,
    JSON.parse(readFileSync(seatsFile, "utf-8")) as ConstituencyManifest,
  );
}
