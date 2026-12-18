/** The state budget by department and scheme (built by TN-Budget/build_budget.py). */
import type { CsvTable } from "@/lib/downloadCsv";
import manifest from "../../../TN-Budget/manifests/budget.json";

export type Measure = "total" | "revenue" | "capital" | "loan";
export type SchemeKind = "ongoing" | "new";

export type Demand = {
  demand: number | null;
  name: string;
  /** The department in charge, when the demand has a different name. */
  department: string | null;
} & Record<Measure, number>;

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
    head: ["Demand", "Name", "Department", "Total", "Running costs", "Building and assets", "Loans given"],
    rows: demands.map((d) => [d.demand, d.name, d.department, d.total, d.revenue, d.capital, d.loan]),
  };
}

export function schemesCsv(): CsvTable {
  return {
    name: `Tamil Nadu budget ${manifest.year} schemes`,
    head: ["Type", "Topic", "Scheme", "₹ crore", "Note"],
    rows: schemes.map((s) => [s.kind, s.category, s.name, s.crore, s.note]),
  };
}
