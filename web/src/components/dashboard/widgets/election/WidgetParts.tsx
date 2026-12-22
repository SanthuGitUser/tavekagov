import { type ReactNode } from "react";

import { DashboardEmptyState } from "@/components/dashboard/DashboardWidgetCard";
import { PageLoading } from "@/components/shared/PageLoading";
import { type May2026DashboardAnalytics } from "@/lib/dashboardElectionWidgetData";
import { getPartyFlagUrl } from "@/lib/partyFlagUtils";

export function PartyBarRow({
  party,
  value,
  maxValue,
  suffix,
}: {
  party: string;
  value: number;
  maxValue: number;
  suffix: string;
}) {
  const flagUrl = getPartyFlagUrl(party);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex min-w-0 items-center gap-2">
          {flagUrl ? (
            <img
              src={flagUrl}
              alt=""
              className="h-5 w-8 shrink-0 rounded border border-border/60 object-cover"
            />
          ) : null}
          <span className="truncate font-medium">{party}</span>
        </span>
        <span className="shrink-0 tabular-nums text-muted-foreground">
          {value.toLocaleString()}{suffix}
        </span>
      </div>
      <div className="h-2 rounded-full bg-muted">
        <div
          className="h-2 rounded-full bg-primary/80"
          style={{ width: `${Math.max(6, (value / maxValue) * 100)}%` }}
        />
      </div>
    </div>
  );
}

export function AnalyticsShell({
  analytics,
  loading,
  error,
  children,
}: {
  analytics: May2026DashboardAnalytics | null;
  loading: boolean;
  error: string | null;
  children: (data: May2026DashboardAnalytics) => ReactNode;
}) {
  if (loading) return <PageLoading label="Loading May 2026 results…" className="min-h-[10rem] border-0" />;
  if (error) return <DashboardEmptyState message={error} />;
  if (!analytics || analytics.constituencyCount === 0) {
    return (
      <DashboardEmptyState
        message="No May 2026 results in the repo yet. Run python TN-Election-Results/import_roundwise_once.py"
      />
    );
  }
  return children(analytics);
}
