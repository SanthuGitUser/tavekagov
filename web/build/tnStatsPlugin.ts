import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { Plugin } from "vite";

import { readDistrictElections } from "./districtElections.ts";

const TN_STATS_ID = "virtual:tn-stats";
const TN_STATS_HEADLINE_ID = "virtual:tn-stats-headline";
/** Only the district income summary, for the districts page. */
const TN_DISTRICT_INCOME_ID = "virtual:tn-district-income";
const TN_DISTRICT_ELECTIONS_ID = "virtual:tn-district-elections";
const TN_IDS = [TN_STATS_ID, TN_STATS_HEADLINE_ID, TN_DISTRICT_INCOME_ID, TN_DISTRICT_ELECTIONS_ID];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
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
  plfs: {
    unemployment: Point[];
    participation: Point[];
    latestCalendar: {
      year: string;
      unemployment: number | null;
      participation: number | null;
    };
  };
  asi: { factories: Point[]; persons: Point[]; gva: Point[] };
  schools: {
    counts: Point[];
    ptr: Point[];
    dropoutYear: string;
    dropout: Bar[];
    gerYear: string;
    ger: Bar[];
  };
  higher: { institutions: Point[]; enrolment: Point[]; ger: Point[] };
  spending: {
    year: string;
    mpce: { rural: number | null; urban: number | null };
    gini: { rural: number | null; urban: number | null };
    shares: { label: string; rural: number; urban: number }[];
  };
  health: {
    label: string;
    unit: string;
    nfhs4: number | null;
    nfhs5: number | null;
    lowerIsBetter: boolean;
  }[];
  energy: { capacity: Point[]; latestMonth: string; total: number | null };
  finance: {
    edition: string;
    debt: Point[];
    debtGsdp: Point[];
    budgetYears: string[];
    budget: { label: string; values: (number | null)[] }[];
    ratiosYear: string;
    ratios: { label: string; tn: number | null; all: number | null }[];
    education: Point[];
    health: Point[];
    /** Tamil Nadu budget lines from the RBI appendices, ₹ crore, for `breakdownYear`. */
    breakdownYear: string;
    revenueSources: Bar[];
    spendingHeads: Bar[];
  } | null;
  districts: DistrictIncome | null;
};

export type DistrictRow = {
  district: string;
  /** Gross district domestic product, ₹ crore, current prices. */
  gddp: number;
  /** Share of the state's GSDP, per cent. */
  share: number;
  /** Real growth on the previous year (constant prices), per cent. */
  growth: number | null;
  /** Net district product per person, ₹. */
  perCapita: number | null;
  /** Shares of gross value added, per cent. */
  primary: number;
  secondary: number;
  tertiary: number;
  /** Gross value added by sector, ₹ crore, largest first. */
  sectors: Bar[];
  /** Year-on-year consumer price inflation (DES state index, combined), per cent, in `inflationMonth`. */
  inflation: number | null;
  /** Net district product per person, ₹, one value per entry of `DistrictIncome.years`. */
  perCapitaTrend: (number | null)[];
  /** Year-on-year inflation, per cent, one value per entry of `DistrictIncome.inflationMonths`. */
  inflationTrend: (number | null)[];
};
export type DistrictIncome = {
  edition: string;
  year: string;
  previousYear: string;
  provisional: boolean;
  /** Largest economy first. */
  rows: DistrictRow[];
  state: DistrictRow;
  /** Latest month of the DES district inflation tables ("" if not available). */
  inflationMonth: string;
  /** Every year of the income series, oldest first. */
  years: string[];
  /** Every month of the inflation series ("YYYY-MM"), oldest first. */
  inflationMonths: string[];
};

function num(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

const round = (n: number | null, digits = 2): number | null =>
  n === null ? null : Math.round(n * 10 ** digits) / 10 ** digits;

function readRows(
  repoRoot: string,
  name: string,
  watch: (file: string) => void,
): { rows: Row[]; fetchedAt: string } {
  const file = path.join(
    repoRoot,
    "TN-MoSPI-Stats",
    "manifests",
    `${name}.json`,
  );
  watch(file);
  const payload = JSON.parse(readFileSync(file, "utf-8")) as {
    rows?: Row[];
    fetched_at?: string;
  };
  return {
    rows: Array.isArray(payload.rows) ? payload.rows : [],
    fetchedAt: payload.fetched_at ?? "",
  };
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
    .map((p) => ({
      ...p,
      values: Object.fromEntries(
        Object.entries(p.values).map(([k, v]) => [
          k,
          Number.isFinite(v) ? v : null,
        ]),
      ),
    }))
    .sort(byX);
}

function summarizeNas(rows: Row[]): TnStats["nas"] {
  const gsva = rows.filter(
    (r) =>
      r.indicator === "Gross State Value Added" && r.industry && !r.subindustry,
  );
  const years = [...new Set(gsva.map((r) => String(r.year)))].sort();
  const sectorsYear = years.at(-1) ?? "";
  const sectors = gsva
    .filter(
      (r) =>
        String(r.year) === sectorsYear &&
        !String(r.industry).startsWith("Total"),
    )
    // ₹ lakh -> ₹ crore
    .map((r) => ({
      label: String(r.industry),
      value: round((num(r.current_price) ?? 0) / 100, 0) ?? 0,
    }))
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
    const general =
      r.base_year === "2012"
        ? r.group === "General"
        : r.division === "CPI (General)";
    if (!general) continue;
    const key = monthKey(r.year, r.month);
    const value = num(r.inflation);
    if (!key || value === null) continue;
    const point = points.get(key) ?? {
      x: key,
      values: { base2012: null, base2024: null },
    };
    point.values[r.base_year === "2012" ? "base2012" : "base2024"] = value;
    points.set(key, point);
  }
  const inflation = [...points.values()].sort(byX);

  const recent = combined.filter(
    (r) => r.base_year === "2024" && r.division !== "CPI (General)",
  );
  const latest =
    recent
      .map((r) => monthKey(r.year, r.month) ?? "")
      .sort()
      .at(-1) ?? "";
  const divisions = recent
    .filter(
      (r) => monthKey(r.year, r.month) === latest && num(r.inflation) !== null,
    )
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
      if (r.year_type !== yearType || !String(r.indicator).startsWith(prefix))
        continue;
      const x = String(r.year).replace(/^PLFS /, "");
      const point = points.get(x) ?? {
        x,
        values: { person: null, male: null, female: null },
      };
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
      if (Number.isFinite(value))
        byYear.set(String(r.year), { x: String(r.year), values: { value } });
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

/** Points keyed by year with one value per series; `pick` returns [seriesKey, value] or null to skip. */
function seriesByYear(
  rows: Row[],
  pick: (r: Row) => [string, number | null] | null,
  keys: string[],
): Point[] {
  const points = new Map<string, Point>();
  for (const r of rows) {
    const hit = pick(r);
    if (!hit) continue;
    const x = String(r.year);
    const point = points.get(x) ?? {
      x,
      values: Object.fromEntries(keys.map((k) => [k, null])),
    };
    point.values[hit[0]] = hit[1];
    points.set(x, point);
  }
  return [...points.values()].sort(byX);
}

const latestYear = (rows: Row[]): string =>
  rows
    .map((r) => String(r.year))
    .sort()
    .at(-1) ?? "";
const EDUCATION_LEVELS = [
  "Primary (1-5)",
  "Upper Primary (6-8)",
  "Secondary (9-10)",
  "Higher Secondary (11-12)",
];

function summarizeSchools(rows: Row[]): TnStats["schools"] {
  const counts = seriesByYear(
    rows,
    (r) => {
      if (r.indicator === "Total number of School")
        return ["schools", num(r.value)];
      // students and teachers -> lakh
      if (r.indicator === "Total number of Enrolments")
        return ["students", round((num(r.value) ?? NaN) / 100000)];
      if (r.indicator === "Total number of Teachers")
        return ["teachers", round((num(r.value) ?? NaN) / 100000)];
      return null;
    },
    ["schools", "students", "teachers"],
  );
  const ptr = seriesByYear(
    rows,
    (r) =>
      r.indicator === "Pupil Teacher Ratio" ? ["value", num(r.value)] : null,
    ["value"],
  );
  const levelBars = (indicator: string, extra: (r: Row) => boolean) => {
    const matching = rows.filter(
      (r) => r.indicator === indicator && r.gender === "Total" && extra(r),
    );
    const year = latestYear(matching);
    const bars = EDUCATION_LEVELS.flatMap((level) => {
      const r = matching.find(
        (m) => String(m.year) === year && m.level_of_education === level,
      );
      const value = r ? num(r.value) : null;
      return value === null ? [] : [{ label: level, value }];
    });
    return { year, bars };
  };
  const dropout = levelBars("Dropout Rate", () => true);
  const ger = levelBars(
    "Gross Enrolment Ratio (GER)",
    (r) => r.social_group === "All",
  );
  return {
    counts,
    ptr,
    dropoutYear: dropout.year,
    dropout: dropout.bars,
    gerYear: ger.year,
    ger: ger.bars,
  };
}

function summarizeHigher(rows: Row[]): TnStats["higher"] {
  const genderKey = (g: unknown) =>
    g === "Both"
      ? "person"
      : g === "Male"
        ? "male"
        : g === "Female"
          ? "female"
          : null;
  return {
    institutions: seriesByYear(
      rows,
      (r) => {
        if (String(r.indicator).trim() === "Number of Universities")
          return ["universities", num(r.value)];
        if (r.indicator === "Number of Colleges")
          return ["colleges", num(r.value)];
        return null;
      },
      ["universities", "colleges"],
    ),
    // students -> lakh
    enrolment: seriesByYear(
      rows,
      (r) => {
        const key = genderKey(r.gender);
        return String(r.indicator).trim() === "Estimated Student Enrolment" &&
          r.education_level === "Grand Total" &&
          key
          ? [key, round((num(r.value) ?? NaN) / 100000)]
          : null;
      },
      ["person", "male", "female"],
    ),
    ger: seriesByYear(
      rows,
      (r) => {
        const key = genderKey(r.gender);
        return String(r.indicator).includes("Gross Enrolment Ratio") &&
          r.social_category === "All Categories" &&
          key
          ? [key, num(r.value)]
          : null;
      },
      ["person", "male", "female"],
    ),
  };
}

function summarizeSpending(rows: Row[]): TnStats["spending"] {
  // MoSPI's headline HCES figures exclude the imputed value of free items received from government schemes.
  const base = rows.filter((r) => r.imputation_type === "Without Imputation");
  const year = latestYear(base);
  const latest = base.filter((r) => String(r.year) === year);
  const value = (indicator: string, sector: string) =>
    num(
      latest.find((r) => r.indicator === indicator && r.sector === sector)
        ?.value,
    );
  const MPCE = "Average monthly per capita consumption expenditure (MPCE)";
  const GINI = "Gini Coefficient for Per Capita Consumption Expenditure";
  const SHARE =
    "Percentage Share of Monthly Per Capita Consumption Expenditure (MPCE) over Broad Categories in 30 Days";
  const shares = new Map<
    string,
    { label: string; rural: number; urban: number }
  >();
  for (const r of latest) {
    const label = String(r.item_category ?? "").trim();
    // Food Total / Non-Food Total / All Items are subtotals of the categories listed.
    if (r.indicator !== SHARE || !label || /total|all items/i.test(label))
      continue;
    const entry = shares.get(label) ?? { label, rural: 0, urban: 0 };
    entry[r.sector === "Urban" ? "urban" : "rural"] = num(r.value) ?? 0;
    shares.set(label, entry);
  }
  return {
    year,
    mpce: { rural: value(MPCE, "Rural"), urban: value(MPCE, "Urban") },
    gini: { rural: value(GINI, "Rural"), urban: value(GINI, "Urban") },
    shares: [...shares.values()].sort(
      (a, b) => b.rural + b.urban - (a.rural + a.urban),
    ),
  };
}

/** NFHS indicators shown on the page, matched by the start of MoSPI's sub-indicator text. */
const HEALTH_INDICATORS: {
  prefix: string;
  label: string;
  unit: string;
  lowerIsBetter: boolean;
}[] = [
  {
    prefix: "Infant mortality rate",
    label: "Infant deaths per 1,000 births",
    unit: "",
    lowerIsBetter: true,
  },
  {
    prefix: "Under-five mortality rate",
    label: "Under-5 deaths per 1,000 births",
    unit: "",
    lowerIsBetter: true,
  },
  {
    prefix: "Children under 5 years who are stunted",
    label: "Children under 5 who are stunted",
    unit: "%",
    lowerIsBetter: true,
  },
  {
    prefix: "Children under 5 years who are wasted",
    label: "Children under 5 who are wasted",
    unit: "%",
    lowerIsBetter: true,
  },
  {
    prefix: "Children under 5 years who are underweight",
    label: "Children under 5 who are underweight",
    unit: "%",
    lowerIsBetter: true,
  },
  {
    prefix: "Children age 6-59 months who are anaemic",
    label: "Children (6–59 months) with anaemia",
    unit: "%",
    lowerIsBetter: true,
  },
  {
    prefix: "All women age 15-49 years who are anaemic",
    label: "Women (15–49) with anaemia",
    unit: "%",
    lowerIsBetter: true,
  },
  {
    prefix: "Women (age 15-49 years) who are overweight or obese",
    label: "Women (15–49) overweight or obese",
    unit: "%",
    lowerIsBetter: true,
  },
  {
    prefix: "Institutional births (in the 5 years",
    label: "Births in a hospital or clinic",
    unit: "%",
    lowerIsBetter: false,
  },
  {
    prefix: "Households with any usual member covered under a health insurance",
    label: "Households with health insurance",
    unit: "%",
    lowerIsBetter: false,
  },
  {
    prefix: "Population living in households that use an improved sanitation",
    label: "People with improved sanitation",
    unit: "%",
    lowerIsBetter: false,
  },
  {
    prefix: "Households using clean fuel for cooking",
    label: "Households cooking with clean fuel",
    unit: "%",
    lowerIsBetter: false,
  },
  {
    prefix: "Women (age 15-49) who are literate",
    label: "Women (15–49) who can read",
    unit: "%",
    lowerIsBetter: false,
  },
  {
    prefix: "Women (age 15-49 years) having a mobile phone",
    label: "Women (15–49) with their own mobile phone",
    unit: "%",
    lowerIsBetter: false,
  },
];

function summarizeHealth(rows: Row[]): TnStats["health"] {
  const total = rows.filter((r) => r.sector === "Rural + Urban (Combined)");
  const find = (prefix: string, survey: string) =>
    num(
      total.find(
        (r) =>
          r.survey === survey && String(r.sub_indicator).startsWith(prefix),
      )?.value,
    );
  return HEALTH_INDICATORS.map(({ prefix, label, unit, lowerIsBetter }) => ({
    label,
    unit,
    lowerIsBetter,
    nfhs4: round(find(prefix, "nfhs-4"), 1),
    nfhs5: round(find(prefix, "nfhs-5"), 1),
  })).filter((h) => h.nfhs5 !== null);
}

function summarizeEnergy(rows: Row[]): TnStats["energy"] {
  const points = new Map<string, Point>();
  const add = (key: string, series: string, mw: number | null) => {
    const point = points.get(key) ?? {
      x: key,
      values: { solar: null, wind: null, hydro: null, bio: null, total: null },
    };
    // MW -> GW
    point.values[series] = round(
      (point.values[series] ?? 0) + (mw ?? 0) / 1000,
    );
    points.set(key, point);
  };
  for (const r of rows) {
    const key = monthKey(r.year, r.month);
    if (!key) continue;
    const category = String(r.category ?? "");
    const value = num(r.value);
    if (
      r.type_of_renewable_energy === "Solar Power" &&
      category === "Solar Power Total"
    )
      add(key, "solar", value);
    else if (r.type_of_renewable_energy === "Wind Power")
      add(key, "wind", value);
    // Large hydro is reported as 0 before 2024, then about 2.2 GW: a reporting change, not new capacity.
    // Keep small hydro only, so the series and total don't jump (MNRE's usual "excluding large hydro" view).
    else if (
      r.type_of_renewable_energy === "Hydro Power" &&
      category === "Small Hydro Power"
    )
      add(key, "hydro", value);
    else if (
      r.type_of_renewable_energy === "Bio Power" &&
      category === "Bio Power Total"
    )
      add(key, "bio", value);
  }
  for (const point of points.values()) {
    const parts = ["solar", "wind", "hydro", "bio"].map((k) => point.values[k]);
    point.values.total = parts.every((v) => v !== null)
      ? round(parts.reduce((a, b) => a! + b!, 0))
      : null;
  }
  const capacity = [...points.values()].sort(byX);
  const latest = capacity.at(-1);
  return {
    capacity,
    latestMonth: latest?.x ?? "",
    total: latest?.values.total ?? null,
  };
}

type RbiRow = { state: string; column: string[]; value: number };
type RbiStatement = { statement: number; rows: RbiRow[] };
type RbiAppendix = {
  appendix: string;
  years: string[];
  lines: { item: string; values: (number | null)[] }[];
};

/**
 * Bars from one appendix for its last year (the budget estimate), ₹ lakh -> ₹ crore.
 * `parts` map a label to the item texts its lines start with (added up).
 * Whatever `total` has beyond the listed parts becomes `otherLabel`.
 */
function appendixBars(
  appendix: RbiAppendix | undefined,
  total: string,
  parts: [string, string[]][],
  otherLabel: string,
): { year: string; bars: Bar[] } {
  if (!appendix) return { year: "", bars: [] };
  const last = appendix.years.length - 1;
  const value = (prefix: string) =>
    appendix.lines.find((l) => l.item.startsWith(prefix))?.values[last] ?? null;
  const bars = parts
    .map(([label, prefixes]) => ({
      label,
      value: prefixes.reduce((sum, p) => sum + (value(p) ?? 0), 0) / 100,
    }))
    .filter((b) => b.value > 0);
  const all = (value(total) ?? 0) / 100;
  const other = all - bars.reduce((sum, b) => sum + b.value, 0);
  bars.sort((a, b) => b.value - a.value);
  // The remainder goes last, whatever its size.
  if (other >= 1) bars.push({ label: otherLabel, value: other });
  return {
    year: appendix.years[last] ?? "",
    bars: bars.map((b) => ({ ...b, value: Math.round(b.value) })),
  };
}

const TN = "Tamil Nadu";
const ALL_STATES = "All States and UTs";

/** Year-column statements (one header level): Tamil Nadu and all states as two series. */
function rbiSeries(
  statements: RbiStatement[],
  number: number,
  scale = 1,
): Point[] {
  const points = new Map<string, Point>();
  for (const st of statements.filter((s) => s.statement === number)) {
    for (const r of st.rows) {
      if (r.column.length !== 1 || (r.state !== TN && r.state !== ALL_STATES))
        continue;
      const x = r.column[0].replace(/\s*\(/, " (");
      const point = points.get(x) ?? { x, values: { tn: null, all: null } };
      point.values[r.state === TN ? "tn" : "all"] = round(r.value / scale);
      points.set(x, point);
    }
  }
  return [...points.values()].sort(byX);
}

function rbiValue(
  statements: RbiStatement[],
  number: number,
  match: (column: string[]) => boolean,
  state = TN,
): number | null {
  for (const st of statements.filter((s) => s.statement === number)) {
    const hit = st.rows.find((r) => r.state === state && match(r.column));
    if (hit) return hit.value;
  }
  return null;
}

function summarizeFinance(
  statements: RbiStatement[],
  appendices: RbiAppendix[],
  edition: string,
): NonNullable<TnStats["finance"]> {
  const revenue = appendixBars(
    appendices.find((a) => a.appendix === "I"),
    "TOTAL REVENUE",
    [
      ["State GST", ["vii) State Goods and Services Tax"]],
      ["Sales tax / VAT (fuel and liquor)", ["i) Sales Tax"]],
      ["Stamps and registration", ["ii) Stamps and Registration Fees"]],
      ["State excise duty", ["ii) State Excise"]],
      ["Vehicle tax", ["iii) Taxes on Vehicles"]],
      ["Electricity duty", ["v) Taxes and Duties on Electricity"]],
      ["Share of central taxes", ["B. Share in Central Taxes"]],
      ["Grants from the centre", ["D. Grants from the Centre"]],
      ["Own non-tax revenue", ["C. Own Non-Tax Revenue"]],
    ],
    "Other taxes",
  );
  const spendingHeads = appendixBars(
    appendices.find((a) => a.appendix === "II"),
    "TOTAL EXPENDITURE",
    [
      ["Education", ["1. Education, Sports, Art and Culture"]],
      ["Interest on debt", ["2. Interest Payments"]],
      ["Pensions", ["E. Pensions"]],
      ["Social security and welfare", ["9. Social Security and Welfare"]],
      ["Local bodies and panchayats", ["III. Grants-in-Aid and Contributions"]],
      ["Agriculture", ["1. Agriculture and Allied Activities"]],
      [
        "Health and family welfare",
        ["2. Medical and Public Health", "3. Family Welfare"],
      ],
      ["Police", ["iii) Police"]],
      ["Energy", ["5. Energy"]],
      ["Food supplies (civil supplies)", ["iii) Civil Supplies"]],
      ["Rural development", ["2. Rural Development"]],
      ["Nutrition", ["10. Nutrition"]],
      [
        "SC, ST and backward classes welfare",
        ["7. Welfare of Scheduled Castes"],
      ],
    ],
    "Everything else",
  );
  // Statement 2's three year groups: "2023-24 (Accounts)", "2024-25 (Revised Estimates)", "2025-26 (Budget Estimates)".
  const budgetYears = [
    ...new Set(
      statements
        .filter((s) => s.statement === 2)
        .flatMap((s) =>
          s.rows.filter((r) => r.state === TN).map((r) => r.column[0]),
        ),
    ),
  ].sort();
  const at = (year: string, label: string) => (column: string[]) =>
    column[0] === year && column.at(-1)!.startsWith(label);
  const line = (label: string, number: number, column: string) => ({
    label,
    values: budgetYears.map((y) => rbiValue(statements, number, at(y, column))),
  });
  const ratioColumns = statements
    .filter((s) => s.statement === 1)
    .flatMap((s) =>
      s.rows.filter((r) => r.state === TN).map((r) => r.column.at(-1)!),
    );
  const ratiosYear = [...new Set(ratioColumns)].sort().at(-1) ?? "";
  const ratio = (label: string, prefix: string) => {
    const match = (column: string[]) =>
      column[0].startsWith(prefix) && column.at(-1) === ratiosYear;
    return {
      label,
      tn: rbiValue(statements, 1, match),
      all: rbiValue(statements, 1, match, ALL_STATES),
    };
  };
  return {
    edition,
    // ₹ crore -> ₹ lakh crore
    debt: rbiSeries(statements, 19, 100000),
    debtGsdp: rbiSeries(statements, 20),
    budgetYears,
    budget: [
      line("Revenue receipts", 2, "Revenue Receipts"),
      line("Revenue expenditure", 2, "Revenue Expenditure"),
      line("Revenue deficit", 2, "Revenue Surplus"),
      line("Capital outlay", 4, "Capital Outlay"),
      line("Gross fiscal deficit", 4, "GFD"),
      line("Interest payments", 13, "Gross"),
      line("Transfers from the centre", 17, "Gross"),
    ],
    ratiosYear,
    ratios: [
      ratio(
        "Own revenue covers this share of revenue spending",
        "Own Revenue/ Revenue Expenditure",
      ),
      ratio(
        "Interest as a share of revenue receipts",
        "Interest Payment/ Revenue Receipts",
      ),
      ratio(
        "Committed spending (salaries, pensions, interest) as a share of revenue spending",
        "Committed Expenditure",
      ),
      ratio("Pensions as a share of revenue spending", "Pension/"),
      ratio(
        "Development spending as a share of all spending",
        "Development Expenditure/",
      ),
      ratio(
        "Transfers from the centre as a share of all spending",
        "Gross Transfers/",
      ),
    ],
    education: rbiSeries(statements, 26),
    health: rbiSeries(statements, 27),
    breakdownYear: revenue.year || spendingHeads.year,
    revenueSources: revenue.bars,
    spendingHeads: spendingHeads.bars,
  };
}

function readFinance(
  repoRoot: string,
  watch: (file: string) => void,
): TnStats["finance"] {
  const file = path.join(
    repoRoot,
    "TN-RBI-State-Finances",
    "manifests",
    "statements.json",
  );
  if (!existsSync(file)) return null; // the RBI files are added by hand; the page works without them
  watch(file);
  const payload = JSON.parse(readFileSync(file, "utf-8")) as {
    edition?: string;
    statements?: RbiStatement[];
    appendices?: RbiAppendix[];
  };
  return summarizeFinance(
    payload.statements ?? [],
    payload.appendices ?? [],
    payload.edition ?? "",
  );
}

type DistrictManifest = {
  edition?: string;
  years?: string[];
  provisional_years?: string[];
  districts?: string[];
  series?: Record<string, Record<string, (number | null)[]>>;
  per_capita_income?: Record<string, (number | null)[]>;
  sectors?: {
    year: string;
    columns: string[];
    values: Record<string, number[]>;
  };
};

/** Sectors shown for a district, as groups of the DES report's sector columns. */
const DISTRICT_SECTOR_GROUPS: { label: string; columns: string[] }[] = [
  {
    label: "Agriculture, livestock, forestry & fishing",
    columns: ["Agriculture & allied"],
  },
  { label: "Mining & quarrying", columns: ["Mining & quarrying"] },
  { label: "Manufacturing", columns: ["Manufacturing"] },
  {
    label: "Electricity, gas & water",
    columns: ["Electricity, gas, water & utilities"],
  },
  { label: "Construction", columns: ["Construction"] },
  {
    label: "Trade, hotels & restaurants",
    columns: ["Trade, repair, hotels & restaurants"],
  },
  {
    label: "Transport, storage & communication",
    columns: [
      "Railways",
      "Other transport",
      "Storage",
      "Communication & broadcasting",
    ],
  },
  { label: "Financial services", columns: ["Financial services"] },
  { label: "Real estate & housing", columns: ["Real estate & dwellings"] },
  { label: "Public administration", columns: ["Public administration"] },
  { label: "Other services", columns: ["Other services"] },
];

type InflationManifest = {
  months?: string[];
  series?: { combined?: Record<string, (number | null)[]> };
};

export function summarizeDistricts(
  m: DistrictManifest,
  inflation: InflationManifest | null = null,
): DistrictIncome | null {
  const inflationMonths = inflation?.months ?? [];
  const latestInflation = (name: string) =>
    inflation?.series?.combined?.[name]?.[inflationMonths.length - 1] ?? null;
  const years = m.years ?? [];
  const gddp = m.series?.gddp_current;
  const real = m.series?.gddp_constant;
  const sectors = m.sectors;
  if (!years.length || !gddp || !real || !sectors) return null;
  const last = years.length - 1;
  const col = (name: string) => {
    const i = sectors.columns.indexOf(name);
    if (i < 0) throw new Error(`district income: no sector column "${name}"`);
    return i;
  };
  const stateTotal = gddp["Tamil Nadu"]?.[last] ?? 0;
  const row = (name: string): DistrictRow => {
    const values = sectors.values[name] ?? [];
    const gva = values[col("Gross value added")] || 1;
    const now = real[name]?.[last] ?? null;
    const before = last > 0 ? (real[name]?.[last - 1] ?? null) : null;
    const total = gddp[name]?.[last] ?? 0;
    return {
      district: name,
      gddp: Math.round(total / 100), // ₹ lakh -> ₹ crore
      share: round((total / (stateTotal || 1)) * 100, 1)!,
      growth:
        now !== null && before ? round((now / before - 1) * 100, 1) : null,
      perCapita: m.per_capita_income?.[name]?.[last] ?? null,
      primary: round((values[col("Primary")] / gva) * 100, 1)!,
      secondary: round((values[col("Secondary")] / gva) * 100, 1)!,
      tertiary: round((values[col("Tertiary")] / gva) * 100, 1)!,
      sectors: DISTRICT_SECTOR_GROUPS.map((g) => ({
        label: g.label,
        value: Math.round(
          g.columns.reduce((sum, c) => sum + (values[col(c)] ?? 0), 0) / 100,
        ),
      })).sort((a, b) => b.value - a.value),
      inflation: latestInflation(name),
      perCapitaTrend: years.map(
        (_, i) => m.per_capita_income?.[name]?.[i] ?? null,
      ),
      inflationTrend: inflationMonths.map(
        (_, i) => inflation?.series?.combined?.[name]?.[i] ?? null,
      ),
    };
  };
  return {
    edition: m.edition ?? "",
    year: years[last],
    previousYear: years[last - 1] ?? "",
    provisional: (m.provisional_years ?? []).includes(years[last]),
    rows: (m.districts ?? []).map(row).sort((a, b) => b.gddp - a.gddp),
    state: row("Tamil Nadu"),
    inflationMonth: inflationMonths.at(-1) ?? "",
    years,
    inflationMonths,
  };
}

function readDistricts(
  repoRoot: string,
  watch: (file: string) => void,
): DistrictIncome | null {
  const file = path.join(
    repoRoot,
    "TN-District-Income",
    "manifests",
    "district_income.json",
  );
  if (!existsSync(file)) return null; // the DES report is added by hand; the page works without it
  watch(file);
  const inflationFile = path.join(
    repoRoot,
    "TN-District-Income",
    "manifests",
    "district_inflation.json",
  );
  let inflation: InflationManifest | null = null;
  if (existsSync(inflationFile)) {
    watch(inflationFile);
    inflation = JSON.parse(
      readFileSync(inflationFile, "utf-8"),
    ) as InflationManifest;
  }
  return summarizeDistricts(
    JSON.parse(readFileSync(file, "utf-8")) as DistrictManifest,
    inflation,
  );
}

export function buildTnStats(
  repoRoot: string,
  watch: (file: string) => void = () => {},
): TnStats {
  const nas = readRows(repoRoot, "nas", watch);
  const cpi = readRows(repoRoot, "cpi", watch);
  const plfs = readRows(repoRoot, "plfs", watch);
  const asi = readRows(repoRoot, "asi", watch);
  const udise = readRows(repoRoot, "udise", watch);
  const aishe = readRows(repoRoot, "aishe", watch);
  const hces = readRows(repoRoot, "hces", watch);
  const nfhs = readRows(repoRoot, "nfhs", watch);
  const mnre = readRows(repoRoot, "mnre", watch);
  return {
    fetchedAt:
      [nas, cpi, plfs, asi, udise, aishe, hces, nfhs, mnre]
        .map((d) => d.fetchedAt)
        .sort()
        .at(-1) ?? "",
    nas: summarizeNas(nas.rows),
    cpi: summarizeCpi(cpi.rows),
    plfs: summarizePlfs(plfs.rows),
    asi: summarizeAsi(asi.rows),
    schools: summarizeSchools(udise.rows),
    higher: summarizeHigher(aishe.rows),
    spending: summarizeSpending(hces.rows),
    health: summarizeHealth(nfhs.rows),
    energy: summarizeEnergy(mnre.rows),
    finance: readFinance(repoRoot, watch),
    districts: readDistricts(repoRoot, watch),
  };
}

/** A few headline figures for the home page, so it doesn't load the whole stats summary. */
export type TnStatsHeadline = {
  gsdp: { value: number | null; year: string };
  growth: { value: number | null; year: string };
  debt: { value: number | null; year: string } | null;
  inflation: { value: number | null; month: string };
  unemployment: { value: number | null; year: string };
};

export function buildTnStatsHeadline(stats: TnStats): TnStatsHeadline {
  const gsdp = stats.nas.gsdp.at(-1);
  const growth = stats.nas.growth.at(-1);
  const inflation = stats.cpi.inflation.at(-1);
  const debt = stats.finance?.debt.at(-1);
  return {
    gsdp: { value: gsdp?.values.current ?? null, year: gsdp?.x ?? "" },
    growth: { value: growth?.values.constant ?? null, year: growth?.x ?? "" },
    debt: debt ? { value: debt.values.tn ?? null, year: debt.x } : null,
    inflation: {
      value: inflation?.values.base2024 ?? inflation?.values.base2012 ?? null,
      month: inflation?.x ?? "",
    },
    unemployment: {
      value: stats.plfs.latestCalendar.unemployment,
      year: stats.plfs.latestCalendar.year,
    },
  };
}

/** `import stats from "virtual:tn-stats"`: chart-ready Tamil Nadu statistics from TN-MoSPI-Stats. */
export function tnStatsPlugin(): Plugin {
  const repoRoot = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../..",
  );
  return {
    name: "tn-stats",
    resolveId(id) {
      return TN_IDS.includes(id) ? `\0${id}` : null;
    },
    load(id) {
      if (!id.startsWith("\0") || !TN_IDS.includes(id.slice(1))) return null;
      if (id === `\0${TN_DISTRICT_ELECTIONS_ID}`) {
        const elections = readDistrictElections(repoRoot, (file: string) => this.addWatchFile(file));
        return `export default JSON.parse(${JSON.stringify(JSON.stringify(elections))});`;
      }
      const full = buildTnStats(repoRoot, (file) => this.addWatchFile(file));
      const stats =
        id === `\0${TN_STATS_ID}`
          ? full
          : id === `\0${TN_DISTRICT_INCOME_ID}`
            ? full.districts
            : buildTnStatsHeadline(full);
      return `export default JSON.parse(${JSON.stringify(JSON.stringify(stats))});`;
    },
  };
}
