/**
 * Main menu sections, their colours and sub-views, and the helpers that resolve which
 * section and view a URL belongs to. Kept out of TopNav.tsx so that file only exports
 * components (React fast refresh).
 */
import {
  ChartLine,
  CalendarDays,
  FileText,
  Image,
  Landmark,
  LandPlot,
  MapPinned,
  Newspaper,
  ShieldCheck,
  User,
  Users,
  Vote,
  type LucideIcon,
} from "lucide-react";

import { t } from "@/i18n/messages";
import { isPausedPath } from "@/lib/pausedSections";

/** Alternative pages shown under one section tab, switched with a segmented control. */
export type NavVariant = {
  to: string;
  label: string;
  icon?: LucideIcon;
  /** Views of this page (e.g. Calendar | Department | Minister), shown as a second switch. */
  views?: NavItem[];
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
  {
    tab: string;
    tabActive: string;
    group: string;
    pill: string;
    pillActive: string;
  }
> = {
  blue: {
    tab: "text-blue-700/80 hover:text-blue-700 dark:text-blue-300/80 dark:hover:text-blue-200",
    tabActive:
      "text-blue-700 after:bg-blue-600 dark:text-blue-200 dark:after:bg-blue-400",
    group: "bg-blue-50 ring-blue-100 dark:bg-blue-950/40 dark:ring-blue-900/60",
    pill: "text-blue-800/70 hover:bg-blue-100 hover:text-blue-900 dark:text-blue-200/70 dark:hover:bg-blue-900/50",
    pillActive: "bg-blue-600 text-white shadow-sm dark:bg-blue-500",
  },
  emerald: {
    tab: "text-emerald-700/80 hover:text-emerald-700 dark:text-emerald-300/80 dark:hover:text-emerald-200",
    tabActive:
      "text-emerald-700 after:bg-emerald-600 dark:text-emerald-200 dark:after:bg-emerald-400",
    group:
      "bg-emerald-50 ring-emerald-100 dark:bg-emerald-950/40 dark:ring-emerald-900/60",
    pill: "text-emerald-800/70 hover:bg-emerald-100 hover:text-emerald-900 dark:text-emerald-200/70 dark:hover:bg-emerald-900/50",
    pillActive: "bg-emerald-600 text-white shadow-sm dark:bg-emerald-500",
  },
  amber: {
    tab: "text-amber-700/80 hover:text-amber-700 dark:text-amber-300/80 dark:hover:text-amber-200",
    tabActive:
      "text-amber-700 after:bg-amber-600 dark:text-amber-200 dark:after:bg-amber-400",
    group:
      "bg-amber-50 ring-amber-100 dark:bg-amber-950/40 dark:ring-amber-900/60",
    pill: "text-amber-800/70 hover:bg-amber-100 hover:text-amber-900 dark:text-amber-200/70 dark:hover:bg-amber-900/50",
    pillActive: "bg-amber-600 text-white shadow-sm dark:bg-amber-500",
  },
  violet: {
    tab: "text-violet-700/80 hover:text-violet-700 dark:text-violet-300/80 dark:hover:text-violet-200",
    tabActive:
      "text-violet-700 after:bg-violet-600 dark:text-violet-200 dark:after:bg-violet-400",
    group:
      "bg-violet-50 ring-violet-100 dark:bg-violet-950/40 dark:ring-violet-900/60",
    pill: "text-violet-800/70 hover:bg-violet-100 hover:text-violet-900 dark:text-violet-200/70 dark:hover:bg-violet-900/50",
    pillActive: "bg-violet-600 text-white shadow-sm dark:bg-violet-500",
  },
  rose: {
    tab: "text-rose-700/80 hover:text-rose-700 dark:text-rose-300/80 dark:hover:text-rose-200",
    tabActive:
      "text-rose-700 after:bg-rose-600 dark:text-rose-200 dark:after:bg-rose-400",
    group: "bg-rose-50 ring-rose-100 dark:bg-rose-950/40 dark:ring-rose-900/60",
    pill: "text-rose-800/70 hover:bg-rose-100 hover:text-rose-900 dark:text-rose-200/70 dark:hover:bg-rose-900/50",
    pillActive: "bg-rose-600 text-white shadow-sm dark:bg-rose-500",
  },
  teal: {
    tab: "text-teal-700/80 hover:text-teal-700 dark:text-teal-300/80 dark:hover:text-teal-200",
    tabActive:
      "text-teal-700 after:bg-teal-600 dark:text-teal-200 dark:after:bg-teal-400",
    group: "bg-teal-50 ring-teal-100 dark:bg-teal-950/40 dark:ring-teal-900/60",
    pill: "text-teal-800/70 hover:bg-teal-100 hover:text-teal-900 dark:text-teal-200/70 dark:hover:bg-teal-900/50",
    pillActive: "bg-teal-600 text-white shadow-sm dark:bg-teal-500",
  },
};

/** Calendar / Department / Minister sub-tabs for the press-release pages. */
export function browseViews(to: string): NavItem[] {
  return [
    { to, label: "Calendar", matchView: "all", icon: CalendarDays },
    { to, label: "Department", matchView: "department", icon: Landmark },
    { to, label: "Minister", matchView: "minister", icon: User },
  ];
}

export const primaryNav: NavPrimaryItem[] = [
  {
    id: "dashboard",
    label: t("nav.dashboard"),
    to: "/dashboard",
    hidden: true,
  },
  { id: "news", label: t("nav.news"), to: "/news", hidden: true },
  {
    id: "stats",
    label: t("nav.stats"),
    icon: ChartLine,
    tone: "teal",
    to: "/stats",
  },
  {
    id: "people",
    label: "People",
    icon: Users,
    tone: "amber",
    to: "/ministers",
    subsInPageOnly: true,
    items: [
      {
        to: "/ministers",
        label: "People",
        variants: [
          { to: "/ministers", label: "Ministers", icon: Landmark },
          { to: "/mla", label: "MLAs", icon: Users },
        ],
      },
    ],
  },
  {
    id: "places",
    label: "Places",
    icon: MapPinned,
    tone: "rose",
    to: "/districts",
    subsInPageOnly: true,
    items: [
      {
        to: "/districts",
        label: "Places",
        variants: [
          { to: "/districts", label: "Districts", icon: MapPinned },
          { to: "/constituencies", label: "Constituencies", icon: LandPlot },
        ],
      },
    ],
  },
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
      { to: "/departments", label: "Departments" },
    ],
  },
  {
    id: "election-results",
    label: t("nav.electionResults"),
    icon: Vote,
    tone: "violet",
    to: "/election-results",
  },
  {
    id: "releases",
    label: "News",
    icon: FileText,
    tone: "blue",
    to: "/releases",
    subsInPageOnly: true,
    items: [
      {
        to: "/releases",
        label: "News",
        variants: [
          { to: "/releases", label: "All", icon: Newspaper },
          {
            to: "/press-releases",
            label: "Press releases",
            icon: FileText,
            views: browseViews("/press-releases"),
          },
          {
            to: "/gov-press-releases",
            label: "Photo releases",
            icon: Image,
            views: browseViews("/gov-press-releases"),
          },
          {
            to: "/dvac-press-releases",
            label: "Vigilance (DVAC)",
            icon: ShieldCheck,
            views: [
              {
                to: "/dvac-press-releases",
                label: "Vigilance (DVAC) Releases",
                matchView: "all",
                icon: FileText,
              },
              {
                to: "/dvac-press-releases",
                label: "Vigilance (DVAC) Tracker",
                matchView: "tracker",
                icon: ChartLine,
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "tvk-manifesto",
    label: t("nav.tvkManifesto"),
    to: "/tvk-manifesto",
    hidden: true,
  },
];

export const tvkManifestoSubNav: NavItem[] = [
  { to: "/tvk-manifesto", label: "All", matchCategory: "all" },
  {
    to: "/tvk-manifesto",
    label: "Aram(Virtue)",
    matchCategory: "Aram(Virtue)",
  },
  {
    to: "/tvk-manifesto",
    label: "Inbam(Joy/Well-Being)",
    matchCategory: "Inbam(Joy/Well-Being)",
  },
  {
    to: "/tvk-manifesto",
    label: "Porul(Wealth/Economy)",
    matchCategory: "Porul(Wealth/Economy)",
  },
];

export function isActivePath(pathname: string, to: string) {
  return pathname === to || pathname.startsWith(`${to}/`);
}

export function itemPaths(item: NavItem): string[] {
  return item.variants ? item.variants.map((variant) => variant.to) : [item.to];
}

export function resolvePrimaryId(pathname: string): string | null {
  for (const item of primaryNav) {
    if (item.to && isActivePath(pathname, item.to)) return item.id;
    if (
      item.items?.some((sub) =>
        itemPaths(sub).some((to) => isActivePath(pathname, to)),
      )
    ) {
      return item.id;
    }
  }
  return null;
}

export function isSubNavItemActive(
  pathname: string,
  search: string,
  sub: NavItem,
): boolean {
  const basePath = sub.to.split("?")[0] ?? sub.to;
  if (sub.matchCategory !== undefined) {
    if (!isActivePath(pathname, basePath)) return false;
    const currentCategory =
      new URLSearchParams(search).get("category") ?? "all";
    return currentCategory === sub.matchCategory;
  }
  if (sub.matchView !== undefined) {
    if (!isActivePath(pathname, basePath)) return false;
    const currentView = new URLSearchParams(search).get("view") ?? "all";
    return currentView === sub.matchView;
  }
  return itemPaths(sub).some((to) => isActivePath(pathname, to));
}

export function subNavLinkTo(sub: NavItem): string {
  if (sub.matchView !== undefined) {
    return sub.matchView === "all"
      ? sub.to
      : `${sub.to}?view=${encodeURIComponent(sub.matchView)}`;
  }
  if (sub.matchCategory === undefined || sub.matchCategory === "all")
    return sub.to;
  return `${sub.to}?category=${encodeURIComponent(sub.matchCategory)}`;
}

export function resolveSubItems(
  pathname: string,
  activePrimaryId: string | null,
): NavItem[] {
  if (
    activePrimaryId === "tvk-manifesto" &&
    isActivePath(pathname, "/tvk-manifesto")
  ) {
    return tvkManifestoSubNav;
  }
  const items =
    primaryNav.find((item) => item.id === activePrimaryId)?.items ?? [];
  return items.filter((sub) => !isPausedPath(sub.to.split("?")[0] ?? sub.to));
}

/** Variants (e.g. Constituencies | MLAs) for the page currently open, if any. */
export type SectionSwitchOption = {
  to: string;
  label: string;
  icon?: LucideIcon;
  active: boolean;
};

/**
 * Options for the switch beside a page title: the page's variants (Profiles | Constituencies |
 * MLAs), or the views of a section whose sub-tabs live in the page (Calendar | Department |
 * Minister). Null when the page has none.
 */
export type SectionSwitch = {
  label: string;
  options: SectionSwitchOption[];
  tone: NavTone | null;
};

/**
 * Switches beside a page title: the pages that share its section tab (Ministers | MLAs), then
 * that page's views (Calendar | Department | Minister). Empty when the page has none.
 */
export function findSectionSwitches(
  pathname: string,
  search: string,
): SectionSwitch[] {
  const switches: SectionSwitch[] = [];
  const found = findActiveVariants(pathname);
  let views: NavItem[] = [];
  let tone: NavTone | null = null;
  let label = "Page";
  if (found) {
    tone = found.tone;
    switches.push({
      label: "Switch page",
      tone,
      options: found.variants.map((v) => ({
        to: v.to,
        label: v.label,
        icon: v.icon,
        active: isActivePath(pathname, v.to),
      })),
    });
    const current = found.variants.find((v) => isActivePath(pathname, v.to));
    views = current?.views ?? [];
    label = current?.label ?? label;
  } else {
    const section = primaryNav.find(
      (item) =>
        item.subsInPageOnly &&
        !item.hidden &&
        item.to &&
        isActivePath(pathname, item.to),
    );
    views = (section?.items ?? []).filter((sub) => sub.matchView !== undefined);
    tone = section?.tone ?? null;
    label = section?.label ?? label;
  }
  if (views.length >= 2) {
    switches.push({
      label: `${label} views`,
      tone,
      options: views.map((sub) => ({
        to: subNavLinkTo(sub),
        label: sub.label,
        icon: sub.icon,
        active: isSubNavItemActive(pathname, search, sub),
      })),
    });
  }
  return switches;
}

export function findActiveVariants(
  pathname: string,
): { variants: NavVariant[]; tone: NavTone | null } | null {
  for (const primary of primaryNav) {
    for (const item of primary.items ?? []) {
      if (
        item.variants?.some((variant) => isActivePath(pathname, variant.to))
      ) {
        // The switch takes its section's colour only when that section is in the menu.
        return {
          variants: item.variants,
          tone: primary.hidden ? null : (primary.tone ?? null),
        };
      }
    }
  }
  return null;
}

export function primaryLinkTo(item: NavPrimaryItem): string {
  return item.to ?? item.items?.[0]?.to ?? "/";
}
