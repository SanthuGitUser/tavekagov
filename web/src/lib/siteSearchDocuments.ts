import { loadSearchDocuments } from "virtual:search-index";

import { tamilNaduAssemblyConstituenciesFeed } from "@/lib/tamilNaduAssemblyConstituenciesFeed";
import { tamilNaduDepartmentsFeed } from "@/lib/tamilNaduDepartmentsFeed";
import { tamilNaduDistrictsFeed } from "@/lib/tamilNaduDistrictsFeed";
import { tamilNaduGovtSchemesFeed } from "@/lib/tamilNaduGovtSchemesFeed";
import { tamilNaduMinistersFeed } from "@/lib/tamilNaduMinistersFeed";
import { districtPath } from "@/lib/districtPages";
import { ministerDisplayName, ministerPath } from "@/lib/ministerPages";
import { seatPath } from "@/lib/seatPages";
import { buildSearchIndex, type SearchDocument } from "@/lib/siteSearchIndex";
import { isPausedPath } from "@/lib/pausedSections";

/** Topics of the "TN in Numbers" page; the subtitles carry the words people search for. */
const STATS_TOPICS: [tab: string, title: string, subtitle: string][] = [
  ["", "Tamil Nadu in numbers", "Statistics overview: GSDP, debt, inflation, unemployment"],
  ["economy", "Economy: GSDP and growth", "State GDP, GSDP growth rate, per capita income, NSDP, output by sector"],
  ["districts", "Districts: income and output", "District GDP, GDDP, district domestic product, per capita income by district, richest districts, district economy, Chennai, Coimbatore, Chengalpattu"],
  ["finance", "State finances: budget and debt", "Debt, outstanding liabilities, deficit, fiscal deficit, revenue, GST, tax, spending, interest, pensions, RBI budget"],
  ["budget", "State budget: departments and schemes", "Budget 2026-27, department allocation, scheme spending, Magalir Urimai Thittam, police, education, health, highways, crop loan waiver"],
  ["prices", "Prices: inflation", "Inflation, consumer price index, CPI, food prices"],
  ["jobs", "Jobs: unemployment", "Unemployment rate, labour force participation, PLFS, employment"],
  ["industries", "Industries: factories", "Factories, industrial workers, manufacturing, value added, ASI"],
  ["education", "Education: schools and colleges", "Schools, students, teachers, dropout rate, enrolment ratio, colleges, universities, UDISE, AISHE"],
  ["spending", "Household spending", "Monthly per capita consumption expenditure, MPCE, household spending, inequality, Gini, HCES"],
  ["health", "Health and nutrition", "Infant mortality, stunting, anaemia, obesity, sanitation, health insurance, NFHS"],
  ["energy", "Clean energy: renewable power", "Solar, wind, renewable energy capacity, MNRE"],
];

/**
 * The pages people look for by name: ministers, districts, seats, topics. Press
 * releases come from the index made at build time (build/searchIndexPlugin.ts).
 */
export function staticSearchDocuments(): SearchDocument[] {
  const docs: SearchDocument[] = [];

  for (const minister of tamilNaduMinistersFeed.ministers) {
    docs.push({
      id: `minister-${minister.id}`,
      title: ministerDisplayName(minister),
      subtitle: [minister.designation, ...minister.portfolios].join(" · "),
      href: ministerPath(minister),
      dataset: "Ministers",
    });
  }

  for (const district of tamilNaduDistrictsFeed.districts) {
    docs.push({
      id: `district-${district.id}`,
      title: district.name,
      subtitle: district.population ?? "",
      href: districtPath(district.name),
      dataset: "Districts",
    });
  }

  for (const constituency of tamilNaduAssemblyConstituenciesFeed.constituencies) {
    docs.push({
      id: `ac-${constituency.ac_number}`,
      title: constituency.name,
      subtitle: [`Seat ${constituency.ac_number}`, constituency.party].filter(Boolean).join(" · "),
      href: seatPath(constituency),
      dataset: "Constituencies",
    });
  }

  for (const dept of tamilNaduDepartmentsFeed.departments) {
    docs.push({ id: `dept-${dept.id}`, title: dept.name, subtitle: dept.minister_name ?? "", href: "/departments", dataset: "Departments" });
  }

  for (const scheme of tamilNaduGovtSchemesFeed.schemes.slice(0, 400)) {
    docs.push({ id: `scheme-${scheme.id}`, title: scheme.title, subtitle: scheme.category ?? "", href: "/govt-schemes", dataset: "Government Schemes" });
  }

  for (const [tab, title, subtitle] of STATS_TOPICS) {
    docs.push({ id: `stats-${tab || "overview"}`, title, subtitle, href: tab ? `/stats?tab=${tab}` : "/stats", dataset: "TN in Numbers" });
  }

  // Paused sections stay out of search (see pausedSections.ts).
  return docs.filter((doc) => !isPausedPath(doc.href));
}

let loadPromise: Promise<void> | null = null;

/** Indexes the press releases made at build time together with the static pages. */
export function loadSiteSearchDocuments(): Promise<void> {
  loadPromise ??= loadSearchDocuments()
    .then((releases) => buildSearchIndex([...staticSearchDocuments(), ...releases]))
    .catch((error: unknown) => {
      // Still search the pages if the index can't be fetched (offline, say).
      buildSearchIndex(staticSearchDocuments());
      loadPromise = null;
      throw error;
    });
  return loadPromise;
}
