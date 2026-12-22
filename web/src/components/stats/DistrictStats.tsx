
import { Download } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import stats from "virtual:tn-stats";

import { DistrictMap } from "@/components/stats/DistrictMap";
import { ChartCard } from "@/components/stats/StatsLayout";
import { BarList } from "@/components/stats/charts";
import {
  crore,
  dec1,
  inr,
  monthLabel,
  percent,
  percentFixed,
  rupees,
} from "@/components/stats/format";
import { downloadCsv } from "@/lib/downloadCsv";
import { cn } from "@/lib/utils";

export type Districts = NonNullable<typeof stats.districts>;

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
export function DistrictTable({ data }: { data: Districts }) {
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
export function DistrictMapAndMix({ data }: { data: Districts }) {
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
