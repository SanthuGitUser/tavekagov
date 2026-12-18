import { History } from "lucide-react";

import { PartyBadge, SectionCard } from "@/components/seats/SeatCards";
import { useSeat2021 } from "@/hooks/useSeat2021";
import { partyCodeFromEciName } from "@/lib/partyCodes";
import { RESULTS_2021_SOURCE, seatSwing } from "@/lib/seatHistory";
import type { SeatResult } from "@/lib/seatPages";

const inr = new Intl.NumberFormat("en-IN");
const pct = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const linkClass = "text-teal-700 hover:underline dark:text-teal-400";
const head = "pb-1 text-right text-xs font-medium text-muted-foreground";
const cell = "py-1.5 text-right tabular-nums";

const points = (change: number | null) =>
  change === null ? "—" : `${change < 0 ? "−" : "+"}${pct.format(Math.abs(change))}`;

/** The 2021 result and each main party's change in vote share by May 2026. */
export function SeatSwingCard({ ac, now }: { ac: number; now: SeatResult | null }) {
  const past = useSeat2021(ac);
  const swing = seatSwing(past ?? null, now);
  if (!past || !swing) return null;
  return (
    <SectionCard
      icon={History}
      title="2021 to 2026"
      note={
        <>
          {swing.held ? (
            <>
              <strong className="text-foreground">{swing.to}</strong> held the seat in May 2026.
            </>
          ) : (
            <>
              <strong className="text-foreground">{swing.to}</strong> took the seat from{" "}
              <strong className="text-foreground">{swing.from}</strong> in May 2026.
            </>
          )}{" "}
          In 2021, {past.winner.name} ({swing.from}) won by {inr.format(past.margin)} votes over {past.runner_up.name} (
          {partyCodeFromEciName(past.runner_up.party)}), on a turnout of {pct.format(past.turnout)}%.
        </>
      }
    >
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th scope="col" className="pb-1 text-left text-xs font-medium text-muted-foreground">Vote share</th>
            <th scope="col" className={head}>2021</th>
            <th scope="col" className={head}>2026</th>
            <th scope="col" className={head}>Change (points)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {swing.parties.map((p) => (
            <tr key={p.code}>
              <th scope="row" className="py-1.5 text-left font-normal"><PartyBadge code={p.code} /></th>
              <td className={cell}>{p.share2021 === null ? "—" : `${pct.format(p.share2021)}%`}</td>
              <td className={cell}>{p.share2026 === null ? "Did not contest" : `${pct.format(p.share2026)}%`}</td>
              <td className={`${cell} font-medium`}>{points(p.change)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-muted-foreground">
        The top two parties of each year; — in 2021 means not in the top two. Parties are by the symbol contested on, and
        alliances differed between the elections. 2021 figures:{" "}
        <a href={RESULTS_2021_SOURCE} target="_blank" rel="noreferrer" className={linkClass}>Wikipedia</a> (CC BY-SA 4.0).
      </p>
    </SectionCard>
  );
}
