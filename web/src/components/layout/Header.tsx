import { lazy, Suspense, type ReactNode } from "react";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { cn } from "@/lib/utils";
import { NewsDatePicker } from "@/components/news/NewsDatePicker";
import { GovernmentOrdersViewTabs } from "@/components/government-orders/GovernmentOrdersViewTabs";
import { formatReleaseCount } from "@/components/press-releases/pressReleaseUtils";
import { useGovernmentSearch } from "@/context/GovernmentSearchContext";
import { useConstituencySearch } from "@/context/ConstituencySearchContext";
import { useDistrictSearch } from "@/context/DistrictSearchContext";
import { useGovPressReleaseSearch } from "@/context/GovPressReleaseSearchContext";
import { useGovPressReleaseView } from "@/context/GovPressReleaseViewContext";
import { useGovtSchemesSearch } from "@/context/GovtSchemesSearchContext";
import { useGovernmentOrdersSearch } from "@/context/GovernmentOrdersSearchContext";
import { useGovernmentOrdersView } from "@/context/GovernmentOrdersViewContext";
import { useMagazineSearch } from "@/context/MagazineSearchContext";
import { useNewsSearch } from "@/context/NewsSearchContext";
import { MonthPicker } from "@/components/shared/MonthPicker";
import { getAvailableNewsDates } from "@/lib/tamilNaduNewsFeed";
import { useDvacPressReleaseSearch } from "@/context/DvacPressReleaseSearchContext";
import { usePressReleaseSearch } from "@/context/PressReleaseSearchContext";
import { usePressReleaseView } from "@/context/PressReleaseViewContext";
import { useTransfersPostingsSearch } from "@/context/TransfersPostingsSearchContext";
import { Input } from "@/components/ui/input";
import { useDashboardDateRange, type DashboardDateRangePreset } from "@/context/DashboardDateRangeContext";
import { useTVKManifestoSearch } from "@/context/TVKManifestoSearchContext";
import { useMlaSearch } from "@/context/MlaSearchContext";
import { countTVKManifestoChildSections, filterTVKManifestoGroups } from "@/lib/tvkManifestoFilterUtils";
import { getTVKManifestoCategoriesFrom, getTVKManifestoGroupsFrom, loadTVKManifestoFeed, type TVKManifestoFeedData } from "@/lib/tvkManifestoFeed";
import { headerInnerClassName, HeaderShell, HeaderTitleBlock, HeaderTitleWithTabs } from "@/components/layout/headerParts";

const LazyConstituencyHeader = lazy(() =>
  import("@/components/layout/DirectoryHeaders").then((m) => ({ default: m.ConstituencyHeader })),
);
const LazyMlaHeader = lazy(() =>
  import("@/components/layout/DirectoryHeaders").then((m) => ({ default: m.MlaHeader })),
);
const LazyGovtSchemesHeader = lazy(() =>
  import("@/components/layout/DirectoryHeaders").then((m) => ({ default: m.GovtSchemesHeader })),
);

type HeaderProps = {
  title: string;
  description?: ReactNode;
};

// Minimum height keeps the content from jumping between pages with and without filters.
function TVKManifestoHeader({
  title,
  description,
  search,
  onSearchChange,
}: {
  title: string;
  description?: ReactNode;
  search: string;
  onSearchChange: (value: string) => void;
}) {
  const [searchParams] = useSearchParams();
  const [feedData, setFeedData] = useState<TVKManifestoFeedData | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadTVKManifestoFeed()
      .then((data) => {
        if (!cancelled) setFeedData(data);
      })
      .catch(() => {
        if (!cancelled) setFeedData(null);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const rawSelectedCategory = searchParams.get("category") ?? "all";
  const categories = feedData ? getTVKManifestoCategoriesFrom(feedData) : [];
  const selectedCategory =
    rawSelectedCategory === "all" || categories.includes(rawSelectedCategory)
      ? rawSelectedCategory
      : "all";
  const categoryGroups = feedData
    ? getTVKManifestoGroupsFrom(feedData, selectedCategory === "all" ? null : selectedCategory)
    : [];
  const filteredGroups = filterTVKManifestoGroups(categoryGroups, search);
  const filteredSectionCount = countTVKManifestoChildSections(filteredGroups);
  const totalSectionCount = feedData?.sectionCount ?? 0;

  return (
    <HeaderShell>
      <div className={headerInnerClassName}>
        <HeaderTitleBlock title={title} description={description} />
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:flex-1 sm:justify-end">
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search manifesto…"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              className="h-9 w-full pl-8"
              aria-label="Search manifesto"
            />
          </div>
          <p className="shrink-0 whitespace-nowrap text-sm tabular-nums text-muted-foreground">
            {filteredGroups.length} group{filteredGroups.length === 1 ? "" : "s"} · {filteredSectionCount} of{" "}
            {totalSectionCount} sections
          </p>
        </div>
      </div>
    </HeaderShell>
  );
}

export function Header({ title, description }: HeaderProps) {
  const dvacPressReleaseSearch = useDvacPressReleaseSearch();
  // The month, search and counts filter the release list, not the tracker view.
  const [searchParams] = useSearchParams();
  const dvacTracker = searchParams.get("view") === "tracker";
  const pressReleaseSearch = usePressReleaseSearch();
  const pressReleaseView = usePressReleaseView();
  const govPressReleaseSearch = useGovPressReleaseSearch();
  const govPressReleaseView = useGovPressReleaseView();
  const governmentOrdersSearch = useGovernmentOrdersSearch();
  const magazineSearch = useMagazineSearch();
  const newsSearch = useNewsSearch();
  const constituencySearch = useConstituencySearch();
  const districtSearch = useDistrictSearch();
  const governmentSearch = useGovernmentSearch();
  const govtSchemesSearch = useGovtSchemesSearch();
  const governmentOrdersView = useGovernmentOrdersView();
  const transfersPostingsSearch = useTransfersPostingsSearch();
  const tvkManifestoSearch = useTVKManifestoSearch();
  const mlaSearch = useMlaSearch();
  const dashboardDateRange = useDashboardDateRange();
  const location = useLocation();
  const pageSearch =
    pressReleaseSearch
    ?? govPressReleaseSearch
    ?? governmentOrdersSearch
    ?? transfersPostingsSearch
    ?? magazineSearch
    ?? newsSearch
    ?? districtSearch
    ?? constituencySearch
    ?? governmentSearch
    ?? govtSchemesSearch;

  const isMinistersPage = location.pathname === "/ministers";
  const isDepartmentsPage = location.pathname === "/departments";

  let searchPlaceholder = constituencySearch
    ? "Search constituencies…"
    : districtSearch
    ? "Search districts…"
    : governmentSearch
      ? isDepartmentsPage
        ? "Search departments…"
        : isMinistersPage
          ? "Search ministers…"
          : "Search ministers or departments…"
        : govtSchemesSearch
          ? "Search schemes…"
          : magazineSearch
          ? "Search magazines…"
          : newsSearch
            ? "Search news…"
            : governmentOrdersSearch
              ? "Search all government orders…"
              : transfersPostingsSearch
                ? "Search transfers and postings…"
                : govPressReleaseSearch
                  ? "Search press release images…"
                  : "Search all press releases…";

  let searchAriaLabel = constituencySearch
    ? "Search constituencies"
    : districtSearch
    ? "Search districts"
    : governmentSearch
      ? isDepartmentsPage
        ? "Search departments"
        : isMinistersPage
          ? "Search ministers"
          : "Search ministers and departments"
        : govtSchemesSearch
          ? "Search schemes"
          : magazineSearch
          ? "Search magazines"
          : newsSearch
            ? "Search news"
            : governmentOrdersSearch
              ? "Search government orders"
              : transfersPostingsSearch
                ? "Search transfers and postings"
                : govPressReleaseSearch
                  ? "Search press release images"
                  : "Search press releases";

  const searchField = pageSearch ? (
    <div className="relative w-full max-w-sm">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        placeholder={searchPlaceholder}
        value={pageSearch.search}
        onChange={(event) => pageSearch.setSearch(event.target.value)}
        className="h-9 pl-8"
        aria-label={searchAriaLabel}
      />
    </div>
  ) : null;

  const dashboardRangeControl =
    title === "Dashboard" && dashboardDateRange ? (
      <div className="flex w-full flex-wrap items-center justify-start gap-2 sm:w-auto sm:justify-end">
        <select
          value={dashboardDateRange.preset}
          onChange={(event) => dashboardDateRange.setPreset(event.target.value as DashboardDateRangePreset)}
          className="h-9 rounded-md border border-input bg-background px-2.5 text-xs font-medium text-foreground shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
          aria-label="Dashboard date range"
        >
          <option value="all">All</option>
          <option value="today">Today</option>
          <option value="7d">Last 7 Days</option>
          <option value="30d">Last 30 Days</option>
          <option value="3m">Last 3 Months</option>
          <option value="6m">Last 6 Months</option>
          <option value="custom">Custom range</option>
        </select>
        {dashboardDateRange.preset === "custom" ? (
          <NewsDatePicker
            value={dashboardDateRange.customRange}
            onChange={dashboardDateRange.setCustomRange}
          />
        ) : null}
      </div>
    ) : null;

  if (tvkManifestoSearch) {
    return (
      <TVKManifestoHeader
        title={title}
        description={description}
        search={tvkManifestoSearch.search}
        onSearchChange={tvkManifestoSearch.setSearch}
      />
    );
  }

  if (dvacPressReleaseSearch) {
    const latestMonth = dvacPressReleaseSearch.availableMonths[0] ?? "";
    const selectedMonth = dvacPressReleaseSearch.selectedMonth || latestMonth;

    return (
      <HeaderShell>
        <div className={headerInnerClassName}>
          <HeaderTitleBlock title={title} description={description} />
          <div className={cn("flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:flex-1 sm:justify-end", dvacTracker && "hidden")}>
            <MonthPicker
              value={selectedMonth}
              onChange={dvacPressReleaseSearch.setSelectedMonth}
              availableMonths={dvacPressReleaseSearch.availableMonths}
            />
            <div className="relative min-w-0 flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search DVAC releases…"
                value={dvacPressReleaseSearch.search}
                onChange={(event) => dvacPressReleaseSearch.setSearch(event.target.value)}
                className="h-9 w-full pl-8"
                aria-label="Search DVAC press releases"
              />
            </div>
            <p className="shrink-0 whitespace-nowrap text-sm tabular-nums text-muted-foreground">
              {dvacPressReleaseSearch.filteredCount} shown · {dvacPressReleaseSearch.totalCount} total
            </p>
          </div>
        </div>
      </HeaderShell>
    );
  }

  if (transfersPostingsSearch) {
    return (
      <HeaderShell>
        <div className={headerInnerClassName}>
          <HeaderTitleBlock title={title} description={description} />
          <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:min-w-[20rem] sm:flex-1 sm:justify-end">
            <NewsDatePicker
              value={transfersPostingsSearch.filterDateRange}
              onChange={transfersPostingsSearch.setFilterDateRange}
              availableDates={transfersPostingsSearch.availableDates}
              navigateAvailableDatesOnly
            />
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search transfers and postings…"
                value={transfersPostingsSearch.search}
                onChange={(event) => transfersPostingsSearch.setSearch(event.target.value)}
                className="h-9 w-full pl-8"
                aria-label="Search transfers and postings"
              />
            </div>
            <p className="shrink-0 whitespace-nowrap text-sm tabular-nums text-muted-foreground">
              {transfersPostingsSearch.filteredCount} transfer
              {transfersPostingsSearch.filteredCount === 1 ? "" : "s"} shown ·{" "}
              {transfersPostingsSearch.totalCount} total
            </p>
          </div>
        </div>
      </HeaderShell>
    );
  }

  if (newsSearch) {
    return (
      <HeaderShell>
        <div className={headerInnerClassName}>
          <HeaderTitleBlock title={title} description={description} />
          <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search news…"
                value={newsSearch.search}
                onChange={(event) => newsSearch.setSearch(event.target.value)}
                className="h-9 w-full pl-8"
                aria-label="Search news"
              />
            </div>
            <NewsDatePicker
              value={newsSearch.filterDateRange}
              onChange={newsSearch.setFilterDateRange}
              availableDates={getAvailableNewsDates()}
            />
            <p className="shrink-0 whitespace-nowrap text-sm tabular-nums text-muted-foreground">
              {newsSearch.filteredCount} stories shown · {newsSearch.totalCount} total
            </p>
          </div>
        </div>
      </HeaderShell>
    );
  }

  if (constituencySearch || mlaSearch || govtSchemesSearch) {
    const DirectoryHeader = constituencySearch
      ? LazyConstituencyHeader
      : mlaSearch
        ? LazyMlaHeader
        : LazyGovtSchemesHeader;
    return (
      <Suspense
        fallback={
          <HeaderShell>
            <HeaderTitleBlock title={title} description={description} />
          </HeaderShell>
        }
      >
        <DirectoryHeader title={title} description={description} />
      </Suspense>
    );
  }

  if (magazineSearch || districtSearch || governmentSearch) {
    return (
      <HeaderShell>
        <div className={headerInnerClassName}>
          <HeaderTitleBlock title={title} description={description} />
          <div className="w-full sm:w-72 sm:shrink-0">{searchField}</div>
        </div>
      </HeaderShell>
    );
  }

  if (pressReleaseSearch && pressReleaseView) {
    const showAllViewControls =
      pressReleaseView.viewMode === "all" && pressReleaseView.selectedDateRange.from;

    return (
      <HeaderShell>
        <div className={headerInnerClassName}>
          <HeaderTitleWithTabs
            title={title}
            description={description}
            tabs={null}
          />

          <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:min-w-[20rem] sm:flex-1 sm:justify-end">
            {showAllViewControls ? (
              <>
                <NewsDatePicker
                  value={pressReleaseView.selectedDateRange}
                  onChange={pressReleaseView.setSelectedDateRange}
                  availableDates={pressReleaseView.availableDates}
                  navigateAvailableDatesOnly
                />
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder="Search all press releases…"
                    value={pressReleaseSearch.search}
                    onChange={(event) => pressReleaseSearch.setSearch(event.target.value)}
                    className="h-9 w-full pl-8"
                    aria-label="Search press releases"
                  />
                </div>
                <p className="shrink-0 whitespace-nowrap text-sm tabular-nums text-muted-foreground">
                  {formatReleaseCount(pressReleaseView.selectedDateReleaseCount)}
                  {pressReleaseView.selectedDateRange.from === pressReleaseView.selectedDateRange.to
                    ? " on this date"
                    : " in range"}{" "}
                  · {formatReleaseCount(pressReleaseView.totalReleaseCount)} total
                </p>
              </>
            ) : (
              searchField
            )}
          </div>
        </div>
      </HeaderShell>
    );
  }

  if (govPressReleaseSearch && govPressReleaseView) {
    const showAllViewControls =
      govPressReleaseView.viewMode === "all" && govPressReleaseView.selectedDateRange.from;
    const showBrowseViewControls =
      govPressReleaseView.viewMode === "department" ||
      govPressReleaseView.viewMode === "minister";

    return (
      <HeaderShell>
        <div className={headerInnerClassName}>
          <HeaderTitleWithTabs
            title={title}
            description={description}
            tabs={null}
          />

          <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:min-w-[20rem] sm:flex-1 sm:justify-end">
            {showAllViewControls ? (
              <>
                <NewsDatePicker
                  value={govPressReleaseView.selectedDateRange}
                  onChange={govPressReleaseView.setSelectedDateRange}
                  availableDates={govPressReleaseView.availableDates}
                  navigateAvailableDatesOnly
                />
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder="Search press release images…"
                    value={govPressReleaseSearch.search}
                    onChange={(event) => govPressReleaseSearch.setSearch(event.target.value)}
                    className="h-9 w-full pl-8"
                    aria-label="Search press release images"
                  />
                </div>
                <p className="shrink-0 whitespace-nowrap text-sm tabular-nums text-muted-foreground">
                  {govPressReleaseView.selectedDateReleaseCount} image
                  {govPressReleaseView.selectedDateReleaseCount === 1 ? "" : "s"}
                  {govPressReleaseView.selectedDateRange.from === govPressReleaseView.selectedDateRange.to
                    ? " shown"
                    : " in range"}
                </p>
              </>
            ) : showBrowseViewControls ? (
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Search press release images…"
                  value={govPressReleaseSearch.search}
                  onChange={(event) => govPressReleaseSearch.setSearch(event.target.value)}
                  className="h-9 w-full pl-8"
                  aria-label="Search press release images"
                />
              </div>
            ) : (
              searchField
            )}
          </div>
        </div>
      </HeaderShell>
    );
  }

  if (governmentOrdersSearch && governmentOrdersView) {
    const showCalendarControls = governmentOrdersView.viewMode === "calendar";
    const pickerValue =
      governmentOrdersSearch.filterDateRange.from && governmentOrdersSearch.filterDateRange.to
        ? governmentOrdersSearch.filterDateRange
        : {
            from: governmentOrdersSearch.availableDates[0] ?? "",
            to: governmentOrdersSearch.availableDates[0] ?? "",
          };

    return (
      <HeaderShell>
        <div className={headerInnerClassName}>
          <HeaderTitleWithTabs
            title={title}
            description={description}
            tabs={
              <GovernmentOrdersViewTabs
                viewMode={governmentOrdersView.viewMode}
                onViewModeChange={governmentOrdersView.setViewMode}
                className="shrink-0"
              />
            }
          />

          <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:min-w-[20rem] sm:flex-1 sm:justify-end">
            {showCalendarControls ? (
              <NewsDatePicker
                value={pickerValue}
                onChange={governmentOrdersSearch.setFilterDateRange}
                availableDates={governmentOrdersSearch.availableDates}
                navigateAvailableDatesOnly
              />
            ) : null}
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search all government orders…"
                value={governmentOrdersSearch.search}
                onChange={(event) => governmentOrdersSearch.setSearch(event.target.value)}
                className="h-9 w-full pl-8"
                aria-label="Search government orders"
              />
            </div>
            <p className="shrink-0 whitespace-nowrap text-sm tabular-nums text-muted-foreground">
              {governmentOrdersSearch.filteredCount} order
              {governmentOrdersSearch.filteredCount === 1 ? "" : "s"} shown ·{" "}
              {governmentOrdersSearch.totalCount} total
            </p>
          </div>
        </div>
      </HeaderShell>
    );
  }

  return (
    <HeaderShell>
      <div className={headerInnerClassName}>
        <HeaderTitleBlock title={title} description={description} />
        {dashboardRangeControl ?? searchField}
      </div>
    </HeaderShell>
  );
}
