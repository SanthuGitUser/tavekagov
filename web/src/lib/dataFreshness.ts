/**
 * When each data source was last checked, how often it updates, and when it is next
 * checked. Timestamps come from Sync-Config/last-sync.json, which every sync rewrites
 * (the nightly sync on the Oracle Cloud VM, see docs/GITHUB_ACTIONS.md), so a deploy
 * always carries the latest checkpoints. Times relative to "now" are worked out in the
 * browser so they stay right between deploys.
 */
import lastSync from "../../../Sync-Config/last-sync.json";

/** How often our sync looks at the source. */
export type CheckCadence =
  /** Every night at 23:00 IST (scripts/sync-all.ps1 from cron). */
  | "nightly"
  /** The nightly run skips the job unless 28 days have passed (MoSPI). */
  | "monthly"
  /** Converted from files saved by hand; the nightly run only flags new editions. */
  | "manual"
  /** Hidden section, not refreshed (web/src/lib/pausedSections.ts). */
  | "paused"
  /** A one-off dataset that will not change (for example an election). */
  | "fixed";

export type FreshnessSource = {
  /** Anchor on the freshness page; also the key pages pass to FreshnessLine. */
  id: string;
  /** Key in last-sync.json `jobs`, when the source has a sync job. */
  job?: string;
  label: string;
  /** What the source covers, in a few words. */
  covers: string;
  /** Page that shows it, when the page is visible. */
  page?: { to: string; label: string };
  source: { name: string; href: string };
  /** How often the original publisher puts out new data. */
  publishes: string;
  check: CheckCadence;
  /** For a fixed source: what to call it on pages instead of "Fixed dataset". */
  fixedLabel?: string;
  /** Extra detail on how it is checked, shown on the freshness page. */
  checkNote?: string;
  /** What one item is called, for counts of new items ("press release", "press releases"). */
  unit?: readonly [singular: string, plural: string];
};

export const NIGHTLY_HOUR_IST = 23;
/** MoSPI's sync skips itself when the last run was less than this many days ago. */
export const MONTHLY_INTERVAL_DAYS = 28;

export const FRESHNESS_SOURCES: readonly FreshnessSource[] = [
  {
    id: "dipr",
    job: "dipr_press_releases",
    label: "Press releases",
    covers: "DIPR press releases by department",
    page: { to: "/press-releases", label: "Press Releases" },
    source: { name: "dipr.tn.gov.in", href: "https://dipr.tn.gov.in/press-release1.html" },
    publishes: "Daily",
    check: "nightly",
    unit: ["press release", "press releases"],
  },
  {
    id: "gov-press-images",
    job: "gov_press_release_images",
    label: "Photo releases",
    covers: "Government press release images",
    page: { to: "/gov-press-releases", label: "Photo releases" },
    source: { name: "tn.gov.in", href: "https://www.tn.gov.in/press_release.php" },
    publishes: "Daily",
    check: "nightly",
    unit: ["press release image", "press release images"],
  },
  {
    id: "dvac",
    job: "dvac_press_releases",
    label: "DVAC press releases",
    covers: "Vigilance and Anti-Corruption press releases",
    page: { to: "/dvac-press-releases", label: "DVAC Press Releases" },
    source: { name: "dvac.tn.gov.in", href: "https://www.dvac.tn.gov.in/Press_Release.html" },
    publishes: "A few times a month",
    check: "nightly",
    unit: ["DVAC release", "DVAC releases"],
  },
  {
    id: "districts",
    job: "districts",
    label: "District profiles",
    covers: "Area, population and websites of the 38 districts",
    page: { to: "/districts", label: "Districts" },
    source: { name: "tn.gov.in", href: "https://www.tn.gov.in/district_list.php" },
    publishes: "Rarely",
    check: "nightly",
  },
  {
    id: "constituencies",
    job: "constituencies",
    label: "Constituencies",
    covers: "17th Legislative Assembly constituencies and members",
    page: { to: "/constituencies", label: "Constituencies" },
    source: {
      name: "assembly.tn.gov.in",
      href: "https://assembly.tn.gov.in/17thassembly_members.php",
    },
    publishes: "Rarely",
    check: "nightly",
  },
  {
    id: "mospi",
    job: "mospi_stats",
    label: "State statistics (MoSPI)",
    covers:
      "GSDP, prices, jobs, factories, schools, household spending, health and renewable energy",
    page: { to: "/stats", label: "Tamil Nadu in numbers" },
    source: { name: "MoSPI", href: "https://www.mospi.gov.in/" },
    publishes: "Monthly to every few years, by survey",
    check: "monthly",
    checkNote: `Checked every ${MONTHLY_INTERVAL_DAYS} days; most figures change once a year or less.`,
  },
  {
    id: "district-inflation",
    job: "district_inflation",
    label: "District inflation",
    covers: "Consumer price inflation by district",
    page: { to: "/stats?tab=districts", label: "Tamil Nadu in numbers: Districts" },
    source: { name: "des.tn.gov.in", href: "https://des.tn.gov.in/" },
    publishes: "Monthly",
    check: "nightly",
  },
  {
    id: "district-income",
    job: "district_income",
    label: "District incomes",
    covers: "Output and income per person by district",
    page: { to: "/stats?tab=districts", label: "Tamil Nadu in numbers: Districts" },
    source: { name: "Dept. of Economics and Statistics", href: "https://des.tn.gov.in/" },
    publishes: "Yearly",
    check: "manual",
    checkNote:
      "The report is downloaded by hand. The nightly sync checks whether a newer edition is listed.",
  },
  {
    id: "rbi",
    job: "rbi_state_finances",
    label: "State finances (RBI)",
    covers: "Debt, deficits, revenue and spending",
    page: { to: "/stats?tab=finance", label: "Tamil Nadu in numbers: Finances" },
    source: {
      name: "RBI State Finances",
      href: "https://www.rbi.org.in/Scripts/AnnualPublications.aspx?head=State+Finances+%3a+A+Study+of+Budgets",
    },
    publishes: "Yearly",
    check: "manual",
    checkNote:
      "RBI blocks automated downloads, so the files are saved by hand. The nightly sync checks whether a newer edition is listed.",
  },
  {
    id: "budget",
    label: "State budget",
    covers: "2026-27 Revised Budget by department and scheme",
    page: { to: "/stats?tab=budget", label: "Tamil Nadu in numbers: Budget" },
    source: { name: "Finance Department", href: "https://financedept.tn.gov.in/en/" },
    publishes: "Yearly",
    check: "fixed",
    fixedLabel: "Revised Budget, August 2026",
  },
  {
    id: "election-results",
    label: "Election results",
    covers: "2026 Assembly election: round-wise counts and Form 20",
    page: { to: "/election-results", label: "Election Results" },
    source: { name: "ECI", href: "https://results.eci.gov.in/" },
    publishes: "Once, after the election",
    check: "fixed",
  },
  {
    id: "mla",
    label: "MLA profiles",
    covers: "2026 winners: assets, cases and education",
    page: { to: "/mla", label: "MLA" },
    source: {
      name: "myneta.info",
      href: "https://myneta.info/tamilnadu2026/",
    },
    publishes: "Once, after the election",
    check: "fixed",
  },
  // Paused sections: hidden on the site and not refreshed.
  {
    id: "news",
    job: "news",
    label: "News",
    covers: "Tamil Nadu news headlines",
    source: { name: "NewsData.io", href: "https://newsdata.io/" },
    publishes: "Continuously",
    check: "paused",
  },
  {
    id: "government-orders",
    job: "government_orders",
    label: "Government orders",
    covers: "Department G.O.s",
    source: { name: "tn.gov.in", href: "https://www.tn.gov.in/" },
    publishes: "Daily",
    check: "paused",
  },
  {
    id: "transfers",
    job: "ias_transfers_postings",
    label: "IAS transfers and postings",
    covers: "Transfer and posting orders",
    source: { name: "tnsectdemo.tn.gov.in", href: "https://tnsectdemo.tn.gov.in/" },
    publishes: "Weekly",
    check: "paused",
  },
  {
    id: "finance-notifications",
    job: "finance_notifications",
    label: "Finance notifications",
    covers: "Finance Department notifications",
    source: { name: "financedept.tn.gov.in", href: "https://www.financedept.tn.gov.in/" },
    publishes: "Weekly",
    check: "paused",
  },
  {
    id: "schemes",
    job: "govt_schemes",
    label: "Government schemes",
    covers: "State welfare schemes",
    source: { name: "myScheme", href: "https://www.myscheme.gov.in/" },
    publishes: "Occasionally",
    check: "paused",
  },
  {
    id: "magazine",
    job: "tva_magazine",
    label: "Tamil Arasu magazine",
    covers: "Magazine issues",
    source: { name: "Tamil Digital Library", href: "https://www.tamildigitallibrary.in/" },
    publishes: "Monthly",
    check: "paused",
  },
  {
    id: "ministers",
    job: "ministers",
    label: "Ministers",
    covers: "Council of Ministers and portfolios",
    page: { to: "/ministers", label: "Ministers" },
    source: { name: "tn.gov.in", href: "https://www.tn.gov.in/minister_list.php" },
    publishes: "When the cabinet changes",
    check: "nightly",
  },
  {
    id: "departments",
    job: "departments",
    label: "Departments",
    covers: "Department directory",
    source: { name: "tn.gov.in", href: "https://www.tn.gov.in/" },
    publishes: "Rarely",
    check: "paused",
  },
];

export type SyncJob = {
  last_sync_at?: string;
  synced_through?: string;
  health_status?: string;
  edition?: string;
  latest_month?: string;
  /** Items the job's latest run added (sync_health.py). */
  last_added?: number;
  previous_edition?: string;
  previous_latest_month?: string;
};

const JOBS = (lastSync as { jobs: Record<string, SyncJob> }).jobs;

export type FreshnessStatus = "ok" | "delayed" | "stale" | "paused" | "fixed";

export type Freshness = {
  source: FreshnessSource;
  lastChecked: Date | null;
  /** Latest period the data covers, when the sync records it. */
  dataAsOf: string | null;
  /** Next scheduled check, or null when nothing is scheduled. */
  nextCheck: Date | null;
  status: FreshnessStatus;
};

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** IST is UTC+05:30 all year. */
const IST_OFFSET_MS = 5.5 * HOUR;

/** The next 23:00 IST strictly after `now`. */
export function nextNightlyRun(now: Date): Date {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const runIst = Date.UTC(
    ist.getUTCFullYear(),
    ist.getUTCMonth(),
    ist.getUTCDate(),
    NIGHTLY_HOUR_IST,
  );
  let run = runIst - IST_OFFSET_MS;
  if (run <= now.getTime()) run += DAY;
  return new Date(run);
}

function parseDate(value: string | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatMonth(yyyyMm: string): string {
  const [y, m] = yyyyMm.split("-").map(Number);
  if (!y || !m) return yyyyMm;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function dataAsOf(job: SyncJob | undefined): string | null {
  if (!job) return null;
  if (job.synced_through) return formatDateIst(new Date(`${job.synced_through}T12:00:00+05:30`));
  if (job.latest_month) return formatMonth(job.latest_month);
  if (job.edition) return formatEdition(job.edition);
  return null;
}

/** "2023-24" (a financial year) stays as it is; "2026-01" (a monthly edition) becomes "Jan 2026 edition". */
export function formatEdition(edition: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(edition);
  if (!match) return edition;
  const [, year, tail] = match;
  const isFinancialYear = (Number(year) + 1) % 100 === Number(tail);
  return isFinancialYear ? edition : `${formatMonth(edition)} edition`;
}

export function getFreshness(
  source: FreshnessSource,
  now: Date = new Date(),
  jobs: Record<string, SyncJob> = JOBS,
): Freshness {
  const job = source.job ? jobs[source.job] : undefined;
  const lastChecked = parseDate(job?.last_sync_at);
  const base = { source, lastChecked, dataAsOf: dataAsOf(job) };

  if (source.check === "paused") return { ...base, nextCheck: null, status: "paused" };
  if (source.check === "fixed") return { ...base, nextCheck: null, status: "fixed" };

  let nextCheck = nextNightlyRun(now);
  if (source.check === "monthly" && lastChecked) {
    const due = new Date(lastChecked.getTime() + MONTHLY_INTERVAL_DAYS * DAY);
    if (due > nextCheck) nextCheck = nextNightlyRun(new Date(due.getTime() - 1));
  }

  // Allowed age before the source counts as late: a missed nightly run shows after
  // about a day and a half. Monthly checks get a week's grace, and so do sources that
  // publish a new edition about once a year: one missed night says nothing about them.
  const allowedAge =
    source.check === "monthly"
      ? (MONTHLY_INTERVAL_DAYS + 7) * DAY
      : source.check === "manual"
        ? 7 * DAY
        : 36 * HOUR;
  const late = !lastChecked || now.getTime() - lastChecked.getTime() > allowedAge;
  const health = job?.health_status;
  const status: FreshnessStatus =
    health && health !== "ok" ? "stale" : late ? "delayed" : "ok";

  return { ...base, nextCheck, status };
}

export function getAllFreshness(now: Date = new Date()): Freshness[] {
  return FRESHNESS_SOURCES.map((s) => getFreshness(s, now));
}

export function getFreshnessById(id: string): FreshnessSource | undefined {
  return FRESHNESS_SOURCES.find((s) => s.id === id);
}

export const CHECK_LABELS: Record<CheckCadence, string> = {
  nightly: "Nightly, 11 pm IST",
  monthly: "Monthly",
  manual: "New editions added by hand",
  paused: "Paused",
  fixed: "Not updated (fixed dataset)",
};

/** "15 Dec 2026" in IST. */
export function formatDateIst(date: Date): string {
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

/** "15 Dec 2026, 11:51 am" in IST. */
export function formatDateTimeIst(date: Date): string {
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

/** "just now", "5 min ago", "6 h ago", "3 days ago". */
export function formatAgo(date: Date, now: Date = new Date()): string {
  const ms = now.getTime() - date.getTime();
  if (ms < 0) return "just now";
  const min = Math.round(ms / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(ms / HOUR);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(ms / DAY);
  return d === 1 ? "1 day ago" : `${d} days ago`;
}

/** "tonight, 11 pm", "tomorrow, 11 pm" or "12 Jan 2027, 11 pm" (IST). */
export function formatNextCheck(date: Date, now: Date = new Date()): string {
  const dayIst = (d: Date) => Math.floor((d.getTime() + IST_OFFSET_MS) / DAY);
  const diff = dayIst(date) - dayIst(now);
  const time = "11 pm";
  if (diff === 0) return `tonight, ${time}`;
  if (diff === 1) return `tomorrow, ${time}`;
  return `${formatDateIst(date)}, ${time}`;
}

export type WhatsNewItem = {
  source: FreshnessSource;
  /** "3 press releases", "New figures for May 2026". */
  text: string;
};

export type WhatsNew = {
  /** When the latest sync run happened, or null when nothing has been synced. */
  runAt: Date | null;
  items: WhatsNewItem[];
};

/** Jobs that recorded within this long of the latest one belong to the same run. */
const RUN_WINDOW_MS = 3 * HOUR;

/**
 * What the latest sync run added: new items in the daily feeds, and new months or
 * editions of the statistics. Paused and fixed sources are left out.
 */
export function whatsNew(jobs: Record<string, SyncJob> = JOBS): WhatsNew {
  const live = FRESHNESS_SOURCES.filter(
    (s) => s.job && s.check !== "paused" && s.check !== "fixed" && jobs[s.job],
  );
  const times = live
    .map((s) => parseDate(jobs[s.job!].last_sync_at))
    .filter((d): d is Date => d !== null);
  if (times.length === 0) return { runAt: null, items: [] };
  const runAt = new Date(Math.max(...times.map((d) => d.getTime())));

  const items: WhatsNewItem[] = [];
  for (const source of live) {
    const job = jobs[source.job!];
    const at = parseDate(job.last_sync_at);
    if (!at || runAt.getTime() - at.getTime() > RUN_WINDOW_MS) continue;
    if (source.unit && job.last_added && job.last_added > 0) {
      const [one, many] = source.unit;
      items.push({ source, text: `${job.last_added} ${job.last_added === 1 ? one : many}` });
    }
    if (job.latest_month && job.previous_latest_month && job.latest_month !== job.previous_latest_month) {
      items.push({ source, text: `New month: ${formatMonth(job.latest_month)}` });
    }
    if (job.edition && job.previous_edition && job.edition !== job.previous_edition) {
      items.push({ source, text: `New edition: ${formatEdition(job.edition)}` });
    }
  }
  return { runAt, items };
}
