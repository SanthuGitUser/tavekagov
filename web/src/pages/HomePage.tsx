import { format, parseISO } from "date-fns";
import {
  ArrowRight,
  ChartLine,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Search,
  ShieldCheck,
  Sparkles,
  Vote,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import headline from "virtual:tn-stats-headline";

import { openCommandPalette } from "@/lib/commandPalette";
import { formatAgo, formatDateIst, formatDateTimeIst, useSyncJobs, whatsNew } from "@/lib/dataFreshness";
import { useHomeSummary } from "@/lib/homeSummary";
import type { HomeSummary } from "@/lib/runtimeData";
import { cn } from "@/lib/utils";

type Feed = HomeSummary["dipr"];
type Item = Feed["latest"][number];

function formatDay(iso: string, pattern = "d MMM yyyy"): string {
  if (!iso) return "";
  try {
    return format(parseISO(iso), pattern);
  } catch {
    return iso;
  }
}

const numberFormat = new Intl.NumberFormat("en-IN");

/** Colours match each section's tab in the top menu. */
const TONES = {
  blue: {
    icon: "bg-blue-600 text-white",
    soft: "bg-blue-50 text-blue-800 dark:bg-blue-950/50 dark:text-blue-200",
    link: "text-blue-700 hover:text-blue-800 dark:text-blue-300",
    ring: "hover:ring-blue-200 dark:hover:ring-blue-900",
  },
  emerald: {
    icon: "bg-emerald-600 text-white",
    soft: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200",
    link: "text-emerald-700 hover:text-emerald-800 dark:text-emerald-300",
    ring: "hover:ring-emerald-200 dark:hover:ring-emerald-900",
  },
  amber: {
    icon: "bg-amber-600 text-white",
    soft: "bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200",
    link: "text-amber-700 hover:text-amber-800 dark:text-amber-300",
    ring: "hover:ring-amber-200 dark:hover:ring-amber-900",
  },
  teal: {
    icon: "bg-teal-600 text-white",
    soft: "bg-teal-50 text-teal-800 dark:bg-teal-950/50 dark:text-teal-200",
    link: "text-teal-700 hover:text-teal-800 dark:text-teal-300",
    ring: "hover:ring-teal-200 dark:hover:ring-teal-900",
  },
  violet: {
    icon: "bg-violet-600 text-white",
    soft: "bg-violet-50 text-violet-800 dark:bg-violet-950/50 dark:text-violet-200",
    link: "text-violet-700 hover:text-violet-800 dark:text-violet-300",
    ring: "hover:ring-violet-200 dark:hover:ring-violet-900",
  },
} as const;
type Tone = keyof typeof TONES;

const SOURCES: {
  key: "dipr" | "gov" | "dvac";
  title: string;
  description: string;
  to: string;
  /** Label under the number in the stats row. */
  statLabel: string;
  icon: LucideIcon;
  tone: Tone;
}[] = [
  {
    key: "dipr",
    title: "Press releases",
    description: "Press releases from the Department of Information and Public Relations.",
    to: "/press-releases",
    statLabel: "DIPR press releases",
    icon: FileText,
    tone: "blue",
  },
  {
    key: "gov",
    title: "Photo releases",
    description: "Photo press releases from tn.gov.in, tagged by minister and department.",
    to: "/gov-press-releases",
    statLabel: "tn.gov.in photo releases",
    icon: ImageIcon,
    tone: "emerald",
  },
  {
    key: "dvac",
    title: "DVAC",
    description: "Vigilance and Anti-Corruption press releases: traps, arrests and judgements.",
    to: "/dvac-press-releases",
    statLabel: "DVAC vigilance releases",
    icon: ShieldCheck,
    tone: "amber",
  },
];

/** Date of the newest release, which can be older than the last sync when nothing new was published. */
function latestOverall(summary: HomeSummary): string {
  return [summary.dipr.latestDate, summary.gov.latestDate, summary.dvac.latestDate].sort().at(-1) ?? "";
}

function IconTile({ icon: Icon, tone, className }: { icon: LucideIcon; tone: Tone; className?: string }) {
  return (
    <span className={cn("inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", TONES[tone].icon, className)}>
      <Icon className="h-[18px] w-[18px]" />
    </span>
  );
}

function Hero() {
  const summary = useHomeSummary();
  const latest = latestOverall(summary);
  const { runAt } = whatsNew(useSyncJobs());
  const total = summary.dipr.total + summary.gov.total + summary.dvac.total;
  return (
    <section className="relative overflow-hidden rounded-2xl border border-border/70 bg-card px-6 py-8 shadow-card sm:px-10 sm:py-12">
      {/* Soft colour wash in the section colours. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gradient-to-br from-blue-400/25 via-emerald-300/20 to-violet-400/20 blur-3xl"
      />
      <div className="relative max-w-4xl space-y-5">
        <p className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          {runAt ? `Updated ${formatDateIst(runAt)} · ` : ""}Latest release {formatDay(latest)}
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Tamil Nadu government updates,{" "}
          <span className="whitespace-nowrap text-primary">in one place.</span>
        </h1>
        <p className="max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          {numberFormat.format(total)} press releases, photo releases and vigilance reports collected daily
          from official Tamil Nadu government sources, searchable by date, department and minister.
        </p>
        <button
          type="button"
          onClick={openCommandPalette}
          className="flex h-12 w-full max-w-xl items-center gap-3 rounded-xl border border-border bg-background px-4 text-left text-sm text-muted-foreground shadow-card transition-shadow hover:shadow-card-hover"
        >
          <Search className="h-4 w-4 shrink-0" />
          <span className="flex-1">Search releases, departments, ministers…</span>
          <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 text-[11px] font-medium sm:inline">Ctrl K</kbd>
        </button>
      </div>
    </section>
  );
}

/** What the latest nightly sync added, from Sync-Config/last-sync.json. */
function WhatsNew() {
  const { runAt, items } = whatsNew(useSyncJobs());
  if (!runAt) return null;
  return (
    <section
      aria-labelledby="whats-new-heading"
      className="flex flex-col gap-3 rounded-xl border border-border/70 bg-card p-4 shadow-card sm:flex-row sm:items-center"
    >
      <div className="flex min-w-0 items-center gap-3 sm:w-64 sm:shrink-0">
        <IconTile icon={Sparkles} tone="emerald" />
        <div className="min-w-0">
          <h2 id="whats-new-heading" className="font-semibold leading-tight text-foreground">What's new</h2>
          <p className="text-xs text-muted-foreground">
            <span title={formatDateTimeIst(runAt)}>Last sync {formatAgo(runAt)}</span>
          </p>
        </div>
      </div>
      {items.length > 0 ? (
        <ul className="flex min-w-0 flex-1 flex-wrap gap-2">
          {items.map(({ source, text }) => {
            const chip = (
              <>
                <span className="font-semibold text-foreground">{text}</span>
                {!source.unit && <span className="text-muted-foreground">{source.label}</span>}
              </>
            );
            const className =
              "inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-sm";
            return (
              <li key={`${source.id}-${text}`}>
                {source.page ? (
                  <Link
                    to={source.page.to}
                    viewTransition
                    className={cn(className, "transition-colors hover:border-emerald-400/70")}
                  >
                    {chip}
                  </Link>
                ) : (
                  <span className={className}>{chip}</span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="flex-1 text-sm text-muted-foreground">Nothing new in the last sync.</p>
      )}
      <Link
        to="/data-freshness"
        viewTransition
        className={cn("inline-flex shrink-0 items-center gap-1 text-sm font-semibold", TONES.emerald.link)}
      >
        Data freshness
        <ArrowRight className="h-4 w-4" />
      </Link>
    </section>
  );
}

function Stats() {
  const summary = useHomeSummary();
  const tiles = SOURCES.map((source) => ({ ...source, feed: summary[source.key] }));
  return (
    <section aria-label="At a glance" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map(({ key, statLabel, icon, tone, feed, to }) => (
        <Link
          key={key}
          to={to}
          viewTransition
          className={cn(
            "group flex items-center gap-3 rounded-xl border border-border/70 bg-card p-4 shadow-card ring-1 ring-transparent transition-all hover:shadow-card-hover",
            TONES[tone].ring,
          )}
        >
          <IconTile icon={icon} tone={tone} />
          <div className="min-w-0">
            <p className="text-2xl font-bold tabular-nums tracking-tight text-foreground">
              {numberFormat.format(feed.total)}
            </p>
            <p className="text-xs leading-tight text-muted-foreground">{statLabel}</p>
          </div>
        </Link>
      ))}
      <Link
        to="/election-results"
        viewTransition
        className={cn(
          "group flex items-center gap-3 rounded-xl border border-border/70 bg-card p-4 shadow-card ring-1 ring-transparent transition-all hover:shadow-card-hover",
          TONES.violet.ring,
        )}
      >
        <IconTile icon={Vote} tone="violet" />
        <div className="min-w-0">
          <p className="text-2xl font-bold tabular-nums tracking-tight text-foreground">234</p>
          <p className="text-xs leading-tight text-muted-foreground">Assembly constituencies, 2026</p>
        </div>
      </Link>
    </section>
  );
}

function LatestList({ items, tone, withImages }: { items: Item[]; tone: Tone; withImages?: boolean }) {
  if (items.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">Nothing yet.</p>;
  }
  return (
    <ul className="divide-y divide-border/70">
      {items.map((item) => (
        <li key={`${item.date}-${item.href}-${item.title}`}>
          <a
            href={item.href || undefined}
            target="_blank"
            rel="noreferrer"
            className="group flex items-start gap-3 py-2.5"
          >
            {withImages && item.image ? (
              <img
                src={item.image}
                alt=""
                loading="lazy"
                decoding="async"
                // Hidden on phones: these are full-size photos (up to ~1 MB each) from
                // tn.gov.in, and lazy images that are not displayed are not downloaded.
                className="hidden h-12 w-16 shrink-0 rounded-md bg-muted object-cover sm:block"
              />
            ) : null}
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-medium leading-snug text-foreground [overflow-wrap:anywhere] group-hover:underline">
                {item.title}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <span className="tabular-nums">{formatDay(item.date)}</span>
                {item.tag ? (
                  <span className={cn("min-w-0 max-w-full truncate rounded px-1.5 py-0.5", TONES[tone].soft)}>{item.tag}</span>
                ) : null}
              </p>
            </div>
            <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/50 group-hover:text-muted-foreground" />
          </a>
        </li>
      ))}
    </ul>
  );
}

function SourceCard({ source }: { source: (typeof SOURCES)[number] }) {
  const feed = useHomeSummary()[source.key];
  const tone = TONES[source.tone];
  return (
    <article className="flex min-w-0 flex-col rounded-xl border border-border/70 bg-card shadow-card">
      <header className="flex items-start gap-3 border-b border-border/70 p-4">
        <IconTile icon={source.icon} tone={source.tone} />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold leading-tight text-foreground">{source.title}</h2>
          <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{source.description}</p>
        </div>
      </header>
      <div className="flex-1 px-4">
        <p className="pt-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Latest</p>
        <LatestList items={feed.latest.slice(0, 4)} tone={source.tone} withImages={source.key === "gov"} />
      </div>
      <footer className="flex items-center justify-between gap-3 border-t border-border/70 px-4 py-3 text-xs">
        <span className="text-muted-foreground">
          Since {formatDay(feed.firstDate, "MMM yyyy")} · {numberFormat.format(feed.days)} days
        </span>
        <Link to={source.to} viewTransition className={cn("inline-flex items-center gap-1 font-semibold", tone.link)}>
          View all
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </footer>
    </article>
  );
}

const decimal1 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });
const decimal2 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** Headline state statistics, each linking to its tab on the stats page. */
function NumbersStrip() {
  const pct = (v: number | null) => (v === null ? "–" : `${decimal1.format(v)}%`);
  const lakhCrore = (v: number | null) => (v === null ? "–" : `₹${decimal2.format(v)} lakh cr`);
  const figures = [
    { label: "State GDP", value: lakhCrore(headline.gsdp.value), note: headline.gsdp.year, tab: "economy" },
    { label: "Real growth", value: pct(headline.growth.value), note: headline.growth.year, tab: "economy" },
    ...(headline.debt
      ? [{ label: "State debt", value: lakhCrore(headline.debt.value), note: `March ${headline.debt.year}`, tab: "finance" }]
      : []),
    {
      label: "Inflation",
      value: pct(headline.inflation.value),
      note: headline.inflation.month ? formatDay(`${headline.inflation.month}-01`, "MMM yyyy") : "",
      tab: "prices",
    },
    { label: "Unemployment", value: pct(headline.unemployment.value), note: `${headline.unemployment.year}, age 15+`, tab: "jobs" },
  ];
  return (
    <section
      aria-labelledby="tn-numbers-heading"
      className="rounded-xl border border-teal-200/70 bg-gradient-to-r from-teal-50 to-card p-5 shadow-card dark:border-teal-900/60 dark:from-teal-950/40"
    >
      <div className="flex flex-wrap items-center gap-3">
        <IconTile icon={ChartLine} tone="teal" />
        <div className="min-w-0 flex-1">
          <h2 id="tn-numbers-heading" className="font-semibold text-foreground">Tamil Nadu in numbers</h2>
          <p className="text-sm text-muted-foreground">
            Economy, districts, state finances, prices, jobs, schools, health and energy, from MoSPI, the RBI and the state DES.
          </p>
        </div>
        <Link to="/stats" viewTransition className={cn("inline-flex items-center gap-1 text-sm font-semibold", TONES.teal.link)}>
          All statistics
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {figures.map((f) => (
          <Link
            key={f.label}
            to={`/stats?tab=${f.tab}`}
            viewTransition
            className="min-w-0 rounded-lg border border-border/70 bg-card px-3 py-2.5 transition-colors hover:border-teal-400/70"
          >
            <p className="text-xs text-muted-foreground">{f.label}</p>
            <p className="text-lg font-bold tabular-nums tracking-tight text-foreground">{f.value}</p>
            <p className="truncate text-[11px] text-muted-foreground">{f.note}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

function ElectionBanner() {
  return (
    <Link
      to="/election-results"
      viewTransition
      className="group flex flex-col gap-4 rounded-xl border border-violet-200/70 bg-gradient-to-r from-violet-50 to-card p-5 shadow-card transition-shadow hover:shadow-card-hover sm:flex-row sm:items-center dark:border-violet-900/60 dark:from-violet-950/40"
    >
      <IconTile icon={Vote} tone="violet" className="h-11 w-11" />
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold text-foreground">2026 Assembly election results</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Round-by-round counting and booth-level Form 20 results for all 234 constituencies.
        </p>
      </div>
      <span className="inline-flex items-center gap-1 text-sm font-semibold text-violet-700 dark:text-violet-300">
        Explore results
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

export function HomePage() {
  return (
    <div className="mx-auto flex w-full max-w-[112rem] flex-col gap-5 pb-6">
      <Hero />
      <WhatsNew />
      <NumbersStrip />
      <Stats />
      <section aria-label="Latest from each source" className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-3">
        {SOURCES.map((source) => (
          <SourceCard key={source.key} source={source} />
        ))}
      </section>
      <ElectionBanner />
      <p className="text-center text-xs text-muted-foreground">
        Data is collected from official sources (dipr.tn.gov.in, tn.gov.in, dvac.tn.gov.in) and
        links back to the original documents.{" "}
        <Link to="/about" className="font-medium text-foreground underline-offset-2 hover:underline">
          About this project
        </Link>
      </p>
    </div>
  );
}
