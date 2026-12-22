import { Landmark, Trophy, Vote } from "lucide-react";

import {
  DashboardEmptyState,
  DashboardWidgetCard,
} from "@/components/dashboard/DashboardWidgetCard";
import { AcByeVsMayChart } from "@/components/dashboard/widgets/election/ByeVsMayChart";
import { May2026MarginWidget } from "@/components/dashboard/widgets/election/MarginRace";
import {
  AnalyticsShell,
  PartyBarRow,
} from "@/components/dashboard/widgets/election/WidgetParts";
import {
  useByeVsMayComparisons,
  useMay2026Analytics,
} from "@/components/dashboard/widgets/election/useElectionAnalytics";
import { PageLoading } from "@/components/shared/PageLoading";
import { Badge } from "@/components/ui/badge";

export function May2026ElectionSnapshotWidget() {
  const { data, loading, error } = useMay2026Analytics();

  return (
    <DashboardWidgetCard
      title="May 2026 snapshot"
      description="Assembly election overview from ECI round-wise data"
      viewAllTo="/election-results"
    >
      <AnalyticsShell analytics={data} loading={loading} error={error}>
        {(analytics) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-md border border-border/70 bg-muted/30 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Landmark className="h-4 w-4 text-primary" />
                Constituencies
              </div>
              <p className="mt-2 text-3xl font-bold tabular-nums">{analytics.constituencyCount}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Avg {analytics.averageFinalRounds.toFixed(1)} EVM rounds completed
              </p>
            </div>
            <div className="rounded-md border border-border/70 bg-muted/30 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Trophy className="h-4 w-4 text-primary" />
                Leading bloc
              </div>
              <p className="mt-2 text-3xl font-bold tabular-nums">
                {analytics.partySeats[0]?.seats ?? "—"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {analytics.leadingParty ?? "—"} seats · majority needs {analytics.majoritySeats}
              </p>
            </div>
            <div className="rounded-md border border-border/70 bg-muted/30 p-4 sm:col-span-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Vote className="h-4 w-4 text-primary" />
                Vote share leader
              </div>
              <p className="mt-2 text-lg font-bold">
                {analytics.partyVotes[0]
                  ? `${analytics.partyVotes[0].party} · ${analytics.partyVotes[0].share.toFixed(1)}%`
                  : "—"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Aggregated EVM totals (final round) across all candidates
              </p>
            </div>
          </div>
        )}
      </AnalyticsShell>
    </DashboardWidgetCard>
  );
}

export function May2026PartySeatsWidget() {
  const { data, loading, error } = useMay2026Analytics();
  const rows = data?.partySeats.slice(0, 8) ?? [];
  const maxSeats = Math.max(...rows.map((entry) => entry.seats), 1);

  return (
    <DashboardWidgetCard
      title="May 2026 seats by party"
      description="Projected winners after final EVM round (ECI)"
      viewAllTo="/election-results"
    >
      <AnalyticsShell analytics={data} loading={loading} error={error}>
        {() => (
          <div className="space-y-2">
            {rows.map((entry) => (
              <PartyBarRow
                key={entry.party}
                party={entry.party}
                value={entry.seats}
                maxValue={maxSeats}
                suffix=""
              />
            ))}
          </div>
        )}
      </AnalyticsShell>
    </DashboardWidgetCard>
  );
}

export function May2026VoteShareWidget() {
  const { data, loading, error } = useMay2026Analytics();
  const rows = data?.partyVotes.slice(0, 7) ?? [];
  const maxShare = Math.max(...rows.map((entry) => entry.share), 1);

  return (
    <DashboardWidgetCard
      title="May 2026 vote share"
      description="Share of all EVM votes tallied in the final round"
      viewAllTo="/election-results"
    >
      <AnalyticsShell analytics={data} loading={loading} error={error}>
        {() => (
          <div className="space-y-2">
            {rows.map((entry) => (
              <PartyBarRow
                key={entry.party}
                party={entry.party}
                value={Number(entry.share.toFixed(1))}
                maxValue={maxShare}
                suffix="%"
              />
            ))}
          </div>
        )}
      </AnalyticsShell>
    </DashboardWidgetCard>
  );
}

export function May2026BiggestWinsWidget() {
  return (
    <May2026MarginWidget
      title="Biggest wins"
      description="Largest victory margins in May 2026 (winner view)"
      metric="biggest-win"
    />
  );
}

export function May2026CloseWinsWidget() {
  return (
    <May2026MarginWidget
      title="Close wins"
      description="Narrowest victories — constituencies decided by the fewest votes"
      metric="close-win"
    />
  );
}

export function May2026BiggestLossesWidget() {
  return (
    <May2026MarginWidget
      title="Biggest losses"
      description="Runners-up defeated by the largest vote gaps (final round)"
      metric="biggest-loss"
    />
  );
}

export function May2026CloseLossesWidget() {
  return (
    <May2026MarginWidget
      title="Close losses"
      description="Runners-up who narrowly missed winning"
      metric="close-loss"
    />
  );
}

export function May2026TvKWinsWidget() {
  const { data, loading, error } = useMay2026Analytics();

  return (
    <DashboardWidgetCard
      title="TVK highlights"
      description="Tamilaga Vettri Kazhagam wins and strong shows"
      viewAllTo="/election-results"
    >
      <AnalyticsShell analytics={data} loading={loading} error={error}>
        {(analytics) => {
          const wins = analytics.tvkHighlights.filter((row) => row.won);
          const others = analytics.tvkHighlights.filter((row) => !row.won);
          const list = wins.length > 0 ? wins : others.slice(0, 5);
          if (list.length === 0) {
            return <DashboardEmptyState message="No TVK candidates in the imported results." />;
          }
          return (
            <ul className="space-y-2">
              {list.map((row) => (
                <li
                  key={row.acNumber}
                  className="flex items-center justify-between gap-2 rounded-md border border-border/70 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{row.constituencyName}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {row.candidateName}
                      {row.district ? ` · ${row.district}` : ""}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    {row.won ? (
                      <Badge className="mb-0.5 bg-primary/15 text-primary">Won</Badge>
                    ) : null}
                    <p className="text-xs font-semibold tabular-nums">{row.votes.toLocaleString()}</p>
                  </div>
                </li>
              ))}
            </ul>
          );
        }}
      </AnalyticsShell>
    </DashboardWidgetCard>
  );
}

export function Bye2026VsMayComparisonWidget() {
  const { data, loading, error } = useByeVsMayComparisons();

  return (
    <DashboardWidgetCard
      title="Bye-election vs May general (AC 35 & 101)"
      description="Party vote share in Madurantakam and Dharapuram — final ECI round"
      viewAllTo="/election-results"
      className="xl:col-span-2"
    >
      {loading ? (
        <PageLoading label="Loading bye vs general comparison…" className="min-h-[12rem] border-0" />
      ) : error ? (
        <DashboardEmptyState message={error} />
      ) : !data || data.length === 0 ? (
        <DashboardEmptyState
          message="Bye or May 2026 results missing. Run import_bye_roundwise_once.py and import_roundwise_once.py"
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {data.map((comparison) => (
            <AcByeVsMayChart key={comparison.acNumber} comparison={comparison} />
          ))}
        </div>
      )}
    </DashboardWidgetCard>
  );
}
