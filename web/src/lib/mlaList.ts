import { memberName } from "@/lib/seatPages";
import type { TnConstituency } from "@/types/models";

/** Assembly members matching the MLA page's search box and filters ("all" = no filter). */
export function filterMembers(
  seats: TnConstituency[],
  { search, party, district }: { search: string; party: string; district: string },
): TnConstituency[] {
  const query = search.trim().toLowerCase();
  return seats.filter(
    (s) =>
      (party === "all" || s.party === party) &&
      (district === "all" || s.district === district) &&
      [memberName(s), s.name, s.party, s.district].some((text) => (text ?? "").toLowerCase().includes(query)),
  );
}
