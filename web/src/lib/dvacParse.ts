/**
 * Reading DVAC release titles: the kind of release, rupee amounts and the district.
 * Kept free of "@/" imports and bundled data so the build (build/pagePreviews.ts)
 * can use the same rules as the tracker.
 */
import { districtMatcher } from "./districtMatcher.ts";

export type DvacKind = "trap" | "judgement" | "search" | "report" | "other";

/** "Rs.1,00,000/-" -> 100000 */
export function rupees(text: string): number | null {
  const m = /Rs\.?\s*([\d,]+)/i.exec(text);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function dvacKind(title: string): DvacKind {
  if (/judgement|sentence[sd]?\b|convict/i.test(title)) return "judgement";
  if (/trapped|\btrap\b/i.test(title)) return "trap";
  if (/performance|report of dvac/i.test(title)) return "report";
  if (/surprise check|search(es)? (were )?conducted|disproportionate|raid/i.test(title)) return "search";
  return "other";
}

export type DistrictMatchers = { name: string; re: RegExp }[];

export function makeDistrictMatchers(names: readonly string[]): DistrictMatchers {
  return names.map((name) => ({ name, re: districtMatcher(name) }));
}

/** The district a case is in: the one named before "District", else the only one named. */
export function dvacDistrictIn(title: string, matchers: DistrictMatchers): string | null {
  const named = /([A-Z][A-Za-z.]+(?:\s[A-Z][a-z]+)?)\s+District/.exec(title)?.[1];
  if (named) {
    const hit = matchers.find((m) => m.re.test(named));
    if (hit) return hit.name;
  }
  let hits = matchers.filter((m) => m.re.test(title));
  // "Special Court, Chennai sentences ... Salem City": Chennai is the court, not the case.
  if (hits.length > 1) hits = hits.filter((m) => m.name !== "Chennai");
  return hits.length === 1 ? hits[0].name : null;
}
