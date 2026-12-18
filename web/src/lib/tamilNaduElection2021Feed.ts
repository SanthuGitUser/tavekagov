import type { Seat2021 } from "@/lib/seatHistory";
import results2021Url from "../../../TN-Election-Results/manifests/tn_assembly_2021_summary.json?json-asset";

let cache: Promise<Seat2021[]> | null = null;

/** All seats' 2021 winners and runners-up (fetched once, on demand). */
export function loadResults2021(): Promise<Seat2021[]> {
  if (!cache) {
    cache = fetch(results2021Url).then(async (response) => {
      if (!response.ok) throw new Error(`Failed to load the 2021 results (${response.status})`);
      return ((await response.json()) as { results: Seat2021[] }).results;
    });
    cache.catch(() => {
      cache = null;
    });
  }
  return cache;
}
