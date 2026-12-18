/** The state budget by department and scheme (built by TN-Budget/build_budget.py). */
import type { CsvTable } from "@/lib/downloadCsv";
import manifest from "../../../TN-Budget/manifests/budget.json";

export type Measure = "total" | "revenue" | "capital" | "loan";
export type SchemeKind = "ongoing" | "new";

type Amounts = Record<Measure, number>;
/** Earlier figures for the same demand: 2025-26 revised estimate, 2026-27 interim budget. */
export type Comparison = "last_year" | "interim";

export type Demand = {
  demand: number | null;
  name: string;
  /** The department in charge, when the demand has a different name. */
  department: string | null;
} & Amounts &
  Record<Comparison, Amounts>;

export type Scheme = {
  kind: string;
  category: string;
  name: string;
  /** ₹ crore; null when the guide gives no amount. */
  crore: number | null;
  note: string | null;
};

export const budget = manifest;
const demands: Demand[] = manifest.demands;
const schemes: Scheme[] = manifest.schemes;

function matches(query: string, ...fields: (string | null)[]): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const text = fields.filter(Boolean).join(" ").toLowerCase();
  return words.every((w) => text.includes(w));
}

/** Demands with money of this kind, largest first, with their share of all such spending. */
export function demandRows(query: string, measure: Measure) {
  const all = demands.reduce((sum, d) => sum + d[measure], 0);
  return demands
    .filter((d) => d[measure] > 0 && matches(query, d.name, d.department))
    .map((d) => ({ name: d.name, department: d.department, value: d[measure], share: (d[measure] / all) * 100 }))
    .sort((a, b) => b.value - a.value);
}

/** Change in each demand since an earlier budget, biggest change (up or down) first. */
export function changeRows(query: string, measure: Measure, since: Comparison) {
  return demands
    .filter((d) => (d[measure] > 0 || d[since][measure] > 0) && matches(query, d.name, d.department))
    .map((d) => {
      const before = d[since][measure];
      const change = d[measure] - before;
      return {
        name: d.name,
        department: d.department,
        before,
        now: d[measure],
        change,
        /** Null when the earlier amount is too small (under ₹1 crore) for a percentage to mean much. */
        percent: before >= 1 ? (change / before) * 100 : null,
      };
    })
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
}

export function schemeCategories(kind: SchemeKind): string[] {
  return [...new Set(schemes.filter((s) => s.kind === kind).map((s) => s.category))].sort();
}

/** Schemes of one kind, largest amount first; those without an amount come last. */
export function schemeRows(query: string, kind: SchemeKind, category = ""): Scheme[] {
  return schemes
    .filter((s) => s.kind === kind && (!category || s.category === category) && matches(query, s.name, s.category, s.note))
    .sort((a, b) => (b.crore ?? -1) - (a.crore ?? -1));
}

/** Every department with its amounts, in ₹ crore. */
export function demandsCsv(): CsvTable {
  return {
    name: `Tamil Nadu budget ${manifest.year} by department`,
    head: ["Demand", "Name", "Department", "Total", "Running costs", "Building and assets", "Loans given", "Total, 2025-26 revised estimate", "Total, 2026-27 interim budget"],
    rows: demands.map((d) => [d.demand, d.name, d.department, d.total, d.revenue, d.capital, d.loan, d.last_year.total, d.interim.total]),
  };
}

export function schemesCsv(): CsvTable {
  return {
    name: `Tamil Nadu budget ${manifest.year} schemes`,
    head: ["Type", "Topic", "Scheme", "₹ crore", "Note"],
    rows: schemes.map((s) => [s.kind, s.category, s.name, s.crore, s.note]),
  };
}
