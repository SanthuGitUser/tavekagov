/**
 * Page headers for the directory pages (Constituencies, MLAs, Schemes). Kept out of
 * Header.tsx and loaded on demand, because their filters need the constituency, MLA
 * and scheme datasets (~300 KB) that no other page uses.
 */
import type { ReactNode } from "react";
import { FilterX, Search } from "lucide-react";
import { PartyFilterSelect } from "@/components/constituencies/PartyFilterSelect";
import { useConstituencySearch } from "@/context/ConstituencySearchContext";
import { useGovtSchemesSearch } from "@/context/GovtSchemesSearchContext";
import { filterGovtSchemes, getGovtSchemesForSection } from "@/lib/govtSchemeFilterUtils";
import { getGovtSchemeCategories, getGovtSchemes, tamilNaduGovtSchemesFeed } from "@/lib/tamilNaduGovtSchemesFeed";
import { getConstituencyCategories, getConstituencyDistricts, getConstituencyParties, tamilNaduAssemblyConstituenciesFeed } from "@/lib/tamilNaduAssemblyConstituenciesFeed";
import { filterConstituencies } from "@/lib/constituencyFilterUtils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useMlaSearch } from "@/context/MlaSearchContext";
import { tamilNaduMlaFeed } from "@/lib/tamilNaduMlaFeed";
import { headerInnerClassName, HeaderShell, HeaderTitleBlock } from "@/components/layout/headerParts";

type HeaderProps = {
  title: string;
  description?: ReactNode;
};

export function ConstituencyHeader({ title, description }: HeaderProps) {
  const constituencySearch = useConstituencySearch();
  if (!constituencySearch) return null;

    const constituencies = tamilNaduAssemblyConstituenciesFeed.constituencies;
    const districts = getConstituencyDistricts();
    const parties = getConstituencyParties();
    const categories = getConstituencyCategories();
    const filteredCount = filterConstituencies(constituencies, {
      search: constituencySearch.search,
      districtFilter: constituencySearch.districtFilter,
      partyFilter: constituencySearch.partyFilter,
      categoryFilter: constituencySearch.categoryFilter,
      memberFilter: constituencySearch.memberFilter,
    }).length;
    const filterSelectClassName =
      "h-9 max-w-[9.5rem] shrink-0 rounded-md border border-input bg-background px-2.5 text-sm text-foreground shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50";
    const hasActiveFilters =
      constituencySearch.search.trim() !== "" ||
      constituencySearch.districtFilter !== "all" ||
      constituencySearch.partyFilter !== "all" ||
      constituencySearch.categoryFilter !== "all" ||
      constituencySearch.memberFilter !== "all" ||
      constituencySearch.selectedAcNumber !== null;

    return (
      <HeaderShell>
        <div className={headerInnerClassName}>
          <HeaderTitleBlock title={title} description={description} />
          <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:flex-1 sm:justify-end">
            <div className="relative z-20 flex flex-wrap items-center gap-2">
              <PartyFilterSelect
                value={constituencySearch.partyFilter}
                parties={parties}
                onChange={constituencySearch.setPartyFilter}
                className={filterSelectClassName}
              />
              <label className="sr-only" htmlFor="constituency-member-filter">
                Filter by member type
              </label>
              <select
                id="constituency-member-filter"
                value={constituencySearch.memberFilter}
                onChange={(event) => constituencySearch.setMemberFilter(event.target.value)}
                className={filterSelectClassName}
              >
                <option value="all">All members</option>
                <option value="minister">Minister</option>
                <option value="mla">MLA</option>
              </select>
              <label className="sr-only" htmlFor="constituency-category-filter">
                Filter by category
              </label>
              <select
                id="constituency-category-filter"
                value={constituencySearch.categoryFilter}
                onChange={(event) => constituencySearch.setCategoryFilter(event.target.value)}
                className={filterSelectClassName}
              >
                <option value="all">All category</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              <label className="sr-only" htmlFor="constituency-district-filter">
                Filter by district
              </label>
              <select
                id="constituency-district-filter"
                value={constituencySearch.districtFilter}
                onChange={(event) => constituencySearch.setDistrictFilter(event.target.value)}
                className={filterSelectClassName}
              >
                <option value="all">All districts ({constituencies.length})</option>
                {districts.map((district) => (
                  <option key={district} value={district}>
                    {district}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-9 w-9 shrink-0"
                onClick={constituencySearch.resetFilters}
                disabled={!hasActiveFilters}
                aria-label="Reset all filters"
                title="Reset all filters"
              >
                <FilterX className="h-4 w-4" />
              </Button>
            </div>
            <div className="relative w-full min-w-0 sm:w-48 md:w-56">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search constituencies…"
                value={constituencySearch.search}
                onChange={(event) => constituencySearch.setSearch(event.target.value)}
                className="h-9 w-full pl-8"
                aria-label="Search constituencies"
              />
            </div>
            <p className="shrink-0 whitespace-nowrap text-sm tabular-nums text-muted-foreground">
              {filteredCount} of {constituencies.length} constituencies
            </p>
          </div>
        </div>
      </HeaderShell>
    );
  }

export function MlaHeader({ title, description }: HeaderProps) {
  const mlaSearch = useMlaSearch();
  if (!mlaSearch) return null;

    function normalizeMlaPartyName(value: string): string {
      const trimmed = value.trim();
      const withoutSuffix = trimmed.replace(/\s+S$/i, "").trim();
      const PARTY_CODE_BY_NAME: Record<string, string> = {
        "Amma Makkal Munnettra Kazagam": "AMMK",
        "Desiya Murpokku Dravida Kazhagam": "DMDK",
        "Indian Union Muslim League": "IUML",
        "Pattali Makkal Katchi": "PMK",
        "Tamilaga Vettri Kazhagam": "TVK",
        "Viduthalai Chiruthaigal Katchi": "VCK",
      };
      return PARTY_CODE_BY_NAME[withoutSuffix] ?? withoutSuffix;
    }

    const parties = [...new Set(tamilNaduMlaFeed.mlas.map((m) => m.party).filter(Boolean))].sort(
      (a, b) => a.localeCompare(b),
    );
    const normalizedParties = [
      ...new Set(parties.map((party) => normalizeMlaPartyName(party)).filter(Boolean)),
    ].sort((a, b) => a.localeCompare(b));
    const educations = [
      ...new Set(
        tamilNaduMlaFeed.mlas
          .map((m) => m.education_category || m.education)
          .map((v) => v?.trim())
          .filter(Boolean),
      ),
    ].sort((a, b) => String(a).localeCompare(String(b)));
    const districts = [...new Set(tamilNaduMlaFeed.mlas.map((m) => m.district).filter(Boolean))].sort(
      (a, b) => a.localeCompare(b),
    );
    const criminalCaseBuckets: Array<{ value: string; label: string }> = [
      { value: "all", label: "All Criminal Cases" },
      { value: "eq:0", label: "0" },
      { value: "lt:10", label: "< 10" },
      { value: "btw:10:19", label: "10 - 19" },
      { value: "btw:20:49", label: "20 - 49" },
      { value: "gte:50", label: "50+" },
      { value: "unknown", label: "Unknown" },
    ];

    function parseRupees(value: string): number | null {
      const text = String(value ?? "").trim();
      if (!text) return null;

      // Common MyNeta formats: "Rs. 1,23,456", "Rs 1,23,456", sometimes just "1,23,456".
      const rsMatch = text.match(/Rs\.?\s*([\d,]+)/i);
      const numberMatch = rsMatch?.[1] ?? text.match(/([\d,]{2,})/)?.[1] ?? null;
      if (!numberMatch) return null;

      const n = Number(numberMatch.replace(/,/g, ""));
      return Number.isFinite(n) ? n : null;
    }

    function bucketCrores(value: string): string {
      const rupees = parseRupees(value);
      if (rupees === null) return "Unknown";
      const crores = rupees / 10_000_000;
      if (crores < 1) return "< 1 Cr";
      if (crores < 10) return "1 - 10 Cr";
      if (crores < 100) return "10 - 100 Cr";
      return "100+ Cr";
    }

    const assetBuckets = [
      ...new Set(tamilNaduMlaFeed.mlas.map((m) => bucketCrores(m.total_assets))),
    ].sort((a, b) => a.localeCompare(b));
    const liabilityBuckets = [
      ...new Set(tamilNaduMlaFeed.mlas.map((m) => bucketCrores(m.liabilities))),
    ].sort((a, b) => a.localeCompare(b));

    const filterSelectClassName =
      "h-9 max-w-[11rem] shrink-0 rounded-md border border-input bg-background px-2.5 text-sm text-foreground shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50";

    const hasActiveFilters =
      mlaSearch.search.trim() !== "" ||
      mlaSearch.partyFilter !== "all" ||
      mlaSearch.criminalCasesFilter !== "all" ||
      mlaSearch.educationFilter !== "all" ||
      mlaSearch.assetsFilter !== "all" ||
      mlaSearch.liabilitiesFilter !== "all" ||
      mlaSearch.districtFilter !== "all";

    return (
      <HeaderShell>
        <div className={headerInnerClassName}>
          <HeaderTitleBlock title={title} description={description} />
          <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:flex-1 sm:justify-end">
            <div className="relative z-20 flex flex-wrap items-center gap-2">
              <PartyFilterSelect
                value={mlaSearch.partyFilter}
                parties={normalizedParties}
                onChange={mlaSearch.setPartyFilter}
                className={filterSelectClassName}
                rootClassName="min-w-[9.5rem]"
              />

              <label className="sr-only" htmlFor="mla-criminal-filter">
                Filter by criminal cases
              </label>
              <select
                id="mla-criminal-filter"
                value={mlaSearch.criminalCasesFilter}
                onChange={(event) => mlaSearch.setCriminalCasesFilter(event.target.value)}
                className={filterSelectClassName}
              >
                {criminalCaseBuckets.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>

              <label className="sr-only" htmlFor="mla-education-filter">
                Filter by education
              </label>
              <select
                id="mla-education-filter"
                value={mlaSearch.educationFilter}
                onChange={(event) => mlaSearch.setEducationFilter(event.target.value)}
                className={filterSelectClassName}
              >
                <option value="all">All Education</option>
                {educations.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>

              <label className="sr-only" htmlFor="mla-assets-filter">
                Filter by total assets
              </label>
              <select
                id="mla-assets-filter"
                value={mlaSearch.assetsFilter}
                onChange={(event) => mlaSearch.setAssetsFilter(event.target.value)}
                className={filterSelectClassName}
              >
                <option value="all">All Assets</option>
                {assetBuckets.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>

              <label className="sr-only" htmlFor="mla-liabilities-filter">
                Filter by liabilities
              </label>
              <select
                id="mla-liabilities-filter"
                value={mlaSearch.liabilitiesFilter}
                onChange={(event) => mlaSearch.setLiabilitiesFilter(event.target.value)}
                className={filterSelectClassName}
              >
                <option value="all">All Liabilities</option>
                {liabilityBuckets.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>

              <label className="sr-only" htmlFor="mla-district-filter">
                Filter by district
              </label>
              <select
                id="mla-district-filter"
                value={mlaSearch.districtFilter}
                onChange={(event) => mlaSearch.setDistrictFilter(event.target.value)}
                className={filterSelectClassName}
              >
                <option value="all">All Districts ({tamilNaduMlaFeed.mlas.length})</option>
                {districts.map((district) => (
                  <option key={district} value={district}>
                    {district}
                  </option>
                ))}
              </select>

              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-9 w-9 shrink-0"
                onClick={mlaSearch.resetFilters}
                disabled={!hasActiveFilters}
                aria-label="Reset all filters"
                title="Reset all filters"
              >
                <FilterX className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex w-full min-w-0 items-center gap-2 sm:w-48 sm:gap-2 md:w-56">
              <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search constituency, member, party, district…"
                value={mlaSearch.search}
                onChange={(event) => mlaSearch.setSearch(event.target.value)}
                className="h-9 w-full pl-8"
                aria-label="Search MLAs"
              />
              </div>
              <p className="shrink-0 whitespace-nowrap text-sm tabular-nums text-muted-foreground">
                {tamilNaduMlaFeed.mlas.length} total
              </p>
            </div>
          </div>
        </div>
      </HeaderShell>
    );
  }

export function GovtSchemesHeader({ title, description }: HeaderProps) {
  const govtSchemesSearch = useGovtSchemesSearch();
  if (!govtSchemesSearch) return null;
  const searchField = (
    <div className="relative w-full max-w-sm">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        placeholder="Search schemes…"
        value={govtSchemesSearch.search}
        onChange={(event) => govtSchemesSearch.setSearch(event.target.value)}
        className="h-9 pl-8"
        aria-label="Search schemes"
      />
    </div>
  );

    const schemes = getGovtSchemes();
    const sectionSchemes = getGovtSchemesForSection(schemes, govtSchemesSearch.sectionFilter);
    const categories = getGovtSchemeCategories(sectionSchemes);
    const filteredCount = filterGovtSchemes(schemes, {
      search: govtSchemesSearch.search,
      sectionFilter: govtSchemesSearch.sectionFilter,
      categoryFilter: govtSchemesSearch.categoryFilter,
    }).length;
    const filterSelectClassName =
      "h-9 max-w-[11rem] shrink-0 rounded-md border border-input bg-background px-2.5 text-sm text-foreground shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50";

    return (
      <HeaderShell>
        <div className={headerInnerClassName}>
          <HeaderTitleBlock title={title} description={description} />
          <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:flex-1 sm:justify-end">
            <div className="inline-flex shrink-0 rounded-full bg-muted/80 p-1 shadow-inner">
              {(
                [
                  { value: "state", label: `Schemes (${tamilNaduGovtSchemesFeed.stateCount})` },
                  { value: "housing", label: `Housing (${tamilNaduGovtSchemesFeed.housingCount})` },
                  {
                    value: "scholarships",
                    label: `Scholarships (${tamilNaduGovtSchemesFeed.scholarshipsCount})`,
                  },
                ] as const
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => govtSchemesSearch.setSectionFilter(option.value)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-medium transition-all",
                    govtSchemesSearch.sectionFilter === option.value
                      ? "bg-card text-foreground shadow-sm ring-1 ring-border/60"
                      : "text-muted-foreground hover:bg-card/50 hover:text-foreground",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <label className="sr-only" htmlFor="govt-scheme-category-filter">
              Filter by category
            </label>
            <select
              id="govt-scheme-category-filter"
              value={govtSchemesSearch.categoryFilter}
              onChange={(event) => govtSchemesSearch.setCategoryFilter(event.target.value)}
              className={filterSelectClassName}
            >
              <option value="all">All categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
            <p className="shrink-0 whitespace-nowrap text-sm tabular-nums text-muted-foreground">
              {filteredCount} of {sectionSchemes.length} schemes
            </p>
            <div className="relative min-w-0 flex-1 sm:max-w-sm">{searchField}</div>
          </div>
        </div>
      </HeaderShell>
    );
  }
