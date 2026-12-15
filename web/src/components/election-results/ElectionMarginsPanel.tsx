import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { CLOSE_SHARE, NARROW_WIN, marginViews, type SeatMargin } from "@/lib/electionMargins";
import { getPartyFillColor } from "@/lib/partyColorUtils";
import type { TnElectionResultsFeedData } from "@/lib/tamilNaduElectionResultsFeed";

const inr = new Intl.NumberFormat("en-IN");
const pct = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

function Party({ code }: { code: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span aria-hidden className="inline-block size-2.5 rounded-full" style={{ backgroundColor: getPartyFillColor(code) }} />
      {code}
    </span>
  );
}

function SeatName({ seat }: { seat: SeatMargin }) {
  const label = `${seat.ac}. ${seat.name}`;
  return seat.path ? (
    <Link to={seat.path} className="font-medium text-teal-700 hover:underline dark:text-teal-400">
      {label}
    </Link>
  ) : (
    <span className="font-medium">{label}</span>
  );
}

function SeatTable({ seats, showNota = false }: { seats: SeatMargin[]; showNota?: boolean }) {
  if (seats.length === 0) return <p className="text-sm text-muted-foreground">None.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[34rem] text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs text-muted-foreground">
            <th className="py-1.5 pr-3 font-medium">Seat</th>
            <th className="py-1.5 pr-3 font-medium">Winner</th>
            <th className="py-1.5 pr-3 font-medium">Runner-up</th>
            <th className="py-1.5 pr-3 text-right font-medium">Margin</th>
            {showNota && <th className="py-1.5 text-right font-medium">NOTA</th>}
          </tr>
        </thead>
        <tbody>
          {seats.map((s) => (
            <tr key={s.ac} className="border-b border-border/60 last:border-0">
              <td className="py-1.5 pr-3">
                <SeatName seat={s} />
              </td>
              <td className="py-1.5 pr-3">
                <span className="mr-1.5">{s.result.winner.name}</span>
                <Party code={s.result.winner.code} />
              </td>
              <td className="py-1.5 pr-3 text-muted-foreground">
                {s.result.runnerUp ? <Party code={s.result.runnerUp.code} /> : "–"}
              </td>
              <td className="py-1.5 pr-3 text-right tabular-nums">
                {inr.format(s.result.margin)}
                <span className="ml-1 text-xs text-muted-foreground">({pct.format(s.result.marginShare)}%)</span>
              </td>
              {showNota && <td className="py-1.5 text-right tabular-nums">{inr.format(s.nota)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Block({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border/70 bg-card p-4 shadow-card">
      <h2 className="font-semibold text-foreground">{title}</h2>
      <p className="mb-3 text-xs text-muted-foreground">{note}</p>
      {children}
    </section>
  );
}

/** Close contests, narrow wins, NOTA against the margin, and landslides (May 2026). */
export function ElectionMarginsPanel({
  feed,
  loadError,
}: {
  feed: TnElectionResultsFeedData | null;
  loadError: string | null;
}) {
  const views = useMemo(() => marginViews(feed), [feed]);
  if (loadError) return <p className="p-4 text-sm text-destructive">{loadError}</p>;
  if (!views) return <p className="p-4 text-sm text-muted-foreground">Loading results…</p>;
  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Seats counted", value: views.seats.length },
          { label: `Won by under ${inr.format(NARROW_WIN)} votes`, value: views.narrow.length },
          { label: "NOTA larger than the margin", value: views.notaOverMargin.length },
          { label: "Closest margin", value: `${inr.format(views.closest[0]?.result.margin ?? 0)} votes` },
        ].map((t) => (
          <div key={t.label} className="rounded-xl border border-border/70 bg-card p-3 shadow-card">
            <p className="text-xl font-bold tabular-nums text-foreground">{t.value}</p>
            <p className="text-xs text-muted-foreground">{t.label}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Block
          title={`Won by under ${inr.format(NARROW_WIN)} votes`}
          note="Every seat decided by fewer than 1,000 votes, closest first, with the margin as a share of all votes counted."
        >
          <SeatTable seats={views.narrow} />
        </Block>
        <Block title="Biggest wins" note="The 15 largest winning margins.">
          <SeatTable seats={views.biggest.slice(0, 15)} />
        </Block>
        <Block
          title="NOTA larger than the margin"
          note="Seats where more voters chose None of the Above than separated the winner from the runner-up."
        >
          <SeatTable seats={views.notaOverMargin} showNota />
        </Block>
        <Block title="Close wins by party" note={`Seats each party won, and how many by under ${CLOSE_SHARE}% of the vote.`}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="py-1.5 pr-3 font-medium">Party</th>
                  <th className="py-1.5 pr-3 text-right font-medium">Seats won</th>
                  <th className="py-1.5 text-right font-medium">Under {CLOSE_SHARE}%</th>
                </tr>
              </thead>
              <tbody>
                {views.parties.map((p) => (
                  <tr key={p.code} className="border-b border-border/60 last:border-0">
                    <td className="py-1.5 pr-3">
                      <Party code={p.code} />
                    </td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{p.won}</td>
                    <td className="py-1.5 text-right tabular-nums">{p.close}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Block>
      </div>
    </div>
  );
}
