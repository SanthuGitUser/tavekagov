import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  History,
  Info,
  Moon,
  Search,
  Sun,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useTheme } from "@/context/ThemeContext";
import { t } from "@/i18n/messages";
import { prefetchRoute } from "@/lib/routePrefetch";
import { isPausedPath } from "@/lib/pausedSections";
import { OPEN_COMMAND_PALETTE_EVENT } from "@/lib/commandPalette";
import {
  type NavItem,
  type NavPrimaryItem,
  NAV_TONES,
  primaryNav,
  resolvePrimaryId,
  isSubNavItemActive,
  subNavLinkTo,
  resolveSubItems,
  primaryLinkTo,
} from "@/lib/navConfig";
import { cn } from "@/lib/utils";

// Loaded on first open: it pulls in the search index and its data.
const CommandPalette = lazy(() => import("@/components/layout/CommandPalette"));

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
            to="/data-freshness"
            className={cn(iconLinkClass, "w-8 justify-center px-0", location.pathname === "/data-freshness" && "bg-muted text-foreground")}
            aria-label="Data freshness: when each source was last updated"
            title="Data freshness"
            onMouseEnter={() => prefetchRoute("/data-freshness")}
          >
            <History className="h-4 w-4" />
          </Link>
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
