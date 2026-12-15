import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  CHECK_LABELS,
  formatAgo,
  formatDateTimeIst,
  formatNextCheck,
  getAllFreshness,
  type Freshness,
  type FreshnessStatus,
} from "@/lib/dataFreshness";
import { cn } from "@/lib/utils";

const STATUS: Record<FreshnessStatus, { label: string; className: string }> = {
  ok: {
    label: "Up to date",
    className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  },
  delayed: {
    label: "Delayed",
    className: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  },
  stale: {
    label: "Problem on last check",
    className: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  },
  paused: { label: "Paused", className: "bg-muted text-muted-foreground" },
  fixed: { label: "Fixed dataset", className: "bg-muted text-muted-foreground" },
};

function StatusBadge({ status }: { status: FreshnessStatus }) {
  const s = STATUS[status];
  return (
    <span
      className={cn(
        "inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium",
        s.className,
      )}
    >
      {s.label}
    </span>
  );
}

function SourceRow({ f, now }: { f: Freshness; now: Date }) {
  const { source } = f;
  return (
    <tr id={source.id} className="scroll-mt-4 border-t border-border align-top target:bg-teal-500/10">
      <td className="py-3 pr-4">
        <div className="font-medium text-foreground">
          {source.page ? (
            <Link to={source.page.to} className="hover:underline">
              {source.label}
            </Link>
          ) : (
            source.label
          )}
        </div>
        <div className="text-xs text-muted-foreground">{source.covers}</div>
        <a
          href={source.source.href}
          target="_blank"
          rel="noreferrer"
          className="text-xs text-teal-700 hover:underline dark:text-teal-400"
        >
          {source.source.name}
        </a>
      </td>
      <td className="py-3 pr-4">{source.publishes}</td>
      <td className="py-3 pr-4">
        {CHECK_LABELS[source.check]}
        {source.checkNote ? (
          <div className="mt-0.5 text-xs text-muted-foreground">{source.checkNote}</div>
        ) : null}
      </td>
      <td className="py-3 pr-4 whitespace-nowrap tabular-nums">{f.dataAsOf ?? "–"}</td>
      <td className="py-3 pr-4 tabular-nums">
        {f.lastChecked ? (
          <>
            {formatAgo(f.lastChecked, now)}
            <div className="whitespace-nowrap text-xs text-muted-foreground">
              {formatDateTimeIst(f.lastChecked)}
            </div>
          </>
        ) : (
          "–"
        )}
      </td>
      <td className="py-3 pr-4 whitespace-nowrap tabular-nums">
        {source.check === "manual"
          ? "When a new edition is out"
          : f.nextCheck
            ? formatNextCheck(f.nextCheck, now)
            : "–"}
      </td>
      <td className="py-3">
        <StatusBadge status={f.status} />
      </td>
    </tr>
  );
}

function SourceTable({ rows, now, label }: { rows: Freshness[]; now: Date; label: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[56rem] text-left text-sm text-muted-foreground">
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr className="text-xs uppercase tracking-wide text-muted-foreground">
            <th scope="col" className="pb-2 pr-4 font-medium">Source</th>
            <th scope="col" className="pb-2 pr-4 font-medium">Publisher updates</th>
            <th scope="col" className="pb-2 pr-4 font-medium">We check</th>
            <th scope="col" className="pb-2 pr-4 font-medium">Data as of</th>
            <th scope="col" className="pb-2 pr-4 font-medium">Last checked</th>
            <th scope="col" className="pb-2 pr-4 font-medium">Next check</th>
            <th scope="col" className="pb-2 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((f) => (
            <SourceRow key={f.source.id} f={f} now={now} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DataFreshnessPage() {
  const now = new Date();
  const all = getAllFreshness(now);
  const live = all.filter((f) => f.source.check !== "paused");
  const paused = all.filter((f) => f.source.check === "paused");
  const { hash } = useLocation();

  // The page lives in a scroll container, so jump to a linked row by hand.
  useEffect(() => {
    if (!hash) return;
    document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: "center" });
  }, [hash]);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 pb-6">
      <Card>
        <CardContent className="space-y-2 pt-6 text-sm leading-relaxed text-muted-foreground">
          <p>
            Data is fetched from official sources every night at <strong>11 pm IST</strong> and the
            site is rebuilt a few minutes later. Each source keeps its own pace: press releases change
            daily, while most statistics are published once a year, so a recent check does not always
            mean newer figures.
          </p>
          <p>
            <strong>Data as of</strong> is the latest period the data covers.{" "}
            <strong>Last checked</strong> is when we last asked the source for new data. Times are in
            IST.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sources on this site</CardTitle>
        </CardHeader>
        <CardContent>
          <SourceTable rows={live} now={now} label="Sources on this site and how fresh they are" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Paused sections</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            These sections are hidden on the site for now and are not refreshed. They will be checked
            nightly again when they come back.
          </p>
          <SourceTable rows={paused} now={now} label="Paused sources" />
        </CardContent>
      </Card>
    </div>
  );
}
