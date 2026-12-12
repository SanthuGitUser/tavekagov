import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { Plugin } from "vite";

const TN_STATS_ID = "virtual:tn-stats";
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

type Row = Record<string, unknown>;
export type Point = { x: string; values: Record<string, number | null> };
export type Bar = { label: string; value: number };
export type TnStats = {
  fetchedAt: string;
  nas: {
    gsdp: Point[];
    growth: Point[];
    perCapita: Point[];
    sectorsYear: string;
    sectors: Bar[];
  };
  cpi: { inflation: Point[]; divisionsMonth: string; divisions: Bar[] };
  plfs: { unemployment: Point[]; participation: Point[]; latestCalendar: { year: string; unemployment: number | null; participation: number | null } };
  asi: { factories: Point[]; persons: Point[]; gva: Point[] };
};

function num(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

const round = (n: number | null, digits = 2): number | null =>
  n === null ? null : Math.round(n * 10 ** digits) / 10 ** digits;

function readRows(repoRoot: string, name: string, watch: (file: string) => void): { rows: Row[]; fetchedAt: string } {
  const file = path.join(repoRoot, "TN-MoSPI-Stats", "manifests", `${name}.json`);
  watch(file);
  const payload = JSON.parse(readFileSync(file, "utf-8")) as { rows?: Row[]; fetched_at?: string };
  return { rows: Array.isArray(payload.rows) ? payload.rows : [], fetchedAt: payload.fetched_at ?? "" };
}

const byX = (a: Point, b: Point) => a.x.localeCompare(b.x);

function nasSeries(rows: Row[], indicator: string, scale = 1): Point[] {
  return rows
    .filter((r) => r.indicator === indicator && !r.industry)
    .map((r) => ({
      x: String(r.year),
      values: {
        current: round((num(r.current_price) ?? NaN) / scale),
        constant: round((num(r.constant_price) ?? NaN) / scale),
      },
    }))
    .map((p) => ({ ...p, values: Object.fromEntries(Object.entries(p.values).map(([k, v]) => [k, Number.isFinite(v) ? v : null])) }))
    .sort(byX);
}

function summarizeNas(rows: Row[]): TnStats["nas"] {
  const gsva = rows.filter((r) => r.indicator === "Gross State Value Added" && r.industry && !r.subindustry);
  const years = [...new Set(gsva.map((r) => String(r.year)))].sort();
  const sectorsYear = years.at(-1) ?? "";
  const sectors = gsva
    .filter((r) => String(r.year) === sectorsYear && !String(r.industry).startsWith("Total"))
    // ₹ lakh -> ₹ crore
    .map((r) => ({ label: String(r.industry), value: round((num(r.current_price) ?? 0) / 100, 0) ?? 0 }))
    .sort((a, b) => b.value - a.value);
  return {
    // ₹ crore -> ₹ lakh crore
    gsdp: nasSeries(rows, "Gross State Domestic Product", 100000),
    growth: nasSeries(rows, "GSDP Growth Rate"),
    perCapita: nasSeries(rows, "Per Capita Net State Domestic Product"),
    sectorsYear,
    sectors,
  };
}

function monthKey(year: unknown, month: unknown): string | null {
  const m = MONTHS.indexOf(String(month));
  return m < 0 ? null : `${year}-${String(m + 1).padStart(2, "0")}`;
}

function summarizeCpi(rows: Row[]): TnStats["cpi"] {
  const combined = rows.filter((r) => r.sector === "Combined");
  const points = new Map<string, Point>();
  for (const r of combined) {
    const general = r.base_year === "2012" ? r.group === "General" : r.division === "CPI (General)";
    if (!general) continue;
    const key = monthKey(r.year, r.month);
    const value = num(r.inflation);
    if (!key || value === null) continue;
    const point = points.get(key) ?? { x: key, values: { base2012: null, base2024: null } };
    point.values[r.base_year === "2012" ? "base2012" : "base2024"] = value;
    points.set(key, point);
  }
  const inflation = [...points.values()].sort(byX);

  const recent = combined.filter((r) => r.base_year === "2024" && r.division !== "CPI (General)");
  const latest = recent.map((r) => monthKey(r.year, r.month) ?? "").sort().at(-1) ?? "";
  const divisions = recent
    .filter((r) => monthKey(r.year, r.month) === latest && num(r.inflation) !== null)
    .map((r) => ({ label: String(r.division), value: num(r.inflation) ?? 0 }))
    .sort((a, b) => b.value - a.value);
  return { inflation, divisionsMonth: latest, divisions };
}

/** PLFS headline cut: all of Tamil Nadu (rural + urban), age 15+, usual status (PS+SS), no other breakdown. */
function plfsHeadline(r: Row): boolean {
  return (
    r.sector === "rural + urban" &&
    r.AgeGroup === "15 years and above" &&
    r.weekly_status === "PS+SS" &&
    (r.religion ?? "all") === "all" &&
    (r.socialGroup ?? "all") === "all" &&
    (r.General_Education ?? "all") === "all"
  );
}

function summarizePlfs(rows: Row[]): TnStats["plfs"] {
  const headline = rows.filter(plfsHeadline);
  const series = (prefix: string, yearType: string): Point[] => {
    const points = new Map<string, Point>();
    for (const r of headline) {
      if (r.year_type !== yearType || !String(r.indicator).startsWith(prefix)) continue;
      const x = String(r.year).replace(/^PLFS /, "");
      const point = points.get(x) ?? { x, values: { person: null, male: null, female: null } };
      point.values[String(r.gender)] = num(r.value);
      points.set(x, point);
    }
    return [...points.values()].sort(byX);
  };
  const urCal = series("UR", "Calendar Year").at(-1);
  const lfprCal = series("LFPR", "Calendar Year").at(-1);
  return {
    unemployment: series("UR", "Agriculture Year"),
    participation: series("LFPR", "Agriculture Year"),
    latestCalendar: {
      year: urCal?.x ?? "",
      unemployment: urCal?.values.person ?? null,
      participation: lfprCal?.values.person ?? null,
    },
  };
}

function summarizeAsi(rows: Row[]): TnStats["asi"] {
  const series = (indicator: string, scale = 1, digits = 0): Point[] => {
    // The all-industries total is repeated under each NIC level; keep one value per year.
    const byYear = new Map<string, Point>();
    for (const r of rows) {
      if (r.indicator !== indicator || byYear.has(String(r.year))) continue;
      const value = round((num(r.value) ?? NaN) / scale, digits);
      if (Number.isFinite(value)) byYear.set(String(r.year), { x: String(r.year), values: { value } });
    }
    return [...byYear.values()].sort(byX);
  };
  return {
    factories: series("Number of Factories"),
    // persons -> lakh persons
    persons: series("Total Number of Persons Engaged", 100000, 2),
    // ASI money values are in ₹ lakh -> ₹ lakh crore
    gva: series("Gross Value Added", 10000000, 2),
  };
}

export function buildTnStats(repoRoot: string, watch: (file: string) => void = () => {}): TnStats {
  const nas = readRows(repoRoot, "nas", watch);
  const cpi = readRows(repoRoot, "cpi", watch);
  const plfs = readRows(repoRoot, "plfs", watch);
  const asi = readRows(repoRoot, "asi", watch);
  return {
    fetchedAt: [nas, cpi, plfs, asi].map((d) => d.fetchedAt).sort().at(-1) ?? "",
    nas: summarizeNas(nas.rows),
    cpi: summarizeCpi(cpi.rows),
    plfs: summarizePlfs(plfs.rows),
    asi: summarizeAsi(asi.rows),
  };
}

/** `import stats from "virtual:tn-stats"`: chart-ready Tamil Nadu statistics from TN-MoSPI-Stats. */
export function tnStatsPlugin(): Plugin {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  return {
    name: "tn-stats",
    resolveId(id) {
      return id === TN_STATS_ID ? `\0${TN_STATS_ID}` : null;
    },
    load(id) {
      if (id !== `\0${TN_STATS_ID}`) return null;
      const stats = buildTnStats(repoRoot, (file) => this.addWatchFile(file));
      return `export default JSON.parse(${JSON.stringify(JSON.stringify(stats))});`;
    },
  };
}
