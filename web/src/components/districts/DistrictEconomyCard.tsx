import { ChartLine, Users } from "lucide-react";
import { Link } from "react-router-dom";

import { LineChart, type ChartPoint } from "@/components/stats/charts";
import { Card, CardContent } from "@/components/ui/card";
import { getDistrictConstituencyCount } from "@/lib/tamilNaduConstituencies";
import {
  districtIncome,
  districtHighlights,
  districtIncomeRow,
  shortRupees,
} from "@/lib/districtIncome";

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const dec1 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

function monthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1).toLocaleString("en-IN", {
    month: "short",
    year: "numeric",
  });
}

/** One district's economy: size, rank, growth, income per person and its three biggest sectors. */
export function DistrictEconomyCard({ name }: { name: string }) {
  const data = districtIncome;
  const row = districtIncomeRow(name);
  if (!data || !row) return null;
  const rank = data.rows.findIndex((r) => r.district === name) + 1;
  const incomeRank =
    [...data.rows]
      .filter((r) => r.perCapita !== null)
      .sort((a, b) => b.perCapita! - a.perCapita!)
      .findIndex((r) => r.district === name) + 1;
  const highlights = districtHighlights(name);
  const seats = getDistrictConstituencyCount(name);
  const facts = [
    {
      label: "Size of economy",
      value: `₹${inr.format(row.gddp)} cr`,
      note: `#${rank} of ${data.rows.length}; ${dec1.format(row.share)}% of the state`,
    },
    {
      label: "Income per person",
      value: row.perCapita === null ? "–" : shortRupees(row.perCapita),
      note: `#${incomeRank} of ${data.rows.length}; state ${data.state.perCapita === null ? "–" : shortRupees(data.state.perCapita)}`,
    },
    {
      label: "Real growth",
      value: row.growth === null ? "–" : `${dec1.format(row.growth)}%`,
      note: `on ${data.previousYear}; state ${data.state.growth === null ? "–" : `${dec1.format(data.state.growth)}%`}`,
    },
  ];
  const trendSeries = [
    { key: "district", label: name },
    { key: "state", label: "Tamil Nadu" },
  ];
  const incomeTrend: ChartPoint[] = data.years.map((x, i) => ({
    x,
    values: {
      district: row.perCapitaTrend[i],
      state: data.state.perCapitaTrend[i],
    },
  }));
  const hasInflationTrend = row.inflationTrend.some((v) => v !== null);
  const inflationTrend: ChartPoint[] = data.inflationMonths.map((x, i) => ({
    x,
    values: {
      district: row.inflationTrend[i],
      state: data.state.inflationTrend[i],
    },
  }));
  if (row.inflation !== null && data.inflationMonth) {
    const month = monthLabel(data.inflationMonth);
    facts.push({
      label: "Inflation",
      value: `${dec1.format(row.inflation)}%`,
      note: `${month}, year on year; state ${data.state.inflation === null ? "–" : `${dec1.format(data.state.inflation)}%`}`,
    });
  }
  return (
    <Card className="mb-3">
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground">
            {name}'s economy, {data.year}
            {data.provisional ? " (provisional)" : ""}
          </h2>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <Link
              to={`/constituencies?district=${encodeURIComponent(name)}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
            >
              <Users aria-hidden className="size-3.5" />
              {seats
                ? `${name}'s ${seats} constituencies`
                : `${name}'s constituencies`}
              <span aria-hidden>→</span>
            </Link>
            <Link
              to={`/stats?tab=districts&district=${encodeURIComponent(name)}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
            >
              <ChartLine aria-hidden className="size-3.5" />
              Compare with other districts
              <span aria-hidden>→</span>
            </Link>
          </div>
        </div>
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {facts.map((f) => (
            <div key={f.label} className="rounded-lg border border-border p-3">
              <dt className="text-xs text-muted-foreground">{f.label}</dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">
                {f.value}
              </dd>
              <dd className="text-xs text-muted-foreground">{f.note}</dd>
            </div>
          ))}
        </dl>
        {highlights.length ? (
          <ul className="list-disc space-y-0.5 pl-5 text-sm text-foreground">
            {highlights.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : null}
        <div className={hasInflationTrend ? "grid gap-4 lg:grid-cols-2" : ""}>
          <figure>
            <figcaption className="mb-1 text-xs font-medium text-foreground">
              Income per person, {data.years[0]} to {data.year}
            </figcaption>
            <LineChart
              label={`${name} and Tamil Nadu income per person by year`}
              data={incomeTrend}
              series={trendSeries}
              format={(v) => `₹${inr.format(v)}`}
              unit="₹"
              height={180}
            />
          </figure>
          {hasInflationTrend ? (
            <figure>
              <figcaption className="mb-1 text-xs font-medium text-foreground">
                Inflation, year on year, {monthLabel(data.inflationMonths[0])}{" "}
                to {monthLabel(data.inflationMonth)}
              </figcaption>
              <LineChart
                label={`${name} and Tamil Nadu inflation by month`}
                data={inflationTrend}
                series={trendSeries}
                format={(v) => `${dec1.format(v)}%`}
                formatX={monthLabel}
                unit="%"
                height={180}
              />
            </figure>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground">
          Farming & mining {dec1.format(row.primary)}% · industry{" "}
          {dec1.format(row.secondary)}% · services {dec1.format(row.tertiary)}%.
          Largest sectors:{" "}
          {row.sectors
            .slice(0, 3)
            .map((s) => `${s.label.toLowerCase()} (₹${inr.format(s.value)} cr)`)
            .join(", ")}
          . Source: Department of Economics and Statistics (district income
          estimates and state consumer price index).
        </p>
      </CardContent>
    </Card>
  );
}
