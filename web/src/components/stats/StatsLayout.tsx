import { type LucideIcon } from "lucide-react";
import { type ReactNode, useContext } from "react";
import { Link } from "react-router-dom";

import { FreshnessLine } from "@/components/shared/FreshnessLine";
import {
  ActiveTab,
  SECTION_FRESHNESS,
  type TabId,
  TABS,
} from "@/components/stats/statsTabs";

export type Tile = {
  label: string;
  value: string;
  note: string;
  tab: TabId;
  icon: LucideIcon;
};

export function StatTile({ label, value, note, tab, icon: Icon }: Tile) {
  const target = TABS.find((t) => t.id === tab);
  return (
    <Link
      to={{ search: `?tab=${tab}` }}
      className="group block min-w-0 rounded-xl border border-border bg-card p-4 shadow-card transition-colors hover:border-teal-500/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
      aria-label={`${label}: ${value}, ${note}. Open ${target?.label ?? ""}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="text-xs font-medium text-muted-foreground">{label}</div>
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/10 text-teal-700 transition-colors group-hover:bg-teal-500/20 dark:text-teal-400"
        >
          <Icon className="size-4" />
        </span>
      </div>
      <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
        {value}
      </div>
      <div className="mt-0.5 text-xs text-muted-foreground">{note}</div>
      <div className="mt-2 text-xs font-medium text-teal-700 opacity-80 group-hover:opacity-100 dark:text-teal-400">
        {target?.label} →
      </div>
    </Link>
  );
}

export function ChartCard({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-card sm:p-5">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {note && <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function Section({
  id,
  icon: Icon,
  title,
  source,
  children,
}: {
  id: TabId;
  icon: LucideIcon;
  title: string;
  source: string;
  children: ReactNode;
}) {
  if (useContext(ActiveTab) !== id) return null;
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <Icon
            aria-hidden
            className="size-5 text-teal-600 dark:text-teal-400"
          />
          {title}
        </h2>
        <span className="text-xs text-muted-foreground">{source}</span>
      </div>
      <div className="-mt-2 space-y-0.5">
        {(SECTION_FRESHNESS[id] ?? []).map((key, _, keys) => (
          <FreshnessLine key={key} source={key} showLabel={keys.length > 1} />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">{children}</div>
    </section>
  );
}
