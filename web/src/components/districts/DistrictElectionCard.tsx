import { Vote } from "lucide-react";
import { Link } from "react-router-dom";
import elections from "virtual:tn-district-elections";

import { Card, CardContent } from "@/components/ui/card";
import { getPartyFillColor } from "@/lib/partyColorUtils";

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const dec1 = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});

/** Parties without a colour of their own, and "Others", share one neutral grey. */
const partyColor = (party: string) =>
  party === "Others" ? "#a1a1aa" : getPartyFillColor(party);

/** How a district voted in the May 2026 Assembly election: seats, vote share, closest contest. */
export function DistrictElectionCard({ name }: { name: string }) {
  const d = elections?.districts[name];
  if (!d) return null;
  const totalSeats = d.seats.reduce((s, x) => s + x.seats, 0);

  return (
    <Card className="mb-3">
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground">
            {name} in the May 2026 Assembly election
          </h2>
          <Link
            to={`/election-results`}
            className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 hover:underline dark:text-rose-400"
          >
            <Vote aria-hidden className="size-3.5" />
            Full election results
            <span aria-hidden>→</span>
          </Link>
        </div>

        <div>
          <p className="mb-1.5 text-xs text-muted-foreground">
            Seats won ({totalSeats})
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {d.seats.map((s) => (
              <li
                key={s.party}
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-0.5 text-sm tabular-nums text-foreground"
              >
                <span
                  aria-hidden
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: partyColor(s.party) }}
                />
                <span className="font-medium">{s.party}</span> {s.seats}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="mb-1.5 text-xs text-muted-foreground">
            Share of votes ({inr.format(d.totalVotes)} votes)
          </p>
          {/* One stacked bar; each segment is also labelled below, so colour is never the only cue. */}
          <div
            className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full"
            role="img"
            aria-label={d.votes
              .map((v) => `${v.party} ${dec1.format(v.share)}%`)
              .join(", ")}
          >
            {d.votes.map((v) => (
              <span
                key={v.party}
                className="h-full first:rounded-l-full last:rounded-r-full"
                style={{
                  width: `${v.share}%`,
                  backgroundColor: partyColor(v.party),
                }}
                title={`${v.party} ${dec1.format(v.share)}%`}
              />
            ))}
          </div>
          <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {d.votes.map((v) => (
              <li key={v.party} className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="size-2 rounded-full"
                  style={{ backgroundColor: partyColor(v.party) }}
                />
                <span className="text-foreground">{v.party}</span>
                <span className="tabular-nums">{dec1.format(v.share)}%</span>
              </li>
            ))}
          </ul>
        </div>

        {d.closest ? (
          <p className="text-sm text-foreground">
            Closest contest: {d.closest.constituency}, won by {d.closest.winner}{" "}
            over {d.closest.runnerUp} by{" "}
            <span className="tabular-nums">{inr.format(d.closest.margin)}</span>{" "}
            votes.
          </p>
        ) : null}
        <p className="text-xs text-muted-foreground">
          Final counts from the Election Commission of India. Seats changed by
          later by-elections are not reflected here.
        </p>
      </CardContent>
    </Card>
  );
}
