import { useEffect, useState } from "react";

import type { Seat2021 } from "@/lib/seatHistory";
import { loadResults2021 } from "@/lib/tamilNaduElection2021Feed";

/** A seat's 2021 result: undefined while loading, null if it can't be loaded. */
export function useSeat2021(ac: number): Seat2021 | null | undefined {
  const [seats, setSeats] = useState<Seat2021[] | null | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    loadResults2021()
      .then((rows) => !cancelled && setSeats(rows))
      .catch(() => !cancelled && setSeats(null));
    return () => {
      cancelled = true;
    };
  }, []);
  return seats ? (seats.find((s) => s.ac_number === ac) ?? null) : seats;
}
