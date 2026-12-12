import { tamilNaduAssemblyConstituenciesFeed } from "@/lib/tamilNaduAssemblyConstituenciesFeed";
import { tamilNaduDepartmentsFeed } from "@/lib/tamilNaduDepartmentsFeed";
import { tamilNaduDistrictsFeed } from "@/lib/tamilNaduDistrictsFeed";
import { tamilNaduGovtSchemesFeed } from "@/lib/tamilNaduGovtSchemesFeed";
import { tamilNaduMinistersFeed } from "@/lib/tamilNaduMinistersFeed";
import { ensureDashboardPublicationFeedsLoaded } from "@/lib/publicationFeedsLoader";
import {
  tamilNaduGovPressReleaseFeed,
  tamilNaduGovernmentOrdersFeed,
  tamilNaduPressReleaseFeed,
} from "@/lib/dashboardWidgetData";
import { buildSearchIndex, type SearchDocument } from "@/lib/siteSearchIndex";
import { isPausedPath } from "@/lib/pausedSections";

/** Topics of the "TN in Numbers" page; the subtitles carry the words people search for. */
const STATS_TOPICS: [tab: string, title: string, subtitle: string][] = [
  ["", "Tamil Nadu in numbers", "Statistics overview: GSDP, debt, inflation, unemployment"],
  ["economy", "Economy: GSDP and growth", "State GDP, GSDP growth rate, per capita income, NSDP, output by sector"],
  ["districts", "Districts: income and output", "District GDP, GDDP, district domestic product, per capita income by district, richest districts, district economy, Chennai, Coimbatore, Chengalpattu"],
  ["finance", "State finances: budget and debt", "Debt, outstanding liabilities, deficit, fiscal deficit, revenue, GST, tax, spending, interest, pensions, RBI budget"],
  ["prices", "Prices: inflation", "Inflation, consumer price index, CPI, food prices"],
  ["jobs", "Jobs: unemployment", "Unemployment rate, labour force participation, PLFS, employment"],
  ["industries", "Industries: factories", "Factories, industrial workers, manufacturing, value added, ASI"],
  ["education", "Education: schools and colleges", "Schools, students, teachers, dropout rate, enrolment ratio, colleges, universities, UDISE, AISHE"],
  ["spending", "Household spending", "Monthly per capita consumption expenditure, MPCE, household spending, inequality, Gini, HCES"],
  ["health", "Health and nutrition", "Infant mortality, stunting, anaemia, obesity, sanitation, health insurance, NFHS"],
  ["energy", "Clean energy: renewable power", "Solar, wind, renewable energy capacity, MNRE"],
];

let loadPromise: Promise<SearchDocument[]> | null = null;

export async function loadSiteSearchDocuments(): Promise<SearchDocument[]> {
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    await ensureDashboardPublicationFeedsLoaded();

    const docs: SearchDocument[] = [];

    for (const release of tamilNaduPressReleaseFeed.results.slice(0, 500)) {
      docs.push({
        id: `dipr-${release.id}`,
        title: release.name,
        subtitle: release.department_name ?? release.pr_date,
        href: "/press-releases",
        dataset: "DIPR Press Releases",
      });
    }

    for (const release of tamilNaduGovPressReleaseFeed.releases.slice(0, 300)) {
      docs.push({
        id: `govpr-${release.id}`,
        title: release.title ?? "Press release image",
        subtitle: release.release_date,
        href: "/gov-press-releases",
        dataset: "Press Release Images",
      });
    }

    // G.O. results link to PDFs, so the href filter below can't catch them.
    const orders = isPausedPath("/government-orders") ? [] : tamilNaduGovernmentOrdersFeed.orders;
    for (const order of orders.slice(0, 500)) {
      docs.push({
        id: `go-${order.id}`,
        title: order.go_name || order.go_number,
        subtitle: order.department_name,
        href: order.pdf_url,
        dataset: "Government Orders",
      });
    }

    for (const dept of tamilNaduDepartmentsFeed.departments) {
      docs.push({
        id: `dept-${dept.id}`,
        title: dept.name,
        subtitle: dept.minister_name ?? "",
        href: "/departments",
        dataset: "Departments",
      });
    }

    for (const minister of tamilNaduMinistersFeed.ministers) {
      docs.push({
        id: `minister-${minister.id}`,
        title: minister.name,
        subtitle: minister.designation,
        href: "/ministers",
        dataset: "Ministers",
      });
    }

    for (const district of tamilNaduDistrictsFeed.districts) {
      docs.push({
        id: `district-${district.id}`,
        title: district.name,
        subtitle: district.population ?? "",
        href: "/districts",
        dataset: "Districts",
      });
    }

    for (const constituency of tamilNaduAssemblyConstituenciesFeed.constituencies) {
      docs.push({
        id: `ac-${constituency.ac_number}`,
        title: constituency.name,
        subtitle: constituency.party ?? "",
        href: "/constituencies",
        dataset: "Constituencies",
      });
    }

    for (const scheme of tamilNaduGovtSchemesFeed.schemes.slice(0, 400)) {
      docs.push({
        id: `scheme-${scheme.id}`,
        title: scheme.title,
        subtitle: scheme.category ?? "",
        href: "/govt-schemes",
        dataset: "Government Schemes",
      });
    }

    for (const [tab, title, subtitle] of STATS_TOPICS) {
      docs.push({ id: `stats-${tab || "overview"}`, title, subtitle, href: tab ? `/stats?tab=${tab}` : "/stats", dataset: "TN in Numbers" });
    }

    // Paused sections stay out of search (see pausedSections.ts). Filter before
    // indexing, since results come from the index, not from this list.
    const visible = docs.filter((doc) => !isPausedPath(doc.href));
    buildSearchIndex(visible);
    return visible;
  })();

  return loadPromise;
}
