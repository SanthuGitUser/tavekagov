import { format, parseISO } from "date-fns";
import {
  BriefcaseBusiness,
  Factory,
  GraduationCap,
  HeartPulse,
  IndianRupee,
  Landmark,
  MapPin,
  ShoppingBasket,
  ShoppingCart,
  Sun,
  Wallet,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import stats from "virtual:tn-stats";

import { BudgetSection } from "@/components/stats/BudgetSection";
import { DataSources } from "@/components/stats/DataSources";
import {
  DistrictMapAndMix,
  DistrictTable,
} from "@/components/stats/DistrictStats";
import { BudgetTable, RatiosTable } from "@/components/stats/FinanceTables";
import { headlineTiles } from "@/components/stats/headlineTiles";
import { HealthTable } from "@/components/stats/HealthTable";
import { VS_ALL_STATES } from "@/components/stats/series";
import { ChartCard, Section, StatTile } from "@/components/stats/StatsLayout";
import { BarList, LineChart } from "@/components/stats/charts";
import {
  crore,
  dec2,
  gw,
  inr,
  lakh,
  lakhCrore,
  last,
  monthLabel,
  percent,
  rupees,
  shortYear,
} from "@/components/stats/format";
import { ActiveTab, type TabId, TABS } from "@/components/stats/statsTabs";
import { budget } from "@/lib/budget";
import { cn } from "@/lib/utils";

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

const GENDER_SERIES = [
  { key: "person", label: "All persons" },
  { key: "male", label: "Men" },
  { key: "female", label: "Women" },
];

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
  const tiles = headlineTiles();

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
