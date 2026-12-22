import { Link } from "react-router-dom";

import {
  formatAgo,
  formatDateTimeIst,
  formatNextCheck,
  getFreshness,
  getFreshnessById,
  type Freshness,
  type FreshnessStatus,
  useSyncJobs,
} from "@/lib/dataFreshness";
import { cn } from "@/lib/utils";

const DOT: Record<FreshnessStatus, string> = {
  ok: "bg-emerald-500",
  delayed: "bg-amber-500",
  stale: "bg-amber-500",
  paused: "bg-muted-foreground",
  fixed: "bg-muted-foreground",
};

function summary(f: Freshness, now: Date): string {
  const parts: string[] = [];
  if (f.dataAsOf) parts.push(`Source checked up to ${f.dataAsOf}`);
  if (f.status === "fixed") {
    parts.push(parts.length ? "not updated" : `${f.source.fixedLabel ?? "Fixed dataset"}, not updated`);
    return parts.join(" · ");
  }
  if (f.lastChecked) parts.push(`checked ${formatAgo(f.lastChecked, now)}`);
  if (f.status === "delayed") parts.push("update delayed");
  if (f.status === "stale") parts.push("last check found a problem");
  switch (f.source.check) {
    case "nightly":
      parts.push("updates nightly");
      break;
    case "monthly":
      parts.push("checked monthly");
      break;
    case "manual":
      parts.push("new editions added by hand");
      break;
    default:
      break;
  }
  if (f.nextCheck && f.source.check !== "manual")
    parts.push(`next ${formatNextCheck(f.nextCheck, now)}`);
  return parts.join(" · ");
}

/** The short form shown on pages; the full summary is in the tooltip. */
function short(f: Freshness, now: Date): string {
  switch (f.status) {
    case "fixed":
      return f.source.fixedLabel ?? "Fixed dataset";
    case "paused":
      return "Paused";
    case "delayed":
      return "Update delayed";
    case "stale":
      return "Last check found a problem";
    default:
      return f.lastChecked ? `Updated ${formatAgo(f.lastChecked, now)}` : summary(f, now);
  }
}

/**
 * One line telling users how fresh a page's data is, linking to its row on the
 * Data freshness page. Renders inline content only, so it can sit inside a <p>.
 */
export function FreshnessLine({
  source,
  showLabel = false,
  className,
}: {
  /** An id from FRESHNESS_SOURCES. */
  source: string;
  /** Start with the source's name, for sections that show more than one line. */
  showLabel?: boolean;
  className?: string;
}) {
  const jobs = useSyncJobs();
  const entry = getFreshnessById(source);
  if (!entry) return null;
  const now = new Date();
  const f = getFreshness(entry, now, jobs);
  return (
    <span className={cn("block text-xs text-muted-foreground", className)}>
      <Link
        to={`/data-freshness#${entry.id}`}
        className="inline-flex items-center gap-1.5 hover:text-foreground hover:underline"
        title={[
          summary(f, now),
          f.lastChecked ? `Last checked ${formatDateTimeIst(f.lastChecked)} IST.` : "",
          "Click to see all sources.",
        ]
          .filter(Boolean)
          .join("\n")}
      >
        <span aria-hidden className={cn("inline-block size-1.5 rounded-full", DOT[f.status])} />
        {showLabel ? `${entry.label}: ${short(f, now)}` : short(f, now)}
      </Link>
    </span>
  );
}
