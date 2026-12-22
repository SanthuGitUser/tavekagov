

import { Badge } from "@/components/ui/badge";
import { type ByeVsMayAcComparison } from "@/lib/dashboardElectionWidgetData";
import { getPartyFlagUrl } from "@/lib/partyFlagUtils";

function GroupedShareBars({ row, maxShare }: { row: ByeVsMayAcComparison["parties"][number]; maxShare: number }) {
  const flagUrl = getPartyFlagUrl(row.party);
  const mayWidth = maxShare > 0 ? (row.mayShare / maxShare) * 100 : 0;
  const byeWidth = maxShare > 0 ? (row.byeShare / maxShare) * 100 : 0;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2 text-xs font-medium">
        {flagUrl ? (
          <img src={flagUrl} alt="" className="h-4 w-6 rounded border border-border/60 object-cover" />
        ) : null}
        <span>{row.party}</span>
      </div>
      <div className="grid gap-1 sm:grid-cols-2">
        <div className="space-y-0.5">
          <div className="flex justify-between text-[10px] text-muted-foreground">
            <span>May 2026 general</span>
            <span className="tabular-nums">{row.mayShare.toFixed(1)}%</span>
          </div>
          <div className="h-2 rounded-full bg-muted">
            <div
              className="h-2 rounded-full bg-primary/85"
              style={{ width: `${Math.max(row.mayShare > 0 ? 4 : 0, mayWidth)}%` }}
            />
          </div>
        </div>
        <div className="space-y-0.5">
          <div className="flex justify-between text-[10px] text-muted-foreground">
            <span>Oct 2026 bye</span>
            <span className="tabular-nums">{row.byeShare.toFixed(1)}%</span>
          </div>
          <div className="h-2 rounded-full bg-muted">
            <div
              className="h-2 rounded-full bg-amber-500/80"
              style={{ width: `${Math.max(row.byeShare > 0 ? 4 : 0, byeWidth)}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function AcByeVsMayChart({ comparison }: { comparison: ByeVsMayAcComparison }) {
  const maxShare = Math.max(
    ...comparison.parties.flatMap((row) => [row.mayShare, row.byeShare]),
    1,
  );

  return (
    <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">
            {comparison.constituencyName}{" "}
            <span className="font-normal text-muted-foreground">(AC {comparison.acNumber})</span>
          </h3>
          {comparison.district ? (
            <p className="text-xs text-muted-foreground">{comparison.district}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-1.5 text-[10px]">
          <Badge variant="outline" className="tabular-nums">
            May lead: {comparison.mayLeadingParty}
          </Badge>
          <Badge variant="secondary" className="tabular-nums">
            Bye lead: {comparison.byeLeadingParty}
          </Badge>
        </div>
      </div>
      <div className="space-y-3">
        {comparison.parties.map((row) => (
          <GroupedShareBars key={row.party} row={row} maxShare={maxShare} />
        ))}
      </div>
      <p className="mt-3 text-[10px] text-muted-foreground">
        Vote share from final ECI round · May total {comparison.mayTotalVotes.toLocaleString()} · Bye total{" "}
        {comparison.byeTotalVotes.toLocaleString()}
      </p>
    </div>
  );
}
