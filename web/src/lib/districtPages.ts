/**
 * Helpers for the per-district pages (/districts/:slug): URL slugs and the
 * Assembly seats of a district.
 */
import { tamilNaduDistrictsFeed } from "@/lib/tamilNaduDistrictsFeed";
import { tamilNaduAssemblyConstituenciesFeed } from "@/lib/tamilNaduAssemblyConstituenciesFeed";
import type { TnConstituency, TnDistrict } from "@/types/models";

/** "The Nilgiris" -> "the-nilgiris". */
export function districtSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function districtPath(name: string): string {
  return `/districts/${districtSlug(name)}`;
}

export function findDistrictBySlug(slug: string | undefined): TnDistrict | null {
  if (!slug) return null;
  const wanted = slug.toLowerCase();
  return tamilNaduDistrictsFeed.districts.find((d) => districtSlug(d.name) === wanted) ?? null;
}

/** The districts before and after this one, in the site's usual order, wrapping round. */
export function neighbouringDistricts(name: string): { previous: TnDistrict; next: TnDistrict } | null {
  const list = tamilNaduDistrictsFeed.districts;
  const index = list.findIndex((d) => d.name === name);
  if (index < 0 || list.length < 2) return null;
  return {
    previous: list[(index - 1 + list.length) % list.length],
    next: list[(index + 1) % list.length],
  };
}

/** The district's Assembly seats, by name. */
export function districtSeats(name: string): TnConstituency[] {
  return tamilNaduAssemblyConstituenciesFeed.constituencies
    .filter((c) => c.district === name)
    .sort((a, b) => a.name.localeCompare(b.name));
}
