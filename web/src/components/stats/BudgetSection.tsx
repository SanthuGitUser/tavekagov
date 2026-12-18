import { Download, Search } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

import { BarList } from "@/components/stats/charts";
import { Input } from "@/components/ui/input";
import { budget, changeRows, demandsCsv, demandRows, schemeCategories, schemeRows, schemesCsv, type Comparison, type Measure, type SchemeKind } from "@/lib/budget";
import { downloadCsv, type CsvTable } from "@/lib/downloadCsv";
import { cn } from "@/lib/utils";

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const dec1 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });
const crore = (v: number) => (v > 0 && v < 1 ? "Under ₹1 cr" : `₹${inr.format(v)} cr`);
const linkClass = "text-teal-700 hover:underline dark:text-teal-400";
const TOP = 12;

function Panel({
  title,
  note,
  wide,
  csv,
  children,
}: {
  title: string;
  note?: ReactNode;
  wide?: boolean;
  /** Adds a download button for the whole table, whatever is filtered on screen. */
  csv?: CsvTable;
  children: ReactNode;
}) {
  return (
    <section
      className={cn("min-w-0 rounded-xl border border-border bg-card p-4 shadow-card sm:p-5", wide && "lg:col-span-2")}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {csv ? (
          <button
            type="button"
            onClick={() => downloadCsv(csv)}
            aria-label={`Download CSV: ${csv.name}`}
            className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-teal-700 hover:bg-teal-50 hover:text-teal-800 dark:text-teal-400 dark:hover:bg-teal-950/50"
          >
            <Download aria-hidden className="size-3.5" />
            CSV
          </button>
        ) : null}
      </div>
      {note ? <p className="mt-0.5 text-xs text-muted-foreground">{note}</p> : null}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={o.id === value}
          onClick={() => onChange(o.id)}
          className={cn(
            "rounded-full border px-2.5 py-1 text-xs",
            o.id === value
              ? "border-teal-700 bg-teal-700 font-medium text-white"
              : "border-border text-foreground hover:border-teal-500/60",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function SearchBox({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="relative w-full sm:w-64">
      <Search
        aria-hidden
        className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pl-8"
      />
    </div>
  );
}

const MEASURES: { id: Measure; label: string }[] = [
  { id: "total", label: "All spending" },
  { id: "revenue", label: "Running costs" },
  { id: "capital", label: "Building and assets" },
  { id: "loan", label: "Loans given" },
];

const VIEWS: { id: Comparison | "now"; label: string }[] = [
  { id: "now", label: budget.year },
  { id: "last_year", label: "Change from 2025-26" },
  { id: "interim", label: "Change from the interim budget" },
];

const VIEW_NOTES: Record<Comparison, string> = {
  last_year:
    "This year's plan against the 2025-26 revised estimate (what the state then expected to spend, not final accounts). Biggest changes first, not adjusted for inflation. One-off payments in either year can cause large swings.",
  interim:
    "The revised budget, presented after the May 2026 election, against the interim budget presented before it. Both are for 2026-27. Biggest changes first.",
};

const signed = (v: number, text: string) => `${v < 0 ? "−" : "+"}${text}`;

function Changes({ rows }: { rows: ReturnType<typeof changeRows> }) {
  const max = Math.max(...rows.map((r) => Math.abs(r.change)), 1);
  return (
    <ul className="grid gap-x-8 gap-y-3 lg:grid-cols-2">
      {rows.map((d) => {
        const same = Math.abs(d.change) < 0.5;
        return (
          <li key={d.name} className="min-w-0">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 text-foreground">
                {d.name}
                <span className="block text-xs tabular-nums text-muted-foreground">
                  {crore(d.before)} → {crore(d.now)}
                </span>
              </span>
              <span className="shrink-0 text-right tabular-nums">
                <span className="font-semibold text-foreground">
                  {same ? "No real change" : signed(d.change, crore(Math.abs(d.change)))}
                </span>
                {same || d.percent === null ? null : (
                  <span className="block text-xs text-muted-foreground">
                    {signed(d.percent, dec1.format(Math.abs(d.percent)))}%
                  </span>
                )}
              </span>
            </div>
            <div className="mt-1 h-1.5 rounded-full bg-muted">
              <div
                className={cn("h-1.5 rounded-full", d.change < 0 ? "bg-amber-500" : "bg-teal-500")}
                style={{ width: `${same ? 0 : Math.max(0.5, (Math.abs(d.change) / max) * 100)}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Departments() {
  const [view, setView] = useState<Comparison | "now">("now");
  const [query, setQuery] = useState("");
  const [measure, setMeasure] = useState<Measure>("total");
  const [all, setAll] = useState(false);
  const rows = useMemo(() => demandRows(query, measure), [query, measure]);
  const changes = useMemo(() => (view === "now" ? [] : changeRows(query, measure, view)), [query, measure, view]);
  const count = view === "now" ? rows.length : changes.length;
  const searching = query.trim() !== "";
  const shown = all || searching ? rows : rows.slice(0, TOP);
  const max = rows[0]?.value || 1;
  return (
    <Panel
      wide
      title="Where the money goes, by department"
      csv={demandsCsv()}
      note={
        view === "now"
          ? `Each department's budget for ${budget.year}. Percentages are of all spending of that kind, leaving out ${crore(budget.debt_repayment)} to repay debt.`
          : VIEW_NOTES[view]
      }
    >
      <div className="mb-3">
        <Choices label="Show" options={VIEWS} value={view} onChange={setView} />
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Choices label="Kind of spending" options={MEASURES} value={measure} onChange={setMeasure} />
        <SearchBox label="Find a department" value={query} onChange={setQuery} />
      </div>
      {count === 0 ? <p className="text-sm text-muted-foreground">No department matches.</p> : null}
      {view === "now" ? (
        <ul className="grid gap-x-8 gap-y-3 lg:grid-cols-2">
          {shown.map((d) => (
            <li key={d.name} className="min-w-0">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 text-foreground">
                  {d.name}
                  {d.department ? <span className="block text-xs text-muted-foreground">{d.department}</span> : null}
                </span>
                <span className="shrink-0 tabular-nums">
                  <span className="font-semibold text-foreground">{crore(d.value)}</span>{" "}
                  <span className="text-xs text-muted-foreground">{d.share < 0.1 ? "<0.1" : dec1.format(d.share)}%</span>
                </span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-muted">
                <div
                  className="h-1.5 rounded-full bg-teal-500"
                  style={{ width: `${Math.max(0.5, (d.value / max) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Changes rows={all || searching ? changes : changes.slice(0, TOP)} />
      )}
      {!searching && count > TOP ? (
        <button type="button" onClick={() => setAll((v) => !v)} className={cn("mt-4 text-xs font-medium", linkClass)}>
          {all ? `Show top ${TOP}` : `Show all ${count}`}
        </button>
      ) : null}
      <p className="mt-3 text-xs text-muted-foreground">
        &ldquo;Debt Charges&rdquo; is mostly interest. These are gross amounts, so they add up to a little more than the
        ₹{inr.format(budget.total_spending)} crore total. Source:{" "}
        <a href={budget.sources.act.url} target="_blank" rel="noreferrer" className={linkClass}>
          {budget.sources.act.name}
        </a>
        {view === "now" ? null : " and the department demand books"}
        .
      </p>
    </Panel>
  );
}

const KINDS: { id: SchemeKind; label: string }[] = [
  { id: "ongoing", label: "Ongoing schemes" },
  { id: "new", label: `New in ${budget.year}` },
];

function Schemes() {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<SchemeKind>("ongoing");
  const [category, setCategory] = useState("");
  const rows = schemeRows(query, kind, category);
  return (
    <Panel
      wide
      title="Schemes"
      csv={schemesCsv()}
      note="The major schemes listed in the government's Citizen's Guide, not every scheme. Read the notes: some amounts are total or multi-year costs, not this year's spending."
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Choices
          label="Scheme type"
          options={KINDS}
          value={kind}
          onChange={(k) => {
            setKind(k);
            setCategory("");
          }}
        />
        <select
          aria-label="Topic"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-9 rounded-md border border-border bg-background px-2 text-sm text-foreground"
        >
          <option value="">All topics</option>
          {schemeCategories(kind).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <div className="w-full sm:ml-auto sm:w-auto">
          <SearchBox label="Find a scheme" value={query} onChange={setQuery} />
        </div>
      </div>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">No scheme matches.</p> : null}
      <ul className="divide-y divide-border">
        {rows.map((s) => (
          <li key={s.name} className="flex items-baseline justify-between gap-4 py-2 text-sm">
            <span className="min-w-0 text-foreground">
              {s.name}
              <span className="block text-xs text-muted-foreground">
                {s.category}
                {s.note ? ` · ${s.note}` : ""}
              </span>
            </span>
            <span className="shrink-0 font-semibold tabular-nums">
              {s.crore === null ? (
                <span className="font-normal text-muted-foreground">No amount given</span>
              ) : (
                crore(s.crore)
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">
        Source:{" "}
        <a href={budget.sources.guide.url} target="_blank" rel="noreferrer" className={linkClass}>
          {budget.sources.guide.name}
        </a>
        .
      </p>
    </Panel>
  );
}

function Glance() {
  const { columns, rows } = budget.glance;
  return (
    <Panel
      wide
      title="Budget at a glance"
      note="₹ crore. The interim budget came before the May 2026 election, the revised budget after it."
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-sm">
          <thead>
            <tr>
              <th scope="col" className="pb-1 text-left">
                <span className="sr-only">Item</span>
              </th>
              {columns.map((c) => (
                <th key={c} scope="col" className="pb-1 pl-3 text-right text-xs font-medium text-muted-foreground">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.label}>
                <th scope="row" className="py-1.5 text-left font-normal">
                  {r.label}
                </th>
                {r.values.map((v, i) => (
                  <td
                    key={columns[i]}
                    className={cn("py-1.5 pl-3 text-right tabular-nums", i === r.values.length - 1 && "font-semibold")}
                  >
                    {inr.format(v)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/** The state budget by department and scheme: plans, not money spent. */
export function BudgetSection() {
  return (
    <>
      <p className="text-sm text-muted-foreground lg:col-span-2">
        The {budget.stage} for {budget.year} plans{" "}
        <strong className="text-foreground">₹{inr.format(budget.total_spending)} crore</strong> of spending. These are
        plans approved by the Assembly, not money already spent.
      </p>
      <Departments />
      <Schemes />
      <Panel
        title="Where the state's revenue comes from"
        note={`Revenue receipts, ${budget.year}. Borrowing covers most of the gap between this and total spending.`}
      >
        <BarList
          label={`Tamil Nadu revenue receipts by source, ${budget.year} ${budget.stage}`}
          data={budget.revenue_sources}
          format={crore}
          unit="₹ crore"
        />
      </Panel>
      <Panel
        title="What running costs pay for"
        note={`Revenue expenditure, ${budget.year}. Building and loans are separate.`}
      >
        <BarList
          label={`Tamil Nadu revenue spending by type, ${budget.year} ${budget.stage}`}
          data={budget.revenue_spending}
          format={crore}
          unit="₹ crore"
        />
      </Panel>
      <Glance />
    </>
  );
}
