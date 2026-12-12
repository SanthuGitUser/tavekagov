import { format, parseISO } from "date-fns";
import { BriefcaseBusiness, Factory, IndianRupee, ShoppingCart, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import stats from "virtual:tn-stats";

import { BarList, LineChart } from "@/components/stats/charts";

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const dec1 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });
const dec2 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

const lakhCrore = (v: number) => `₹${dec2.format(v)}L cr`;
const percent = (v: number) => `${dec1.format(v)}%`;
const rupees = (v: number) => `₹${inr.format(v)}`;
const crore = (v: number) => `₹${inr.format(v)} cr`;

function monthLabel(key: string): string {
  try {
    return format(parseISO(`${key}-01`), "MMM yyyy");
  } catch {
    return key;
  }
}

function last<T>(items: T[]): T | undefined {
  return items[items.length - 1];
}

type Tile = { label: string; value: string; note: string };

function StatTile({ label, value, note }: Tile) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-card">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-foreground">{value}</div>
      <div className="mt-0.5 text-xs text-muted-foreground">{note}</div>
    </div>
  );
}

function ChartCard({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-card sm:p-5">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {note && <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Section({ icon: Icon, title, source, children }: { icon: LucideIcon; title: string; source: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <Icon aria-hidden className="size-5 text-teal-600 dark:text-teal-400" />
          {title}
        </h2>
        <span className="text-xs text-muted-foreground">{source}</span>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">{children}</div>
    </section>
  );
}

const PRICE_SERIES = [
  { key: "current", label: "Current prices" },
  { key: "constant", label: "Constant prices (2011-12)" },
];
const GENDER_SERIES = [
  { key: "person", label: "All persons" },
  { key: "male", label: "Men" },
  { key: "female", label: "Women" },
];

export default function StatsPage() {
  const { nas, cpi, plfs, asi } = stats;
  const gsdp = last(nas.gsdp);
  const growth = last(nas.growth);
  const perCapita = last(nas.perCapita);
  const inflation = last(cpi.inflation);
  const latestInflation = inflation?.values.base2024 ?? inflation?.values.base2012 ?? null;
  const factories = last(asi.factories);
  const updated = stats.fetchedAt ? format(parseISO(stats.fetchedAt), "d MMM yyyy") : "";

  const tiles: Tile[] = [
    { label: "State GDP (GSDP)", value: gsdp?.values.current != null ? lakhCrore(gsdp.values.current) : "–", note: `${gsdp?.x ?? ""}, current prices` },
    { label: "GSDP growth", value: growth?.values.constant != null ? percent(growth.values.constant) : "–", note: `${growth?.x ?? ""}, real (constant prices)` },
    { label: "Income per person", value: perCapita?.values.current != null ? rupees(perCapita.values.current) : "–", note: `${perCapita?.x ?? ""}, per-capita NSDP` },
    { label: "Inflation", value: latestInflation != null ? percent(latestInflation) : "–", note: `${inflation ? monthLabel(inflation.x) : ""}, consumer prices` },
    { label: "Unemployment", value: plfs.latestCalendar.unemployment != null ? percent(plfs.latestCalendar.unemployment) : "–", note: `${plfs.latestCalendar.year}, age 15+` },
    { label: "Factories", value: factories?.values.value != null ? inr.format(factories.values.value) : "–", note: `${factories?.x ?? ""}, registered factories` },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-6 sm:px-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Tamil Nadu in numbers</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          The state's economy, prices, jobs and industries, from the Ministry of Statistics and Programme
          Implementation (MoSPI). Refreshed monthly{updated ? `; last fetched ${updated}` : ""}.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {tiles.map((t) => (
          <StatTile key={t.label} {...t} />
        ))}
      </div>

      <Section icon={IndianRupee} title="Economy" source="National Accounts Statistics, base year 2011-12">
        <ChartCard title="Gross State Domestic Product" note="₹ lakh crore. Constant prices remove the effect of inflation.">
          <LineChart label="Tamil Nadu GSDP by year" data={nas.gsdp} series={PRICE_SERIES} format={lakhCrore} />
        </ChartCard>
        <ChartCard title="GSDP growth rate" note="Year-on-year change, per cent.">
          <LineChart label="Tamil Nadu GSDP growth rate by year" data={nas.growth} series={PRICE_SERIES} format={percent} />
        </ChartCard>
        <ChartCard title="Income per person" note="Per-capita net state domestic product, ₹ per year.">
          <LineChart label="Tamil Nadu per-capita NSDP by year" data={nas.perCapita} series={PRICE_SERIES} format={rupees} />
        </ChartCard>
        <ChartCard title="Output by sector" note={`Gross state value added, ${nas.sectorsYear}, current prices.`}>
          <BarList label={`Tamil Nadu gross state value added by sector, ${nas.sectorsYear}`} data={nas.sectors} format={crore} />
        </ChartCard>
      </Section>

      <Section icon={ShoppingCart} title="Prices" source="Consumer Price Index, rural and urban combined">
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
            formatX={monthLabel}
          />
        </ChartCard>
        <ChartCard title="Inflation by category" note={`${monthLabel(cpi.divisionsMonth)}, per cent.`}>
          <BarList label={`Tamil Nadu inflation by category, ${monthLabel(cpi.divisionsMonth)}`} data={cpi.divisions} format={percent} />
        </ChartCard>
      </Section>

      <Section icon={BriefcaseBusiness} title="Jobs" source="Periodic Labour Force Survey, age 15+, usual status, July–June years">
        <ChartCard title="Unemployment rate" note="Share of the labour force without work, per cent.">
          <LineChart label="Tamil Nadu unemployment rate by year" data={plfs.unemployment} series={GENDER_SERIES} format={percent} />
        </ChartCard>
        <ChartCard title="Labour force participation" note="Share of people working or looking for work, per cent.">
          <LineChart label="Tamil Nadu labour force participation rate by year" data={plfs.participation} series={GENDER_SERIES} format={percent} />
        </ChartCard>
      </Section>

      <Section icon={Factory} title="Industries" source="Annual Survey of Industries, all registered factories">
        <ChartCard title="Number of factories">
          <LineChart label="Tamil Nadu number of factories by year" data={asi.factories} series={[{ key: "value", label: "Factories" }]} format={(v) => inr.format(v)} />
        </ChartCard>
        <ChartCard title="People employed in factories" note="Lakh persons.">
          <LineChart label="People employed in Tamil Nadu factories by year" data={asi.persons} series={[{ key: "value", label: "Persons" }]} format={(v) => `${dec2.format(v)}L`} />
        </ChartCard>
        <ChartCard title="Value added by factories" note="Gross value added, ₹ lakh crore, current prices.">
          <LineChart label="Gross value added by Tamil Nadu factories by year" data={asi.gva} series={[{ key: "value", label: "Value added" }]} format={lakhCrore} />
        </ChartCard>
      </Section>

      <p className="text-xs text-muted-foreground">
        Source:{" "}
        <a className="underline hover:text-foreground" href="https://esankhyiki.mospi.gov.in/" target="_blank" rel="noreferrer">
          MoSPI eSankhyiki
        </a>
        . Figures are as published by MoSPI; recent years are often provisional estimates and get revised.
      </p>
    </div>
  );
}
