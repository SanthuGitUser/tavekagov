/**
 * Helpers for the minister pages (/ministers/:minister): URLs, lookup, and linking
 * DIPR releases, tn.gov.in images and DVAC cases to a minister.
 */
import { districtSlug } from "@/lib/districtPages";
import { tamilNaduMinistersFeed } from "@/lib/tamilNaduMinistersFeed";
import type { TnMinister } from "@/types/models";

/** "Thiru N. Anand" -> "N. Anand" */
export function ministerDisplayName(minister: TnMinister): string {
  return minister.name.replace(/^(Thiru|Tmt|Selvi|Dr)\.?\s+/i, "").trim() || minister.name;
}

/** "/ministers/2-n-anand" */
export function ministerPath(minister: TnMinister): string {
  return `/ministers/${minister.id}-${districtSlug(ministerDisplayName(minister))}`;
}

/** The minister for a "2-n-anand" style URL part (only the number counts). */
export function findMinisterByParam(param: string | undefined): TnMinister | null {
  const id = Number.parseInt(param ?? "", 10);
  if (!Number.isFinite(id)) return null;
  return tamilNaduMinistersFeed.ministers.find((m) => m.id === id) ?? null;
}

/**
 * Words in a DVAC release title (the accused official's post or office) and the
 * portfolio words they belong to. Matching is by job title only, so it shows cases in
 * a minister's departments, never cases against the minister.
 */
const DVAC_POSTS: readonly [RegExp, string][] = [
  [/village administrative|\bVAO\b|village assistant|revenue inspector|tahsildar|firka|survey|surveyor|deputy collector/i, "Revenue"],
  [/commercial tax|state tax/i, "Commercial Taxes"],
  [/sub[- ]?registrar|registration|stamps?\b/i, "Registration"],
  [/panchayat (union|secretary)|block development|rural development|village panchayat|panchayat secretary|rural welfare/i, "Rural Development"],
  [/municipal|corporation|town panchayat|bill collector|sanitary/i, "Municipal Administration"],
  [/tnpdcl|tangedco|tneb|electricity|lineman|wireman|assessor.*(electric|tnpdcl)/i, "Energy"],
  [/police|sub[- ]?inspector of police|inspector of police|constable/i, "Police"],
  [/\bfire\b/i, "Fire"],
  [/motor vehicle|transport|\brto\b|tnstc|conductor/i, "Transport"],
  [/hospital|health|medical|doctor|nurse/i, "Health"],
  [/school|teacher|headmaster|education officer/i, "School Education"],
  [/highways?/i, "Highways"],
  [/water resources/i, "Water Resources"],
  [/public works|\bpwd\b/i, "Public Works"],
  [/tasmac|prohibition|excise/i, "Prohibition"],
  [/co-?operative/i, "Co-operation"],
  [/agricultur/i, "Agriculture"],
  [/forest/i, "Forests"],
  [/housing|tnhb/i, "Housing"],
  [/civil supplies|ration|tncsc|supply office/i, "Food and Civil Supplies"],
  [/labour/i, "Labour"],
  [/fisheries/i, "Fisheries"],
  [/animal husbandry|veterinary/i, "Animal Husbandry"],
  [/twad|water supply|cmwssb|metro water/i, "Water Supply"],
  [/noon meal|social welfare/i, "Social Welfare"],
  [/adi dravidar/i, "Adi Dravidar"],
];

/** Portfolio words a DVAC release title points to (empty when it names no post we know). */
export function dvacPortfolioWords(title: string): string[] {
  return DVAC_POSTS.filter(([pattern]) => pattern.test(title)).map(([, word]) => word);
}

/** Whether a DVAC release concerns one of the minister's departments. */
export function dvacMatchesMinister(title: string, minister: TnMinister): boolean {
  const portfolios = minister.portfolios.join(" | ").toLowerCase();
  return dvacPortfolioWords(title).some((word) => portfolios.includes(word.toLowerCase()));
}
