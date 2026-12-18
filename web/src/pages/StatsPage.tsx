import { format, parseISO } from "date-fns";
import {
  ArrowDownRight,
  ArrowUpRight,
  Baby,
  BriefcaseBusiness,
  ChevronRight,
  Download,
  Coins,
  Factory,
  GraduationCap,
  HeartPulse,
  LayoutGrid,
  MapPin,
  Landmark,
  Percent,
  IndianRupee,
  ShoppingBasket,
  ShoppingCart,
  Sun,
  TrendingUp,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link, useSearchParams } from "react-router-dom";
import stats from "virtual:tn-stats";

import { BarList, LineChart } from "@/components/stats/charts";
import { BudgetSection } from "@/components/stats/BudgetSection";
import { DistrictMap } from "@/components/stats/DistrictMap";
import { FreshnessLine } from "@/components/shared/FreshnessLine";
import { budget } from "@/lib/budget";
import { downloadCsv } from "@/lib/downloadCsv";
import { cn } from "@/lib/utils";

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const dec1 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });
const dec2 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

const lakhCrore = (v: number) => `₹${dec2.format(v)}L cr`;
const percent = (v: number) => `${dec1.format(v)}%`;
const fixed1 = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
/** Always one decimal, so a column of percentages lines up. */
const percentFixed = (v: number) => `${fixed1.format(v)}%`;
const rupees = (v: number) => `₹${inr.format(v)}`;
const crore = (v: number) => `₹${inr.format(v)} cr`;

function monthLabel(key: string): string {
  try {
    return format(parseISO(`${key}-01`), "MMM yyyy");
  } catch {
    return key;
  }
}

const MOSPI = {
  name: "MoSPI eSankhyiki",
  url: "https://esankhyiki.mospi.gov.in/",
};
const RBI = {
  name: "Reserve Bank of India",
  url: "https://www.rbi.org.in/Scripts/AnnualPublications.aspx?head=State%20Finances%20:%20A%20Study%20of%20Budgets",
};
const DES = {
  name: "Tamil Nadu Department of Economics and Statistics",
  url: "https://des.tn.gov.in/node/346",
};

const lastX = (points: { x: string }[] | undefined) => points?.at(-1)?.x ?? "";

/** Every dataset on the page: who publishes it and the latest period we have. */
function dataSourceRows(): {
  dataset: string;
  publisher: { name: string; url: string };
  latest: string;
}[] {
  const rows = [
    {
      dataset: "State GDP and income per person (National Accounts)",
      publisher: MOSPI,
      latest: lastX(stats.nas.gsdp),
    },
    {
      dataset: "Consumer price inflation (CPI)",
      publisher: MOSPI,
      latest: monthLabel(lastX(stats.cpi.inflation)),
    },
    {
      dataset: "Jobs and unemployment (PLFS)",
      publisher: MOSPI,
      latest: lastX(stats.plfs.unemployment),
    },
    {
      dataset: "Factories and industrial output (ASI)",
      publisher: MOSPI,
      latest: lastX(stats.asi.factories),
    },
    {
      dataset: "Schools (UDISE+, via MoSPI)",
      publisher: MOSPI,
      latest: lastX(stats.schools.counts),
    },
    {
      dataset: "Colleges and universities (AISHE, via MoSPI)",
      publisher: MOSPI,
      latest: lastX(stats.higher.enrolment),
    },
    {
      dataset: "Household spending (HCES)",
      publisher: MOSPI,
      latest: stats.spending.year,
    },
    {
      dataset: "Health (NFHS, via MoSPI)",
      publisher: MOSPI,
      latest: stats.health.length ? "NFHS-5, 2019-21" : "",
    },
    {
      dataset: "Renewable power capacity (MNRE, via MoSPI)",
      publisher: MOSPI,
      latest: monthLabel(stats.energy.latestMonth),
    },
  ];
  if (stats.finance) {
    rows.push({
      dataset:
        "State budget, debt and spending (State Finances: A Study of Budgets)",
      publisher: RBI,
      latest: `${stats.finance.budgetYears.at(-1) ?? ""}, ${monthLabel(stats.finance.edition)} edition`,
    });
  }
  if (stats.districts) {
    rows.push({
      dataset: "District income estimates",
      publisher: DES,
      latest: `${stats.districts.year}${stats.districts.provisional ? " (provisional)" : ""}`,
    });
    if (stats.districts.inflationMonth) {
      rows.push({
        dataset: "District consumer price inflation",
        publisher: DES,
        latest: monthLabel(stats.districts.inflationMonth),
      });
    }
  }
  return rows.filter((r) => r.latest.trim() !== "");
}

function DataSources() {
  const rows = dataSourceRows();
  return (
    <details className="group rounded-lg border border-border bg-card text-sm">
      <summary className="flex cursor-pointer select-none list-none items-center gap-1 px-4 py-3 font-medium text-foreground [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden
          className="size-4 transition-transform group-open:rotate-90"
        />
        Data sources and latest figures ({rows.length})
      </summary>
      <div className="overflow-x-auto px-4 pb-4">
        <table className="w-full text-left text-xs">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1.5 pr-4 font-medium">Dataset</th>
              <th className="py-1.5 pr-4 font-medium">Published by</th>
              <th className="py-1.5 font-medium">Latest figures</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.dataset} className="border-t border-border">
                <td className="py-1.5 pr-4 text-foreground">{r.dataset}</td>
                <td className="py-1.5 pr-4">
                  <a
                    className="underline hover:text-foreground"
                    href={r.publisher.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {r.publisher.name}
                  </a>
                </td>
                <td className="py-1.5 tabular-nums text-foreground">
                  {r.latest}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-muted-foreground">
          Figures are as published; recent years are often provisional estimates
          and get revised. The site checks for new figures on each sync
          {stats.fetchedAt
            ? `, last on ${format(parseISO(stats.fetchedAt), "d MMM yyyy")}`
            : ""}
          .
        </p>
      </div>
    </details>
  );
}

function last<T>(items: T[]): T | undefined {
  return items[items.length - 1];
}

type Tile = {
  label: string;
  value: string;
  note: string;
  tab: TabId;
  icon: LucideIcon;
};

function StatTile({ label, value, note, tab, icon: Icon }: Tile) {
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

function ChartCard({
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

const TABS = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "economy", label: "Economy", icon: IndianRupee },
  { id: "districts", label: "Districts", icon: MapPin },
  { id: "finance", label: "Finances", icon: Landmark },
  { id: "budget", label: "Budget", icon: Wallet },
  { id: "prices", label: "Prices", icon: ShoppingCart },
  { id: "jobs", label: "Jobs", icon: BriefcaseBusiness },
  { id: "industries", label: "Industries", icon: Factory },
  { id: "education", label: "Education", icon: GraduationCap },
  { id: "spending", label: "Spending", icon: ShoppingBasket },
  { id: "health", label: "Health", icon: HeartPulse },
  { id: "energy", label: "Energy", icon: Sun },
] as const;
type TabId = (typeof TABS)[number]["id"];

const ActiveTab = createContext<TabId>("overview");

/** One topic; rendered only while its tab is open. */
/** Sync sources behind each tab, for the freshness line under its heading. */
const SECTION_FRESHNESS: Partial<Record<TabId, string[]>> = {
  economy: ["mospi"],
  prices: ["mospi"],
  jobs: ["mospi"],
  industries: ["mospi"],
  education: ["mospi"],
  spending: ["mospi"],
  health: ["mospi"],
  energy: ["mospi"],
  districts: ["district-income", "district-inflation"],
  finance: ["rbi"],
  budget: ["budget"],
};

function Section({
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

const PRICE_SERIES = [
  { key: "current", label: "Current prices" },
  { key: "constant", label: "Constant prices (2011-12)" },
];
const SPENDING_SERIES = [
  { key: "rural", label: "Rural" },
  { key: "urban", label: "Urban" },
];
const ENERGY_SERIES = [
  { key: "solar", label: "Solar" },
  { key: "wind", label: "Wind" },
  { key: "bio", label: "Bio power" },
  { key: "hydro", label: "Small hydro" },
];
const gw = (v: number) => `${dec2.format(v)} GW`;
const lakh = (v: number) => `${dec2.format(v)}L`;

type HealthRow = (typeof stats.health)[number];
type Finance = NonNullable<typeof stats.finance>;

const VS_ALL_STATES = [
  { key: "tn", label: "Tamil Nadu" },
  { key: "all", label: "All states" },
];
/** "2024-25 (Revised Estimates)" -> "2024-25 revised": actual accounts, revised or budget estimates. */
const shortYear = (y: string) =>
  y.replace(
    /\s*\((Accounts|Revised Estimates|Budget Estimates|RE|BE)\)/,
    (_, k: string) =>
      k.startsWith("Acc")
        ? " actual"
        : k.startsWith("Rev") || k === "RE"
          ? " revised"
          : " budget",
  );

function BudgetTable({ finance }: { finance: Finance }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">
          Tamil Nadu budget totals by year, ₹ crore
        </caption>
        <thead>
          <tr className="border-b border-border text-left text-xs text-muted-foreground">
            <th scope="col" className="py-2 pr-3 font-medium">
              ₹ crore
            </th>
            {finance.budgetYears.map((y) => (
              <th
                key={y}
                scope="col"
                className="whitespace-nowrap px-3 py-2 text-right font-medium last:pr-0"
              >
                {shortYear(y)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {finance.budget.map((row) => (
            <tr
              key={row.label}
              className="border-b border-border/60 last:border-0"
            >
              <th
                scope="row"
                className="py-2 pr-3 text-left font-normal text-foreground"
              >
                {row.label}
              </th>
              {row.values.map((v, i) => (
                <td
                  key={finance.budgetYears[i]}
                  className="px-3 py-2 text-right tabular-nums text-foreground last:pr-0"
                >
                  {v === null ? "–" : inr.format(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RatiosTable({ finance }: { finance: Finance }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">
          Tamil Nadu fiscal ratios compared with all states,{" "}
          {finance.ratiosYear}
        </caption>
        <thead>
          <tr className="border-b border-border text-left text-xs text-muted-foreground">
            <th scope="col" className="py-2 pr-3 font-medium">
              Per cent
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Tamil Nadu
            </th>
            <th scope="col" className="py-2 pl-3 text-right font-medium">
              All states
            </th>
          </tr>
        </thead>
        <tbody>
          {finance.ratios.map((r) => (
            <tr
              key={r.label}
              className="border-b border-border/60 last:border-0"
            >
              <th
                scope="row"
                className="py-2 pr-3 text-left font-normal text-foreground"
              >
                {r.label}
              </th>
              <td className="px-3 py-2 text-right font-medium tabular-nums text-foreground">
                {r.tn === null ? "–" : percent(r.tn)}
              </td>
              <td className="py-2 pl-3 text-right tabular-nums text-muted-foreground">
                {r.all === null ? "–" : percent(r.all)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** NFHS-4 vs NFHS-5 as a table: two survey rounds are a before/after, not a time series. */
function HealthTable({ rows }: { rows: HealthRow[] }) {
  const fmt = (v: number | null, unit: string) =>
    v === null ? "–" : `${dec1.format(v)}${unit}`;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">
          Tamil Nadu health indicators, NFHS-4 (2015-16) and NFHS-5 (2019-21)
        </caption>
        <thead>
          <tr className="border-b border-border text-left text-xs text-muted-foreground">
            <th scope="col" className="py-2 pr-3 font-medium">
              Indicator
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              2015-16
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              2019-21
            </th>
            <th scope="col" className="py-2 pl-3 text-right font-medium">
              Change
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const change =
              r.nfhs4 !== null && r.nfhs5 !== null ? r.nfhs5 - r.nfhs4 : null;
            const better =
              change === null || Math.abs(change) < 0.05
                ? null
                : change < 0 === r.lowerIsBetter;
            const Arrow =
              change !== null && change < 0 ? ArrowDownRight : ArrowUpRight;
            return (
              <tr
                key={r.label}
                className="border-b border-border/60 last:border-0"
              >
                <th
                  scope="row"
                  className="py-2 pr-3 text-left font-normal text-foreground"
                >
                  {r.label}
                </th>
                <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                  {fmt(r.nfhs4, r.unit)}
                </td>
                <td className="px-3 py-2 text-right font-medium tabular-nums text-foreground">
                  {fmt(r.nfhs5, r.unit)}
                </td>
                <td className="whitespace-nowrap py-2 pl-3 text-right tabular-nums">
                  {change === null ? (
                    "–"
                  ) : (
                    <span
                      className={
                        better === null
                          ? "text-muted-foreground"
                          : better
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-red-700 dark:text-red-400"
                      }
                    >
                      {better !== null && (
                        <Arrow
                          aria-hidden
                          className="mr-0.5 inline size-3.5 align-[-2px]"
                        />
                      )}
                      {change > 0 ? "+" : ""}
                      {dec1.format(change)}
                      <span className="sr-only">
                        {better === null ? "" : better ? ", better" : ", worse"}
                      </span>
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const GENDER_SERIES = [
  { key: "person", label: "All persons" },
  { key: "male", label: "Men" },
  { key: "female", label: "Women" },
];

type Districts = NonNullable<typeof stats.districts>;
type DistrictRow = Districts["rows"][number];
type DistrictKey =
  | "inflation"
  | "district"
  | "gddp"
  | "share"
  | "growth"
  | "perCapita"
  | "primary"
  | "secondary"
  | "tertiary";

const DISTRICT_COLUMNS: {
  key: DistrictKey;
  label: string;
  csv: string;
  show: (r: DistrictRow) => string;
}[] = [
  {
    key: "district",
    label: "District",
    csv: "District",
    show: (r) => r.district,
  },
  {
    key: "gddp",
    label: "Output (₹ cr)",
    csv: "GDDP (₹ crore)",
    show: (r) => inr.format(r.gddp),
  },
  {
    key: "share",
    label: "Share",
    csv: "Share of state (%)",
    show: (r) => percentFixed(r.share),
  },
  {
    key: "growth",
    label: "Real growth",
    csv: "Real growth (%)",
    show: (r) => (r.growth === null ? "–" : percentFixed(r.growth)),
  },
  {
    key: "perCapita",
    label: "Income per person",
    csv: "Income per person (₹)",
    show: (r) => (r.perCapita === null ? "–" : rupees(r.perCapita)),
  },
  {
    key: "primary",
    label: "Farming & mining",
    csv: "Primary sector (% of GVA)",
    show: (r) => percentFixed(r.primary),
  },
  {
    key: "secondary",
    label: "Industry",
    csv: "Secondary sector (% of GVA)",
    show: (r) => percentFixed(r.secondary),
  },
  {
    key: "tertiary",
    label: "Services",
    csv: "Tertiary sector (% of GVA)",
    show: (r) => percentFixed(r.tertiary),
  },
  {
    key: "inflation",
    label: "Inflation",
    csv: "Inflation, year on year (%)",
    show: (r) => (r.inflation === null ? "–" : percentFixed(r.inflation)),
  },
];

/** All districts in one sortable table; the state row stays at the bottom. */
function DistrictTable({ data }: { data: Districts }) {
  const columns = DISTRICT_COLUMNS.filter(
    (c) => c.key !== "inflation" || data.inflationMonth,
  );
  const [sort, setSort] = useState<{ key: DistrictKey; desc: boolean }>({
    key: "gddp",
    desc: true,
  });
  const rows = useMemo(() => {
    const value = (r: DistrictRow) => r[sort.key];
    return [...data.rows].sort((a, b) => {
      const x = value(a);
      const y = value(b);
      if (x === null || y === null) return x === null ? 1 : -1; // missing values last
      const order =
        typeof x === "string"
          ? x.localeCompare(y as string)
          : x - (y as number);
      return sort.desc ? -order : order;
    });
  }, [data.rows, sort]);
  const csvName = `Tamil Nadu districts ${data.year}`;
  return (
    <div>
      <div className="mb-2 flex justify-end">
        <button
          type="button"
          onClick={() =>
            downloadCsv({
              name: csvName,
              head: columns.map((c) => c.csv),
              rows: [...rows, data.state].map((r) =>
                columns.map((c) => r[c.key]),
              ),
            })
          }
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-teal-700 hover:bg-teal-50 hover:text-teal-800 dark:text-teal-400 dark:hover:bg-teal-950/50"
          aria-label={`Download CSV: ${csvName}`}
        >
          <Download aria-hidden className="size-3.5" />
          CSV
        </button>
      </div>
      <div className="max-h-[32rem] overflow-auto rounded-md border border-border">
        <table className="w-full text-sm">
          <caption className="sr-only">
            Tamil Nadu districts, {data.year}: output, share of the state, real
            growth, income per person and sector mix. Select a column heading to
            sort.
          </caption>
          <thead className="sticky top-0 z-[1] bg-muted text-xs text-muted-foreground">
            <tr>
              {columns.map((c, i) => {
                const active = sort.key === c.key;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={
                      active
                        ? sort.desc
                          ? "descending"
                          : "ascending"
                        : undefined
                    }
                    className={cn(
                      "whitespace-nowrap px-3 py-2 font-medium",
                      i === 0 ? "text-left" : "text-right",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSort((s) =>
                          s.key === c.key
                            ? { key: c.key, desc: !s.desc }
                            : { key: c.key, desc: c.key !== "district" },
                        )
                      }
                      className={cn(
                        "inline-flex items-center gap-1 hover:text-foreground",
                        active && "text-foreground",
                      )}
                    >
                      {c.label}
                      <span
                        aria-hidden
                        className={cn("text-[10px]", !active && "invisible")}
                      >
                        {sort.desc ? "▼" : "▲"}
                      </span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.district} className="border-t border-border/60">
                {columns.map((c, i) =>
                  i === 0 ? (
                    <th
                      key={c.key}
                      scope="row"
                      className="whitespace-nowrap px-3 py-1.5 text-left font-normal text-foreground"
                    >
                      {c.show(r)}
                    </th>
                  ) : (
                    <td
                      key={c.key}
                      className="whitespace-nowrap px-3 py-1.5 text-right tabular-nums text-foreground"
                    >
                      {c.show(r)}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
          <tfoot className="sticky bottom-0 bg-muted font-medium">
            <tr className="border-t border-border">
              {columns.map((c, i) =>
                i === 0 ? (
                  <th
                    key={c.key}
                    scope="row"
                    className="px-3 py-1.5 text-left font-medium text-foreground"
                  >
                    {data.state.district}
                  </th>
                ) : (
                  <td
                    key={c.key}
                    className="whitespace-nowrap px-3 py-1.5 text-right tabular-nums text-foreground"
                  >
                    {c.show(data.state)}
                  </td>
                ),
              )}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

/** Pick a district and see what its economy is made of. */
function DistrictMix({
  data,
  name,
  setName,
}: {
  data: Districts;
  name: string;
  setName: (name: string) => void;
}) {
  const id = useId();
  const row = data.rows.find((r) => r.district === name) ?? data.state;
  const names = useMemo(
    () => data.rows.map((r) => r.district).sort(),
    [data.rows],
  );
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <label htmlFor={id} className="text-muted-foreground">
          District
        </label>
        <select
          id={id}
          value={row.district}
          onChange={(e) => setName(e.target.value)}
          className="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
        >
          <option value={data.state.district}>
            {data.state.district} (whole state)
          </option>
          {names.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <span className="text-xs text-muted-foreground">
          Farming & mining {percent(row.primary)} · industry{" "}
          {percent(row.secondary)} · services {percent(row.tertiary)}
        </span>
      </div>
      <BarList
        label={`${row.district} gross value added by sector, ${data.year}`}
        data={row.sectors}
        format={crore}
        unit="₹ crore"
      />
    </div>
  );
}

const MAP_METRICS = [
  {
    key: "perCapita",
    label: "Income per person",
    note: "Net district product per person, ₹ a year",
    format: (v: number) => `₹${dec1.format(v / 100000)}L`,
  },
  {
    key: "gddp",
    label: "Size of economy",
    note: "Gross district domestic product, current prices",
    format: (v: number) => `₹${dec1.format(v / 1000)}k cr`,
  },
  {
    key: "growth",
    label: "Real growth",
    note: "Change on the previous year at constant prices",
    format: percent,
  },
  {
    key: "tertiary",
    label: "Services share",
    note: "Services as a share of gross value added",
    format: (v: number) => `${Math.round(v)}%`,
  },
  {
    key: "inflation",
    label: "Inflation",
    note: "Consumer prices, year on year (state index, base 2019-20)",
    format: percent,
  },
  {
    key: "primary",
    label: "Farming & mining share",
    note: "Farming, fishing and mining as a share of gross value added",
    format: (v: number) => `${Math.round(v)}%`,
  },
] as const;
type MapMetric = (typeof MAP_METRICS)[number]["key"];

/** The map and the sector breakdown share one selected district: click the map to see its mix. */
function DistrictMapAndMix({ data }: { data: Districts }) {
  const [searchParams] = useSearchParams();
  const requested = searchParams.get("district");
  const [name, setName] = useState(
    data.rows.find((r) => r.district === requested)?.district ??
      data.rows[0]?.district ??
      "",
  );
  const [metricKey, setMetricKey] = useState<MapMetric>("perCapita");
  const metrics = MAP_METRICS.filter(
    (m) => m.key !== "inflation" || data.inflationMonth,
  );
  const metric = metrics.find((m) => m.key === metricKey) ?? metrics[0];
  const period =
    metric.key === "inflation" ? monthLabel(data.inflationMonth) : data.year;
  const values = useMemo(
    () => new Map(data.rows.map((r) => [r.district, r[metric.key]])),
    [data.rows, metric.key],
  );
  const metricId = useId();
  return (
    <>
      <ChartCard
        title="District map"
        note={`${metric.note}, ${period}. Click a district to see its economy.`}
      >
        <div
          className="mb-3 flex flex-wrap gap-1"
          role="group"
          aria-labelledby={metricId}
        >
          <span id={metricId} className="sr-only">
            Shade the map by
          </span>
          {metrics.map((m) => (
            <button
              key={m.key}
              type="button"
              aria-pressed={m.key === metricKey}
              onClick={() => setMetricKey(m.key)}
              className={cn(
                "h-7 rounded-full px-2.5 text-xs font-medium transition-colors",
                m.key === metricKey
                  ? "bg-teal-600 text-white dark:bg-teal-500"
                  : "bg-muted text-muted-foreground hover:text-foreground",
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
        <DistrictMap
          label={`Tamil Nadu districts shaded by ${metric.label.toLowerCase()}, ${data.year}`}
          values={values}
          missingLabel={
            metric.key === "inflation"
              ? "not published separately (district formed in 2019-20)"
              : "no data"
          }
          format={metric.format}
          selected={name}
          onSelect={setName}
        />
      </ChartCard>
      <ChartCard
        title="What a district's economy is made of"
        note={`Gross value added by sector, ${data.year}, current prices, ₹ crore.`}
      >
        <DistrictMix data={data} name={name} setName={setName} />
        <Link
          to="/districts"
          className="mt-3 inline-block text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
        >
          District profiles: population, area, constituencies, weather →
        </Link>
      </ChartCard>
    </>
  );
}

export default function StatsPage() {
  const {
    nas,
    cpi,
    plfs,
    asi,
    schools,
    higher,
    spending,
    health,
    energy,
    finance,
    districts,
  } = stats;
  const gsdp = last(nas.gsdp);
  const growth = last(nas.growth);
  const perCapita = last(nas.perCapita);
  const inflation = last(cpi.inflation);
  const latestInflation =
    inflation?.values.base2024 ?? inflation?.values.base2012 ?? null;
  const factories = last(asi.factories);

  const tiles: Tile[] = [
    {
      label: "State GDP (GSDP)",
      icon: IndianRupee,
      tab: "economy",
      value:
        gsdp?.values.current != null ? lakhCrore(gsdp.values.current) : "–",
      note: `${gsdp?.x ?? ""}, current prices`,
    },
    {
      label: "GSDP growth",
      icon: TrendingUp,
      tab: "economy",
      value:
        growth?.values.constant != null ? percent(growth.values.constant) : "–",
      note: `${growth?.x ?? ""}, real (constant prices)`,
    },
    {
      label: "Income per person",
      icon: UserRound,
      tab: "economy",
      value:
        perCapita?.values.current != null
          ? rupees(perCapita.values.current)
          : "–",
      note: `${perCapita?.x ?? ""}, per-capita NSDP`,
    },
    {
      label: "Inflation",
      icon: ShoppingCart,
      tab: "prices",
      value: latestInflation != null ? percent(latestInflation) : "–",
      note: `${inflation ? monthLabel(inflation.x) : ""}, consumer prices`,
    },
    {
      label: "Unemployment",
      icon: BriefcaseBusiness,
      tab: "jobs",
      value:
        plfs.latestCalendar.unemployment != null
          ? percent(plfs.latestCalendar.unemployment)
          : "–",
      note: `${plfs.latestCalendar.year}, age 15+`,
    },
    {
      label: "Factories",
      icon: Factory,
      tab: "industries",
      value:
        factories?.values.value != null
          ? inr.format(factories.values.value)
          : "–",
      note: `${factories?.x ?? ""}, registered factories`,
    },
  ];
  const debt = finance ? last(finance.debt) : undefined;
  const debtGsdp = finance ? last(finance.debtGsdp) : undefined;
  if (finance) {
    tiles.splice(
      3,
      0,
      {
        label: "State debt",
        icon: Landmark,
        value: debt?.values.tn != null ? lakhCrore(debt.values.tn) : "–",
        note: `March ${debt?.x ?? ""}, outstanding liabilities`,
        tab: "finance",
      },
      {
        label: "Debt to GSDP",
        icon: Percent,
        value: debtGsdp?.values.tn != null ? percent(debtGsdp.values.tn) : "–",
        note: `March ${debtGsdp?.x ?? ""}; all states ${debtGsdp?.values.all != null ? percent(debtGsdp.values.all) : "–"}`,
        tab: "finance",
      },
    );
  }
  tiles.splice(tiles.findIndex((t) => t.tab === "prices"), 0, {
    label: "State budget",
    icon: Wallet,
    value: lakhCrore(budget.total_spending / 1e5),
    note: `${budget.year}, planned spending`,
    tab: "budget",
  });
  const imr = health.find((h) => h.label.startsWith("Infant deaths"));
  const secondaryDropout = schools.dropout.find((d) =>
    d.label.startsWith("Secondary"),
  );
  tiles.push(
    {
      label: "Students in school",
      icon: GraduationCap,
      value:
        last(schools.counts)?.values.students != null
          ? `${dec1.format(last(schools.counts)!.values.students!)} lakh`
          : "–",
      note: `${last(schools.counts)?.x ?? ""}${secondaryDropout ? `; secondary dropout ${percent(secondaryDropout.value)}` : ""}`,
      tab: "education",
    },
    {
      label: "Spending per person",
      icon: Coins,
      value:
        spending.mpce.urban != null ? `${rupees(spending.mpce.urban)}` : "–",
      note: `a month, urban; rural ${spending.mpce.rural != null ? rupees(spending.mpce.rural) : "–"} (${spending.year})`,
      tab: "spending",
    },
    {
      label: "Infant deaths",
      icon: Baby,
      value: imr?.nfhs5 != null ? dec1.format(imr.nfhs5) : "–",
      note: "per 1,000 births, 2019-21",
      tab: "health",
    },
    {
      label: "Renewable capacity",
      icon: Sun,
      value: energy.total != null ? `${dec1.format(energy.total)} GW` : "–",
      note: `${energy.latestMonth ? monthLabel(energy.latestMonth) : ""}, excluding large hydro`,
      tab: "energy",
    },
  );

  if (districts) {
    const byIncome = districts.rows
      .filter((r) => r.perCapita !== null)
      .sort((a, b) => b.perCapita! - a.perCapita!);
    const top = byIncome[0];
    const bottom = byIncome.at(-1);
    if (top && bottom)
      tiles.splice(3, 0, {
        label: "District incomes",
        icon: MapPin,
        value: rupees(top.perCapita!),
        note: `per person in ${top.district}; ${bottom.district} ${rupees(bottom.perCapita!)} (${districts.year})`,
        tab: "districts",
      });
  }

  // Tabs fed by files saved by hand (RBI, DES) are hidden until those files exist.
  const hasData = (id: TabId) =>
    (id !== "finance" || Boolean(finance)) &&
    (id !== "districts" || Boolean(districts));
  const [searchParams] = useSearchParams();
  const requested = searchParams.get("tab");
  const active: TabId =
    TABS.find((t) => t.id === requested && hasData(t.id))?.id ?? "overview";
  const tabBarRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // A new tab starts at the top of the page, not where the last one was scrolled to.
    tabBarRef.current?.closest(".overflow-y-auto")?.scrollTo({ top: 0 });
    // On phones the tabs scroll sideways: bring the open one into view.
    const nav = tabBarRef.current?.querySelector("nav");
    const tab = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && tab) {
      const offset = tab.getBoundingClientRect().left - nav.getBoundingClientRect().left;
      nav.scrollLeft += offset - (nav.clientWidth - tab.offsetWidth) / 2;
    }
  }, [active]);

  return (
    <div
      className={cn(
        "mx-auto w-full max-w-[112rem] space-y-6 px-4 pb-6 sm:px-6",
        active === "overview" && "pt-6",
      )}
    >
      {/* Topics open straight at the tabs; the title stays for screen readers. */}
      <header className={active === "overview" ? "space-y-2" : "sr-only"}>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Tamil Nadu in numbers
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Official statistics on the state's economy, finances, people and
          environment, from MoSPI, the RBI and the state's Finance and
          Economics and Statistics departments.
        </p>
      </header>

      <div
        ref={tabBarRef}
        className="sticky top-0 z-10 -mx-4 border-b border-border/60 bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:-mx-6 sm:px-6"
      >
        <nav
          aria-label="Topics"
          className="flex gap-0.5 overflow-x-auto py-2 md:flex-wrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {TABS.filter((t) => hasData(t.id)).map(
            ({ id, label, icon: Icon }) => {
              const isActive = id === active;
              return (
                <Link
                  key={id}
                  to={{ search: id === "overview" ? "" : `?tab=${id}` }}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-teal-600 text-white shadow-sm dark:bg-teal-500"
                      : "text-muted-foreground hover:bg-teal-50 hover:text-teal-800 dark:hover:bg-teal-950/50 dark:hover:text-teal-200",
                  )}
                >
                  <Icon aria-hidden className="size-4" />
                  {label}
                </Link>
              );
            },
          )}
        </nav>
      </div>

      <ActiveTab.Provider value={active}>
        {active === "overview" && (
          <section
            aria-label="Headline figures"
            className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6"
          >
            {tiles.map((t) => (
              <StatTile key={t.label} {...t} />
            ))}
          </section>
        )}

        <Section
          icon={IndianRupee}
          id="economy"
          title="Economy"
          source="National Accounts Statistics, base year 2011-12"
        >
          <ChartCard
            title="Gross State Domestic Product"
            note="₹ lakh crore. Constant prices remove the effect of inflation."
          >
            <LineChart
              label="Tamil Nadu GSDP by year"
              data={nas.gsdp}
              series={PRICE_SERIES}
              format={lakhCrore}
              unit="₹ lakh crore"
            />
          </ChartCard>
          <ChartCard
            title="GSDP growth rate"
            note="Year-on-year change, per cent."
          >
            <LineChart
              label="Tamil Nadu GSDP growth rate by year"
              data={nas.growth}
              series={PRICE_SERIES}
              format={percent}
              unit="%"
            />
          </ChartCard>
          <ChartCard
            title="Income per person"
            note="Per-capita net state domestic product, ₹ per year."
          >
            <LineChart
              label="Tamil Nadu per-capita NSDP by year"
              data={nas.perCapita}
              series={PRICE_SERIES}
              format={rupees}
              unit="₹"
            />
          </ChartCard>
          <ChartCard
            title="Output by sector"
            note={`Gross state value added, ${nas.sectorsYear}, current prices.`}
          >
            <BarList
              label={`Tamil Nadu gross state value added by sector, ${nas.sectorsYear}`}
              data={nas.sectors}
              format={crore}
              unit="₹ crore"
            />
          </ChartCard>
        </Section>

        {districts && (
          <Section
            icon={MapPin}
            id="districts"
            title="Districts"
            source={`Department of Economics and Statistics, District Income Estimates, base year 2011-12${districts.provisional ? `; ${districts.year} is provisional` : ""}`}
          >
            <DistrictMapAndMix data={districts} />
            <ChartCard
              title="Largest district economies"
              note={`Top 10 by gross district domestic product, ${districts.year}, current prices, ₹ crore. All 38 are in the table below.`}
            >
              <BarList
                label={`Ten largest district economies in Tamil Nadu, ${districts.year}`}
                data={districts.rows
                  .slice(0, 10)
                  .map((r) => ({ label: r.district, value: r.gddp }))}
                format={crore}
                unit="₹ crore"
              />
            </ChartCard>
            <ChartCard
              title="Highest income per person"
              note={`Top 10 by net district product per person, ${districts.year}, ₹ a year. State average ${districts.state.perCapita != null ? rupees(districts.state.perCapita) : "–"}.`}
            >
              <BarList
                label={`Ten districts with the highest income per person, ${districts.year}`}
                data={districts.rows
                  .filter((r) => r.perCapita !== null)
                  .sort((a, b) => b.perCapita! - a.perCapita!)
                  .slice(0, 10)
                  .map((r) => ({ label: r.district, value: r.perCapita! }))}
                format={rupees}
                unit="₹"
              />
            </ChartCard>
            <ChartCard
              title="Fastest-growing districts"
              note={`Top 10 by real growth in ${districts.year} on ${districts.previousYear}, constant prices, per cent. State ${districts.state.growth != null ? percent(districts.state.growth) : "–"}.`}
            >
              <BarList
                label={`Ten fastest-growing districts in Tamil Nadu, ${districts.year}`}
                data={districts.rows
                  .filter((r) => r.growth !== null)
                  .sort((a, b) => b.growth! - a.growth!)
                  .slice(0, 10)
                  .map((r) => ({ label: r.district, value: r.growth! }))}
                format={percent}
                unit="%"
              />
            </ChartCard>
            {districts.inflationMonth ? (
              <ChartCard
                title="Highest inflation"
                note={`Top 10 by consumer price inflation, ${monthLabel(districts.inflationMonth)}, year on year (state index, base 2019-20). State ${districts.state.inflation != null ? percent(districts.state.inflation) : "–"}. Six districts formed in 2019-20 are not published separately.`}
              >
                <BarList
                  label={`Ten districts with the highest inflation, ${monthLabel(districts.inflationMonth)}`}
                  data={districts.rows
                    .filter((r) => r.inflation !== null)
                    .sort((a, b) => b.inflation! - a.inflation!)
                    .slice(0, 10)
                    .map((r) => ({ label: r.district, value: r.inflation! }))}
                  format={percent}
                  unit="%"
                />
              </ChartCard>
            ) : null}
            <div className="lg:col-span-2">
              <ChartCard
                title="All districts"
                note={`${districts.year}. Output is gross district domestic product at current prices; real growth is at constant prices, on ${districts.previousYear}; the sector mix is a share of gross value added.`}
              >
                <DistrictTable data={districts} />
              </ChartCard>
            </div>
          </Section>
        )}

        {finance && (
          <Section
            icon={Landmark}
            id="finance"
            title="State finances"
            source={`RBI, State Finances: A Study of Budgets${finance.edition ? `, ${format(parseISO(`${finance.edition}-01`), "MMM yyyy")} edition` : ""}`}
          >
            <ChartCard
              title="Outstanding debt"
              note="Total outstanding liabilities at the end of March, ₹ lakh crore. The last two years are revised and budget estimates."
            >
              <LineChart
                label="Tamil Nadu outstanding liabilities by year"
                data={finance.debt}
                series={[{ key: "tn", label: "Tamil Nadu" }]}
                format={lakhCrore}
                unit="₹ lakh crore"
              />
            </ChartCard>
            <ChartCard
              title="Debt compared with the economy"
              note="Outstanding liabilities as a share of GSDP, per cent."
            >
              <LineChart
                label="Debt to GSDP ratio, Tamil Nadu and all states"
                data={finance.debtGsdp}
                series={VS_ALL_STATES}
                format={percent}
                unit="%"
              />
            </ChartCard>
            <ChartCard
              title="Past years (RBI)"
              note="Totals as the RBI compiled them, before the state's latest budget."
            >
              <BudgetTable finance={finance} />
              <p className="mt-3 text-xs">
                <Link to={{ search: "?tab=budget" }} className="text-teal-700 hover:underline dark:text-teal-400">
                  {budget.year} {budget.stage}, by department and scheme →
                </Link>
              </p>
            </ChartCard>
            <ChartCard
              title="How Tamil Nadu compares"
              note={`${shortYear(finance.ratiosYear)} figures.`}
            >
              <RatiosTable finance={finance} />
            </ChartCard>
            {finance.revenueSources.length > 0 && (
              <ChartCard
                title="Where the money comes from"
                note={`Revenue receipts, ${shortYear(finance.breakdownYear)}, ₹ crore.`}
              >
                <BarList
                  label={`Tamil Nadu revenue receipts by source, ${finance.breakdownYear}`}
                  data={finance.revenueSources}
                  format={crore}
                  unit="₹ crore"
                />
              </ChartCard>
            )}
            {finance.spendingHeads.length > 0 && (
              <ChartCard
                title="Where the money goes"
                note={`Revenue spending, ${shortYear(finance.breakdownYear)}, ₹ crore. Capital spending on roads, buildings and irrigation is separate.`}
              >
                <BarList
                  label={`Tamil Nadu revenue spending by head, ${finance.breakdownYear}`}
                  data={finance.spendingHeads}
                  format={crore}
                  unit="₹ crore"
                />
              </ChartCard>
            )}
            <ChartCard
              title="Spending on education"
              note="Share of all state spending, per cent."
            >
              <LineChart
                label="Education spending as a share of total spending, Tamil Nadu and all states"
                data={finance.education}
                series={VS_ALL_STATES}
                format={percent}
                unit="%"
                zero={false}
              />
            </ChartCard>
            <ChartCard
              title="Spending on health"
              note="Medical, public health and family welfare, share of all state spending, per cent."
            >
              <LineChart
                label="Health spending as a share of total spending, Tamil Nadu and all states"
                data={finance.health}
                series={VS_ALL_STATES}
                format={percent}
                unit="%"
                zero={false}
              />
            </ChartCard>
          </Section>
        )}

        <Section
          icon={Wallet}
          id="budget"
          title="State budget"
          source="Finance Department, Government of Tamil Nadu"
        >
          <BudgetSection />
        </Section>

        <Section
          icon={ShoppingCart}
          id="prices"
          title="Prices"
          source="Consumer Price Index, rural and urban combined"
        >
          <ChartCard
            title="Inflation"
            note="Change in consumer prices against the same month a year earlier. MoSPI moved to a new 2024 base in 2025."
          >
            <LineChart
              label="Tamil Nadu monthly consumer price inflation"
              data={cpi.inflation}
              series={[
                { key: "base2012", label: "Base 2012" },
                { key: "base2024", label: "Base 2024" },
              ]}
              format={percent}
              unit="%"
              formatX={monthLabel}
            />
          </ChartCard>
          <ChartCard
            title="Inflation by category"
            note={`${monthLabel(cpi.divisionsMonth)}, per cent.`}
          >
            <BarList
              label={`Tamil Nadu inflation by category, ${monthLabel(cpi.divisionsMonth)}`}
              data={cpi.divisions}
              format={percent}
              unit="%"
            />
          </ChartCard>
        </Section>

        <Section
          icon={BriefcaseBusiness}
          id="jobs"
          title="Jobs"
          source="Periodic Labour Force Survey, age 15+, usual status, July–June years"
        >
          <ChartCard
            title="Unemployment rate"
            note="Share of the labour force without work, per cent."
          >
            <LineChart
              label="Tamil Nadu unemployment rate by year"
              data={plfs.unemployment}
              series={GENDER_SERIES}
              format={percent}
              unit="%"
            />
          </ChartCard>
          <ChartCard
            title="Labour force participation"
            note="Share of people working or looking for work, per cent."
          >
            <LineChart
              label="Tamil Nadu labour force participation rate by year"
              data={plfs.participation}
              series={GENDER_SERIES}
              format={percent}
              unit="%"
            />
          </ChartCard>
        </Section>

        <Section
          icon={Factory}
          id="industries"
          title="Industries"
          source="Annual Survey of Industries, all registered factories"
        >
          <ChartCard title="Number of factories">
            <LineChart
              label="Tamil Nadu number of factories by year"
              data={asi.factories}
              series={[{ key: "value", label: "Factories" }]}
              format={(v) => inr.format(v)}
            />
          </ChartCard>
          <ChartCard title="People employed in factories" note="Lakh persons.">
            <LineChart
              label="People employed in Tamil Nadu factories by year"
              data={asi.persons}
              series={[{ key: "value", label: "Persons" }]}
              format={(v) => `${dec2.format(v)}L`}
              unit="lakh persons"
            />
          </ChartCard>
          <ChartCard
            title="Value added by factories"
            note="Gross value added, ₹ lakh crore, current prices."
          >
            <LineChart
              label="Gross value added by Tamil Nadu factories by year"
              data={asi.gva}
              series={[{ key: "value", label: "Value added" }]}
              format={lakhCrore}
              unit="₹ lakh crore"
            />
          </ChartCard>
        </Section>

        <Section
          icon={GraduationCap}
          id="education"
          title="Education"
          source="UDISE+ (schools) and AISHE (higher education)"
        >
          <ChartCard
            title="Students in school"
            note="Lakh students, pre-primary to class 12, all managements."
          >
            <LineChart
              label="Students enrolled in Tamil Nadu schools by year"
              data={schools.counts}
              series={[{ key: "students", label: "Students" }]}
              format={lakh}
              unit="lakh"
              zero={false}
            />
          </ChartCard>
          <ChartCard
            title="Schools and pupils per teacher"
            note="Number of schools; pupil-teacher ratio below."
          >
            <LineChart
              label="Number of schools in Tamil Nadu by year"
              data={schools.counts}
              series={[{ key: "schools", label: "Schools" }]}
              format={(v) => inr.format(v)}
              zero={false}
              height={150}
            />
            <div className="mt-4">
              <p className="mb-1 text-xs font-medium text-muted-foreground">
                Pupils per teacher
              </p>
              <LineChart
                label="Pupil-teacher ratio in Tamil Nadu schools by year"
                data={schools.ptr}
                series={[{ key: "value", label: "Pupils per teacher" }]}
                format={(v) => inr.format(v)}
                height={130}
              />
            </div>
          </ChartCard>
          <ChartCard
            title="Gross enrolment ratio by level"
            note={`${schools.gerYear}. Students at each level as a share of children of that age, per cent.`}
          >
            <BarList
              label={`Tamil Nadu school gross enrolment ratio by level, ${schools.gerYear}`}
              data={schools.ger}
              format={percent}
              unit="%"
            />
          </ChartCard>
          <ChartCard
            title="Dropout rate by level"
            note={`${schools.dropoutYear}, per cent of students in the year.`}
          >
            <BarList
              label={`Tamil Nadu school dropout rate by level, ${schools.dropoutYear}`}
              data={schools.dropout}
              format={percent}
              unit="%"
            />
          </ChartCard>
          <ChartCard
            title="Colleges"
            note={`Colleges recognised by AISHE. ${last(higher.institutions)?.values.universities ?? "–"} universities in ${last(higher.institutions)?.x ?? ""}.`}
          >
            <LineChart
              label="Colleges in Tamil Nadu by year"
              data={higher.institutions}
              series={[{ key: "colleges", label: "Colleges" }]}
              format={(v) => inr.format(v)}
              zero={false}
            />
          </ChartCard>
          <ChartCard
            title="Higher education enrolment ratio"
            note="Students aged 18–23 in higher education, per cent."
          >
            <LineChart
              label="Tamil Nadu higher education gross enrolment ratio by year"
              data={higher.ger}
              series={GENDER_SERIES}
              format={percent}
              unit="%"
              zero={false}
            />
          </ChartCard>
        </Section>

        <Section
          icon={ShoppingBasket}
          id="spending"
          title="Household spending"
          source={`Household Consumption Expenditure Survey ${spending.year}`}
        >
          <div className="lg:col-span-2">
            <ChartCard
              title="Monthly spending per person"
              note="Average monthly per capita consumption expenditure (MPCE)."
            >
              <div className="grid grid-cols-2 gap-3 lg:max-w-xl">
                {SPENDING_SERIES.map(({ key, label }) => {
                  const k = key as "rural" | "urban";
                  return (
                    <div key={key} className="rounded-lg bg-muted/50 p-3">
                      <div className="text-xs text-muted-foreground">
                        {label}
                      </div>
                      <div className="text-xl font-semibold tabular-nums text-foreground">
                        {spending.mpce[k] != null
                          ? rupees(spending.mpce[k])
                          : "–"}
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        Inequality (Gini):{" "}
                        {spending.gini[k] != null
                          ? dec2.format(spending.gini[k])
                          : "–"}
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                The Gini coefficient runs from 0 (everyone spends the same) to 1
                (one household spends everything). Figures leave out free items
                received from government schemes.
              </p>
            </ChartCard>
          </div>
          {SPENDING_SERIES.map(({ key, label }) => (
            <ChartCard
              key={key}
              title={`Where the money goes: ${label.toLowerCase()}`}
              note="Share of monthly spending, per cent."
            >
              <BarList
                label={`${label} Tamil Nadu household spending by category, ${spending.year}`}
                data={spending.shares
                  .map((s) => ({
                    label: s.label,
                    value: s[key as "rural" | "urban"],
                  }))
                  .sort((a, b) => b.value - a.value)
                  .slice(0, 10)}
                format={percent}
                unit="%"
              />
            </ChartCard>
          ))}
        </Section>

        <Section
          icon={HeartPulse}
          id="health"
          title="Health"
          source="National Family Health Survey, NFHS-4 (2015-16) and NFHS-5 (2019-21)"
        >
          <div className="lg:col-span-2">
            <ChartCard
              title="Health, nutrition and living conditions"
              note="Then and now. Green means the change is an improvement."
            >
              <HealthTable rows={health} />
            </ChartCard>
          </div>
        </Section>

        <Section
          icon={Sun}
          id="energy"
          title="Clean energy"
          source="Ministry of New and Renewable Energy, installed capacity"
        >
          <div className="lg:col-span-2">
            <ChartCard
              title={`Renewable power capacity: ${energy.total != null ? gw(energy.total) : "–"}`}
              note={`Gigawatts installed, monthly, to ${energy.latestMonth ? monthLabel(energy.latestMonth) : ""}. Excludes large hydro (about 2.2 GW), which MoSPI reports only from 2024.`}
            >
              <LineChart
                label="Tamil Nadu installed renewable power capacity by source, monthly"
                data={energy.capacity}
                series={ENERGY_SERIES}
                format={gw}
                unit="GW"
                formatX={monthLabel}
                height={260}
              />
            </ChartCard>
          </div>
        </Section>
      </ActiveTab.Provider>

      <DataSources />
    </div>
  );
}
