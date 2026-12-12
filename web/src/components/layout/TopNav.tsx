import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ChartLine,
  CalendarDays,
  FileText,
  Image,
  Info,
  Landmark,
  LandPlot,
  MapPinned,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  User,
  Users,
  Vote,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useTheme } from "@/context/ThemeContext";
import { t } from "@/i18n/messages";
import { prefetchRoute } from "@/lib/routePrefetch";
import { isPausedPath } from "@/lib/pausedSections";
import { OPEN_COMMAND_PALETTE_EVENT } from "@/lib/commandPalette";
import { cn } from "@/lib/utils";

// Loaded on first open: it pulls in the search index and its data.
const CommandPalette = lazy(() => import("@/components/layout/CommandPalette"));

/** Alternative pages shown under one section tab, switched with a segmented control. */
export type NavVariant = {
  to: string;
  label: string;
  icon?: LucideIcon;
};

export type NavItem = {
  to: string;
  label: string;
  matchCategory?: string;
  /** Sub-tab for a page view, linked as `?view=` (see useViewModeFromUrl). "all" is the default view. */
  matchView?: string;
  icon?: LucideIcon;
  variants?: NavVariant[];
};

export type NavPrimaryItem = {
  id: string;
  label: string;
  to?: string;
  items?: NavItem[];
  hidden?: boolean;
  icon?: LucideIcon;
  /** Colour of the section's tab and its sub-tabs (see NAV_TONES). */
  tone?: NavTone;
  /**
   * Don't show the sub-tabs in the menu (keeps it narrow). The pages still belong to this
   * section's tab, and their variants show as a switch in the page header (VariantSwitch).
   */
  subsInPageOnly?: boolean;
};

export type NavTone = "blue" | "emerald" | "amber" | "violet" | "teal" | "rose";

/**
 * Per-section colours. Class names are written out in full so Tailwind keeps them.
 * - tab / tabActive: the main tab text and its underline
 * - group: the tinted box holding the sub-tab pills
 * - pill / pillActive: sub-tab pills
 */
export const NAV_TONES: Record<
  NavTone,
  { tab: string; tabActive: string; group: string; pill: string; pillActive: string }
> = {
  blue: {
    tab: "text-blue-700/80 hover:text-blue-700 dark:text-blue-300/80 dark:hover:text-blue-200",
    tabActive: "text-blue-700 after:bg-blue-600 dark:text-blue-200 dark:after:bg-blue-400",
    group: "bg-blue-50 ring-blue-100 dark:bg-blue-950/40 dark:ring-blue-900/60",
    pill: "text-blue-800/70 hover:bg-blue-100 hover:text-blue-900 dark:text-blue-200/70 dark:hover:bg-blue-900/50",
    pillActive: "bg-blue-600 text-white shadow-sm dark:bg-blue-500",
  },
  emerald: {
    tab: "text-emerald-700/80 hover:text-emerald-700 dark:text-emerald-300/80 dark:hover:text-emerald-200",
    tabActive: "text-emerald-700 after:bg-emerald-600 dark:text-emerald-200 dark:after:bg-emerald-400",
    group: "bg-emerald-50 ring-emerald-100 dark:bg-emerald-950/40 dark:ring-emerald-900/60",
    pill: "text-emerald-800/70 hover:bg-emerald-100 hover:text-emerald-900 dark:text-emerald-200/70 dark:hover:bg-emerald-900/50",
    pillActive: "bg-emerald-600 text-white shadow-sm dark:bg-emerald-500",
  },
  amber: {
    tab: "text-amber-700/80 hover:text-amber-700 dark:text-amber-300/80 dark:hover:text-amber-200",
    tabActive: "text-amber-700 after:bg-amber-600 dark:text-amber-200 dark:after:bg-amber-400",
    group: "bg-amber-50 ring-amber-100 dark:bg-amber-950/40 dark:ring-amber-900/60",
    pill: "text-amber-800/70 hover:bg-amber-100 hover:text-amber-900 dark:text-amber-200/70 dark:hover:bg-amber-900/50",
    pillActive: "bg-amber-600 text-white shadow-sm dark:bg-amber-500",
  },
  violet: {
    tab: "text-violet-700/80 hover:text-violet-700 dark:text-violet-300/80 dark:hover:text-violet-200",
    tabActive: "text-violet-700 after:bg-violet-600 dark:text-violet-200 dark:after:bg-violet-400",
    group: "bg-violet-50 ring-violet-100 dark:bg-violet-950/40 dark:ring-violet-900/60",
    pill: "text-violet-800/70 hover:bg-violet-100 hover:text-violet-900 dark:text-violet-200/70 dark:hover:bg-violet-900/50",
    pillActive: "bg-violet-600 text-white shadow-sm dark:bg-violet-500",
  },
  rose: {
    tab: "text-rose-700/80 hover:text-rose-700 dark:text-rose-300/80 dark:hover:text-rose-200",
    tabActive: "text-rose-700 after:bg-rose-600 dark:text-rose-200 dark:after:bg-rose-400",
    group: "bg-rose-50 ring-rose-100 dark:bg-rose-950/40 dark:ring-rose-900/60",
    pill: "text-rose-800/70 hover:bg-rose-100 hover:text-rose-900 dark:text-rose-200/70 dark:hover:bg-rose-900/50",
    pillActive: "bg-rose-600 text-white shadow-sm dark:bg-rose-500",
  },
  teal: {
    tab: "text-teal-700/80 hover:text-teal-700 dark:text-teal-300/80 dark:hover:text-teal-200",
    tabActive: "text-teal-700 after:bg-teal-600 dark:text-teal-200 dark:after:bg-teal-400",
    group: "bg-teal-50 ring-teal-100 dark:bg-teal-950/40 dark:ring-teal-900/60",
    pill: "text-teal-800/70 hover:bg-teal-100 hover:text-teal-900 dark:text-teal-200/70 dark:hover:bg-teal-900/50",
    pillActive: "bg-teal-600 text-white shadow-sm dark:bg-teal-500",
  },
};

/** Calendar / Department / Minister sub-tabs for the press-release pages. */
function browseViews(to: string): NavItem[] {
  return [
    { to, label: "Calendar", matchView: "all", icon: CalendarDays },
    { to, label: "Department", matchView: "department", icon: Landmark },
    { to, label: "Minister", matchView: "minister", icon: User },
  ];
}

export const primaryNav: NavPrimaryItem[] = [
  { id: "dashboard", label: t("nav.dashboard"), to: "/dashboard", hidden: true },
  { id: "news", label: t("nav.news"), to: "/news", hidden: true },
  { id: "stats", label: t("nav.stats"), icon: ChartLine, tone: "teal", to: "/stats" },
  {
    id: "districts",
    label: "Districts",
    icon: MapPinned,
    tone: "rose",
    to: "/districts",
    subsInPageOnly: true,
    items: [
      {
        to: "/districts",
        label: "Districts",
        variants: [
          { to: "/districts", label: "Profiles", icon: MapPinned },
          { to: "/constituencies", label: "Constituencies", icon: LandPlot },
          { to: "/mla", label: "MLAs", icon: Users },
        ],
      },
    ],
  },
  { id: "dipr-releases", label: "DIPR Releases", icon: FileText, tone: "blue", to: "/press-releases", subsInPageOnly: true, items: browseViews("/press-releases") },
  { id: "gov-press-images", label: "tn.gov.in Images", icon: Image, tone: "emerald", to: "/gov-press-releases", subsInPageOnly: true, items: browseViews("/gov-press-releases") },
  { id: "dvac", label: "DVAC", icon: ShieldCheck, tone: "amber", to: "/dvac-press-releases" },
  // Paused publications (web/src/lib/pausedSections.ts); kept so they are easy to bring back.
  {
    id: "publications",
    label: t("nav.publications"),
    hidden: true,
    items: [
      { to: "/finance-notifications", label: "Finance" },
      { to: "/government-orders", label: "Government Orders" },
      { to: "/transfers-postings", label: "IAS Transfers" },
      { to: "/govt-schemes", label: "Schemes" },
      { to: "/magazine", label: "Magazines" },
    ],
  },
  {
    id: "administration",
    label: t("nav.administration"),
    hidden: true,
    items: [
      { to: "/ministers", label: "Ministers" },
      { to: "/departments", label: "Departments" },
    ],
  },
  { id: "election-results", label: t("nav.electionResults"), icon: Vote, tone: "violet", to: "/election-results" },
  { id: "tvk-manifesto", label: t("nav.tvkManifesto"), to: "/tvk-manifesto", hidden: true },
];

export const tvkManifestoSubNav: NavItem[] = [
  { to: "/tvk-manifesto", label: "All", matchCategory: "all" },
  { to: "/tvk-manifesto", label: "Aram(Virtue)", matchCategory: "Aram(Virtue)" },
  { to: "/tvk-manifesto", label: "Inbam(Joy/Well-Being)", matchCategory: "Inbam(Joy/Well-Being)" },
  { to: "/tvk-manifesto", label: "Porul(Wealth/Economy)", matchCategory: "Porul(Wealth/Economy)" },
];

function isActivePath(pathname: string, to: string) {
  return pathname === to || pathname.startsWith(`${to}/`);
}

function itemPaths(item: NavItem): string[] {
  return item.variants ? item.variants.map((variant) => variant.to) : [item.to];
}

function resolvePrimaryId(pathname: string): string | null {
  for (const item of primaryNav) {
    if (item.to && isActivePath(pathname, item.to)) return item.id;
    if (item.items?.some((sub) => itemPaths(sub).some((to) => isActivePath(pathname, to)))) {
      return item.id;
    }
  }
  return null;
}

function isSubNavItemActive(pathname: string, search: string, sub: NavItem): boolean {
  const basePath = sub.to.split("?")[0] ?? sub.to;
  if (sub.matchCategory !== undefined) {
    if (!isActivePath(pathname, basePath)) return false;
    const currentCategory = new URLSearchParams(search).get("category") ?? "all";
    return currentCategory === sub.matchCategory;
  }
  if (sub.matchView !== undefined) {
    if (!isActivePath(pathname, basePath)) return false;
    const currentView = new URLSearchParams(search).get("view") ?? "all";
    return currentView === sub.matchView;
  }
  return itemPaths(sub).some((to) => isActivePath(pathname, to));
}

function subNavLinkTo(sub: NavItem): string {
  if (sub.matchView !== undefined) {
    return sub.matchView === "all" ? sub.to : `${sub.to}?view=${encodeURIComponent(sub.matchView)}`;
  }
  if (sub.matchCategory === undefined || sub.matchCategory === "all") return sub.to;
  return `${sub.to}?category=${encodeURIComponent(sub.matchCategory)}`;
}

function resolveSubItems(pathname: string, activePrimaryId: string | null): NavItem[] {
  if (activePrimaryId === "tvk-manifesto" && isActivePath(pathname, "/tvk-manifesto")) {
    return tvkManifestoSubNav;
  }
  const items = primaryNav.find((item) => item.id === activePrimaryId)?.items ?? [];
  return items.filter((sub) => !isPausedPath(sub.to.split("?")[0] ?? sub.to));
}

/** Variants (e.g. Constituencies | MLAs) for the page currently open, if any. */
export type SectionSwitchOption = { to: string; label: string; icon?: LucideIcon; active: boolean };

/**
 * Options for the switch beside a page title: the page's variants (Profiles | Constituencies |
 * MLAs), or the views of a section whose sub-tabs live in the page (Calendar | Department |
 * Minister). Null when the page has none.
 */
export function findSectionSwitch(
  pathname: string,
  search: string,
): { label: string; options: SectionSwitchOption[]; tone: NavTone | null } | null {
  const found = findActiveVariants(pathname);
  if (found) {
    return {
      label: "Switch view",
      tone: found.tone,
      options: found.variants.map((v) => ({ ...v, active: isActivePath(pathname, v.to) })),
    };
  }
  const section = primaryNav.find(
    (item) => item.subsInPageOnly && !item.hidden && item.to && isActivePath(pathname, item.to),
  );
  const views = (section?.items ?? []).filter((sub) => sub.matchView !== undefined);
  if (!section || views.length < 2) return null;
  return {
    label: `${section.label} views`,
    tone: section.tone ?? null,
    options: views.map((sub) => ({
      to: subNavLinkTo(sub),
      label: sub.label,
      icon: sub.icon,
      active: isSubNavItemActive(pathname, search, sub),
    })),
  };
}

export function findActiveVariants(
  pathname: string,
): { variants: NavVariant[]; tone: NavTone | null } | null {
  for (const primary of primaryNav) {
    for (const item of primary.items ?? []) {
      if (item.variants?.some((variant) => isActivePath(pathname, variant.to))) {
        // The switch takes its section's colour only when that section is in the menu.
        return { variants: item.variants, tone: primary.hidden ? null : (primary.tone ?? null) };
      }
    }
  }
  return null;
}

function primaryLinkTo(item: NavPrimaryItem): string {
  return item.to ?? item.items?.[0]?.to ?? "/";
}

function prefetchHandlers(to: string) {
  const warm = () => prefetchRoute(to);
  return { onMouseEnter: warm, onFocus: warm, onTouchStart: warm };
}

const tabClass =
  "relative flex shrink-0 items-center gap-1.5 whitespace-nowrap px-1.5 text-sm transition-colors lg:px-2 xl:px-2.5 " +
  "after:absolute after:inset-x-2 after:bottom-0 after:h-[3px] after:rounded-t-full after:transition-colors";
const tabActiveClass = "font-semibold text-primary after:bg-primary";
const tabIdleClass = "font-medium text-muted-foreground after:bg-transparent hover:text-foreground";

/** Sub-tabs shown inline after a section's tab (paused pages left out). */
function inlineSubItems(item: NavPrimaryItem): NavItem[] {
  if (!item.to || item.subsInPageOnly) return [];
  return (item.items ?? []).filter((sub) => !isPausedPath(sub.to.split("?")[0] ?? sub.to));
}

const iconLinkClass =
  "inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

export function TopNav() {
  const [paletteOpen, setPaletteOpen] = useState(false);
  // Mounted once opened, so closing keeps it ready and reopening is instant.
  const [paletteMounted, setPaletteMounted] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteMounted(true);
        setPaletteOpen((open) => !open);
      }
    }
    // Other parts of the page (e.g. the home page search box) open it with this event.
    function onOpenRequest() {
      setPaletteMounted(true);
      setPaletteOpen(true);
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpenRequest);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpenRequest);
    };
  }, []);

  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const activePrimaryId = resolvePrimaryId(location.pathname);
  const visiblePrimary = primaryNav.filter((item) => !item.hidden);
  // Sub-tabs of visible sections sit inline in row 1, so row 2 only serves hidden ones.
  const subItems = visiblePrimary.some((item) => item.id === activePrimaryId)
    ? []
    : resolveSubItems(location.pathname, activePrimaryId);

  return (
    <header className="z-40 shrink-0 border-b border-border/60 bg-background/95 backdrop-blur-xl supports-[backdrop-filter]:bg-background/80">
      {/* Row 1: fixed height; the menu scrolls sideways on narrow screens instead of wrapping. */}
      <div className="flex h-12 w-full items-stretch gap-3 px-3 sm:px-4">
        <Link to="/" className="group flex shrink-0 flex-col justify-center">
          <span className="text-sm font-bold tracking-tight text-foreground transition-colors group-hover:text-primary sm:text-base">
            TavekaGov
          </span>
          <span className="hidden text-[10px] text-muted-foreground sm:block">{t("app.tagline")}</span>
        </Link>

        <nav
          aria-label="Main navigation"
          className="flex min-w-0 flex-1 items-stretch justify-start overflow-x-auto [scrollbar-width:none] md:[justify-content:safe_center] [&::-webkit-scrollbar]:hidden"
        >
          {visiblePrimary.map((item, index) => {
            const isActive = item.id === activePrimaryId;
            const linkTo = primaryLinkTo(item);
            const inlineSubs = inlineSubItems(item);
            const tone = item.tone ? NAV_TONES[item.tone] : null;
            const Icon = item.icon;
            return (
              <div key={item.id} className="flex shrink-0 items-stretch">
                {index > 0 ? (
                  <span aria-hidden className="mx-0.5 my-3 w-px shrink-0 bg-border lg:mx-1" />
                ) : null}
                <Link
                  to={linkTo}
                  {...prefetchHandlers(linkTo)}
                  viewTransition
                  className={cn(
                    tabClass,
                    "font-semibold",
                    tone
                      ? isActive
                        ? tone.tabActive
                        : cn(tone.tab, "after:bg-transparent")
                      : isActive
                        ? tabActiveClass
                        : tabIdleClass,
                  )}
                  aria-current={isActive ? "page" : undefined}
                  title={item.label}
                >
                  {Icon ? <Icon className="h-4 w-4 shrink-0" /> : null}
                  {/* From tablet width up to 1440px, other sections show their icon only, so the
                      menu fits without scrolling. Phones keep labels and scroll sideways. */}
                  <span className={cn(!isActive && Icon && "md:max-[1440px]:sr-only")}>{item.label}</span>
                </Link>
                {inlineSubs.length > 0 ? (
                  <div
                    role="group"
                    aria-label={`${item.label} views`}
                    className={cn(
                      "my-2 ml-0.5 mr-1 flex shrink-0 items-center gap-0.5 rounded-full p-0.5 ring-1 ring-inset",
                      tone ? tone.group : "bg-muted ring-border",
                    )}
                  >
                    {inlineSubs.map((sub) => {
                      const isSubActive = isSubNavItemActive(location.pathname, location.search, sub);
                      const subLinkTo = subNavLinkTo(sub);
                      const SubIcon = sub.icon;
                      return (
                        <Link
                          key={`${item.id}-${sub.label}`}
                          to={subLinkTo}
                          {...prefetchHandlers(subLinkTo)}
                          viewTransition
                          className={cn(
                            "flex h-6 items-center gap-1 whitespace-nowrap rounded-full px-2 text-xs font-medium transition-colors",
                            tone
                              ? isSubActive
                                ? tone.pillActive
                                : tone.pill
                              : isSubActive
                                ? "bg-primary text-primary-foreground"
                                : "text-muted-foreground hover:text-foreground",
                          )}
                          aria-current={isSubActive ? "page" : undefined}
                          title={`${item.label}: ${sub.label}`}
                        >
                          {SubIcon ? <SubIcon className="h-3 w-3 shrink-0" /> : null}
                          {/* Other sections' sub-tabs are icon-only until there is room; the open section's too on tablets. */}
                          <span className={cn(SubIcon && (isActive ? "md:max-lg:sr-only" : "sr-only min-[1760px]:not-sr-only"))}>
                            {sub.label}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => {
              setPaletteMounted(true);
              setPaletteOpen(true);
            }}
            className={cn(iconLinkClass, "border border-border/70 bg-background")}
            aria-label={`${t("nav.search")} (Ctrl+K)`}
            title={`${t("nav.search")} (Ctrl+K)`}
            aria-haspopup="dialog"
          >
            <Search className="h-4 w-4" />
            <span className="hidden xl:inline">{t("nav.search")}</span>
            <kbd className="ml-1 hidden rounded border border-border bg-muted px-1 font-sans text-[10px] font-medium text-muted-foreground 2xl:inline">
              Ctrl K
            </kbd>
          </button>
          {paletteMounted ? (
            <Suspense fallback={null}>
              <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
            </Suspense>
          ) : null}
          <Link
            to="/about"
            className={cn(iconLinkClass, "w-8 justify-center px-0", location.pathname === "/about" && "bg-muted text-foreground")}
            aria-label={t("nav.about")}
            title={t("nav.about")}
          >
            <Info className="h-4 w-4" />
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground"
            onClick={toggleTheme}
            aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
            title={theme === "light" ? "Dark mode" : "Light mode"}
          >
            {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Row 2: only for sections whose sub-tabs are not shown inline in row 1 (none at the moment). */}
      {subItems.length > 0 ? (
      <nav
        aria-label="Section navigation"
        className="h-9 border-t border-border/40 bg-muted/30"
      >
        <div className="mx-auto flex h-full max-w-7xl items-center gap-1 overflow-x-auto px-3 [scrollbar-width:none] sm:px-4 md:justify-center [&::-webkit-scrollbar]:hidden">
          {subItems.map((sub) => {
            const isSubActive = isSubNavItemActive(location.pathname, location.search, sub);
            const linkTo = subNavLinkTo(sub);
            return (
              <Link
                key={`${sub.to}-${sub.matchCategory ?? sub.label}`}
                to={linkTo}
                {...prefetchHandlers(linkTo)}
                  viewTransition
                className={cn(
                  "shrink-0 whitespace-nowrap rounded px-2 py-1 text-xs transition-colors",
                  isSubActive
                    ? "font-semibold text-primary"
                    : "font-medium text-muted-foreground hover:text-foreground",
                )}
                aria-current={isSubActive ? "page" : undefined}
              >
                {sub.label}
              </Link>
            );
          })}
        </div>
      </nav>
      ) : null}
    </header>
  );
}
