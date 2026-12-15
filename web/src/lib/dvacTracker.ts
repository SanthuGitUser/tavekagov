/**
 * The DVAC tracker: what each vigilance press release says, read from its title
 * (bribe amount, district, department, sentence), and totals over them.
 * Trap cases are not linked to later judgements: judgements this year are for
 * traps from years before the data starts, and often don't name the official.
 */
import { districtMatcher } from "@/lib/districtMatcher";
import { dvacPortfolioWords } from "@/lib/ministerPages";
import { tamilNaduDistrictsFeed } from "@/lib/tamilNaduDistrictsFeed";

export type DvacKind = "trap" | "judgement" | "search" | "report" | "other";

export type DvacCase = {
  title: string;
  /** The title without the "V&AC - Press Release-12 -" prefix. */
  summary: string;
  date: string;
  href: string;
  kind: DvacKind;
  district: string | null;
  department: string | null;
  /** Trap: the bribe demanded or accepted, in rupees. */
  bribe: number | null;
  /** Judgement: the longest prison term in years, and the fine in rupees. */
  sentenceYears: number | null;
  fine: number | null;
};

export const KIND_LABELS: Record<DvacKind, string> = {
  trap: "Trap cases",
  judgement: "Judgements",
  search: "Searches and surprise checks",
  report: "Performance reports",
  other: "Other",
};

/** "Rs.1,00,000/-" -> 100000 */
export function rupees(text: string): number | null {
  const m = /Rs\.?\s*([\d,]+)/i.exec(text);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function dvacKind(title: string): DvacKind {
  if (/judgement|sentence[sd]?\b|convict/i.test(title)) return "judgement";
  if (/trapped|\btrap\b/i.test(title)) return "trap";
  if (/performance|report of dvac/i.test(title)) return "report";
  if (/surprise check|search(es)? (were )?conducted|disproportionate|raid/i.test(title)) return "search";
  return "other";
}

const districtMatchers = () =>
  tamilNaduDistrictsFeed.districts.map((d) => ({ name: d.name, re: districtMatcher(d.name) }));
let matchers: ReturnType<typeof districtMatchers> | null = null;

/** The district a case is in: the one named before "District", else the only one named. */
export function dvacDistrict(title: string): string | null {
  matchers ??= districtMatchers();
  const named = /([A-Z][A-Za-z.]+(?:\s[A-Z][a-z]+)?)\s+District/.exec(title)?.[1];
  if (named) {
    const hit = matchers.find((m) => m.re.test(named));
    if (hit) return hit.name;
  }
  let hits = matchers.filter((m) => m.re.test(title));
  // "Special Court, Chennai sentences ... Salem City": Chennai is the court, not the case.
  if (hits.length > 1) hits = hits.filter((m) => m.name !== "Chennai");
  return hits.length === 1 ? hits[0].name : null;
}

export function parseDvacRelease(release: { title: string; release_date: string; pdf_url: string }): DvacCase {
  const title = release.title.replace(/\s+/g, " ").trim();
  const kind = dvacKind(title);
  const bribeText = /bribe[^R]{0,40}(Rs\.?\s*[\d,]+)/i.exec(title)?.[1] ?? "";
  const years = [...title.matchAll(/(\d+)\s*years?/gi)].map((m) => Number(m[1]));
  const fineText = /fine[^R]{0,20}(Rs\.?\s*[\d,]+)/i.exec(title)?.[1] ?? "";
  return {
    title,
    summary: title.replace(/^V&AC\s*-\s*(Press Release-\d+\s*-\s*)?/i, ""),
    date: release.release_date.slice(0, 10),
    href: release.pdf_url,
    kind,
    district: kind === "trap" || kind === "judgement" ? dvacDistrict(title) : null,
    department: kind === "trap" || kind === "judgement" ? (dvacPortfolioWords(title)[0] ?? null) : null,
    bribe: kind === "trap" ? rupees(bribeText) : null,
    sentenceYears: kind === "judgement" && years.length ? Math.max(...years) : null,
    fine: kind === "judgement" ? rupees(fineText) : null,
  };
}

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export type Count = { name: string; cases: number; bribes: number };

function countBy(cases: DvacCase[], key: (c: DvacCase) => string | null): Count[] {
  const map = new Map<string, Count>();
  for (const c of cases) {
    const name = key(c) ?? "Not stated";
    const row = map.get(name) ?? { name, cases: 0, bribes: 0 };
    row.cases++;
    row.bribes += c.bribe ?? 0;
    map.set(name, row);
  }
  return [...map.values()].sort((a, b) => b.cases - a.cases || b.bribes - a.bribes || a.name.localeCompare(b.name));
}

export type DvacTracker = {
  cases: DvacCase[];
  kinds: Record<DvacKind, number>;
  firstDate: string;
  lastDate: string;
  traps: {
    count: number;
    withAmount: number;
    total: number;
    median: number | null;
    largest: DvacCase[];
    byMonth: { month: string; cases: number; bribes: number }[];
    byDistrict: Count[];
    byDepartment: Count[];
  };
  judgements: { count: number; medianYears: number | null; medianFine: number | null; list: DvacCase[] };
};

export function buildDvacTracker(releases: { title: string; release_date: string; pdf_url: string }[]): DvacTracker {
  const cases = releases.map(parseDvacRelease).sort((a, b) => b.date.localeCompare(a.date));
  const kinds = { trap: 0, judgement: 0, search: 0, report: 0, other: 0 } as Record<DvacKind, number>;
  for (const c of cases) kinds[c.kind]++;
  const traps = cases.filter((c) => c.kind === "trap");
  const amounts = traps.flatMap((c) => (c.bribe ? [c.bribe] : []));
  const judgements = cases.filter((c) => c.kind === "judgement");
  const dates = cases.map((c) => c.date).filter(Boolean).sort();

  // Every month from the first release to the last, so empty months show.
  const byMonth: DvacTracker["traps"]["byMonth"] = [];
  if (dates.length) {
    const [y0, m0] = dates[0].split("-").map(Number);
    const [y1, m1] = dates.at(-1)!.split("-").map(Number);
    for (let y = y0, m = m0; y < y1 || (y === y1 && m <= m1); m === 12 ? (y++, (m = 1)) : m++) {
      const month = `${y}-${String(m).padStart(2, "0")}`;
      const inMonth = traps.filter((c) => c.date.startsWith(month));
      byMonth.push({ month, cases: inMonth.length, bribes: inMonth.reduce((s, c) => s + (c.bribe ?? 0), 0) });
    }
  }

  return {
    cases,
    kinds,
    firstDate: dates[0] ?? "",
    lastDate: dates.at(-1) ?? "",
    traps: {
      count: traps.length,
      withAmount: amounts.length,
      total: amounts.reduce((s, n) => s + n, 0),
      median: median(amounts),
      largest: [...traps].filter((c) => c.bribe).sort((a, b) => b.bribe! - a.bribe!).slice(0, 8),
      byMonth,
      byDistrict: countBy(traps, (c) => c.district),
      byDepartment: countBy(traps, (c) => c.department),
    },
    judgements: {
      count: judgements.length,
      medianYears: median(judgements.flatMap((c) => (c.sentenceYears ? [c.sentenceYears] : []))),
      medianFine: median(judgements.flatMap((c) => (c.fine ? [c.fine] : []))),
      list: judgements,
    },
  };
}
