import { useEffect, useState } from "react";

import {
  boothsMatchResult,
  closenessRank,
  seatResult,
  summariseBooths,
  type BoothSummary,
  type SeatResult,
} from "@/lib/seatPages";
import { loadForm20ForAc } from "@/lib/tamilNaduElectionForm20Feed";
import {
  loadTamilNaduElectionByeFinalRoundFeed,
  loadTamilNaduElectionFinalRoundFeed,
} from "@/lib/tamilNaduElectionResultsFeed";

export type SeatElection = {
  loading: boolean;
  error: string | null;
  /** May 2026 general election. */
  may: SeatResult | null;
  mayCloseness: { rank: number; of: number } | null;
  /** October 2026 bye-election, for the seats that had one. */
  bye: SeatResult | null;
  /** Form 20 booth summary of the latest election that has one. */
  booths: BoothSummary | null;
  /** Which election the booth summary comes from. */
  boothsFrom: "may" | "bye" | null;
  /** A Form 20 exists but its totals don't match the official count, so it isn't shown. */
  boothsUnreliable: boolean;
};

/** Loads (on demand) a seat's election results and booth-level summary. */
export function useSeatElection(ac: number, withBooths = true): SeatElection {
  const [state, setState] = useState<SeatElection>({
    loading: true,
    error: null,
    may: null,
    mayCloseness: null,
    bye: null,
    booths: null,
    boothsFrom: null,
    boothsUnreliable: false,
  });

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    Promise.all([
      loadTamilNaduElectionFinalRoundFeed(),
      loadTamilNaduElectionByeFinalRoundFeed().catch(() => null),
    ])
      .then(async ([mayFeed, byeFeed]) => {
        const bye = seatResult(byeFeed, ac);
        const may = seatResult(mayFeed, ac);
        let boothsFrom: "may" | "bye" | null = null;
        let form20 = null;
        if (withBooths) {
          if (bye) {
            form20 = await loadForm20ForAc("bye", ac);
            if (form20) boothsFrom = "bye";
          }
          if (!form20) {
            form20 = await loadForm20ForAc("may", ac);
            if (form20) boothsFrom = "may";
          }
        }
        if (cancelled) return;
        const booths = summariseBooths(form20);
        const reliable = boothsMatchResult(booths, boothsFrom === "bye" ? bye : may);
        setState({
          loading: false,
          error: null,
          may,
          mayCloseness: closenessRank(mayFeed, ac),
          bye,
          booths: reliable ? booths : null,
          boothsFrom: reliable ? boothsFrom : null,
          boothsUnreliable: Boolean(booths) && !reliable,
        });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setState((s) => ({
          ...s,
          loading: false,
          error: error instanceof Error ? error.message : "Could not load election results",
        }));
      });
    return () => {
      cancelled = true;
    };
  }, [ac, withBooths]);

  return state;
}
