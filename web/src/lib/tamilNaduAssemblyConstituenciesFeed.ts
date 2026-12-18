import type { TnConstituency } from "@/types/models";

import constituenciesManifest from "../../../TN-Constituencies/manifests/tn_constituencies.json";

const constituencies: TnConstituency[] = constituenciesManifest.constituencies;

/** Each seat and its sitting MLA, in seat order (TN-Constituencies/build_constituencies.py). */
export const tamilNaduAssemblyConstituenciesFeed = {
  totalResults: constituencies.length,
  constituencies,
};

export function getConstituenciesByDistrict(): Map<string, TnConstituency[]> {
  const grouped = new Map<string, TnConstituency[]>();
  for (const constituency of tamilNaduAssemblyConstituenciesFeed.constituencies) {
    const district = constituency.district ?? "Unknown";
    const existing = grouped.get(district);
    if (existing) existing.push(constituency);
    else grouped.set(district, [constituency]);
  }
  return grouped;
}

export function getConstituencyDistricts(): string[] {
  return [...new Set(
    tamilNaduAssemblyConstituenciesFeed.constituencies
      .map((row) => row.district)
      .filter((district): district is string => Boolean(district)),
  )].sort((a, b) => a.localeCompare(b));
}

export function getConstituencyParties(): string[] {
  return [...new Set(
    tamilNaduAssemblyConstituenciesFeed.constituencies
      .map((row) => row.party)
      .filter((party): party is string => Boolean(party)),
  )].sort((a, b) => a.localeCompare(b));
}

export function getConstituencyCategories(): string[] {
  const categories = new Set(
    tamilNaduAssemblyConstituenciesFeed.constituencies.map(
      (row) => row.reserved_category ?? "General",
    ),
  );
  const order = ["General", "SC", "ST"];
  return order.filter((category) => categories.has(category));
}
