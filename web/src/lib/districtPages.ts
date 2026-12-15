/**
 * Helpers for the per-district pages (/districts/:slug): URL slugs and the MLA
 * records of a district.
 */
import { tamilNaduDistrictsFeed } from "@/lib/tamilNaduDistrictsFeed";
import { tamilNaduAssemblyConstituenciesFeed } from "@/lib/tamilNaduAssemblyConstituenciesFeed";
import { tamilNaduMlaFeed, type TnMlaCandidateSummary } from "@/lib/tamilNaduMlaFeed";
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

/** MyNeta spells a few districts differently from tn.gov.in. */
const MLA_DISTRICT_NAMES: Record<string, string> = {
  THIRUVALLUR: "Tiruvallur",
  THIRUVARUR: "Tiruvarur",
  VILLUPPURAM: "Viluppuram",
};

/**
 * The district (tn.gov.in spelling) a MyNeta record names, or null if unknown.
 * MyNeta uses older district boundaries, so use it only to tell apart seats that
 * share a name, never to decide which seats a district has.
 */
export function mlaDistrict(mla: TnMlaCandidateSummary): string | null {
  const raw = mla.district.trim().toUpperCase();
  if (MLA_DISTRICT_NAMES[raw]) return MLA_DISTRICT_NAMES[raw];
  return tamilNaduDistrictsFeed.districts.find((d) => d.name.toUpperCase() === raw)?.name ?? null;
}

/** Seat names spelt differently by MyNeta and the Assembly, after normalising. */
const SEAT_ALIASES: Record<string, string> = { PALACODE: "PALACODU", SHOLINGHUR: "SHOLINGUR", TALY: "TALI" };

/**
 * A spelling-tolerant key for a seat name: keeps "North"/"South"-style parts, drops
 * "(SC)" and "(Salem)"-style notes, and evens out common transliteration differences.
 */
export function seatKey(name: string): string {
  const key = name
    .toUpperCase()
    .replace(/\((?!(?:NORTH|SOUTH|EAST|WEST|CENTRAL)\))[^)]*\)/g, "")
    .replace(/[^A-Z]/g, "")
    .replace(/TH/g, "T")
    .replace(/DH/g, "D")
    .replace(/KH/g, "K")
    .replace(/ZH/g, "L")
    .replace(/(.)\1+/g, "$1")
    .replace(/EE/g, "I")
    .replace(/OO/g, "U");
  return SEAT_ALIASES[key] ?? key;
}

export type DistrictSeat = {
  seat: TnConstituency;
  /** MyNeta affidavit summary for the seat's MLA, when one matches. */
  mla: TnMlaCandidateSummary | null;
};

/** The district's Assembly seats (official list), each with its MLA's MyNeta record if found. */
export function districtSeats(name: string): DistrictSeat[] {
  const seats = tamilNaduAssemblyConstituenciesFeed.constituencies.filter((c) => c.district === name);
  return seats
    .map((seat) => ({ seat, mla: seatMla(seat) }))
    .sort((a, b) => a.seat.name.localeCompare(b.seat.name));
}

/** The MyNeta record of the seat's MLA, or null when none matches. */
export function seatMla(seat: TnConstituency): TnMlaCandidateSummary | null {
  const key = seatKey(seat.name);
  const candidates = tamilNaduMlaFeed.mlas.filter((m) => seatKey(m.constituency_name) === key);
  if (candidates.length > 1) return candidates.find((m) => mlaDistrict(m) === seat.district) ?? null;
  return candidates[0] ?? null;
}

/** "4 Crore+" style MyNeta asset text, or "Rs 12,34,56,789 ~ 12 Crore+" -> the short part. */
export function shortAssets(value: string): string {
  const text = value.replace(/\s+/g, " ").trim();
  const tilde = text.split("~");
  return (tilde[1] ?? tilde[0]).trim() || "—";
}
