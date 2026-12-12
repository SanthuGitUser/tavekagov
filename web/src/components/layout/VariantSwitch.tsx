import { Link, useLocation } from "react-router-dom";

import { findSectionSwitch, NAV_TONES } from "@/components/layout/TopNav";
import { segmentedGroupClass, segmentedItemClass } from "@/lib/navStyles";
import { prefetchRoute } from "@/lib/routePrefetch";
import { cn } from "@/lib/utils";

/**
 * Switch between pages that share one section tab (e.g. Profiles | Constituencies | MLAs).
 * Uses the section's colour and the menu's rounded pills, so it reads as part of that tab.
 */
export function VariantSwitch() {
  const { pathname, search } = useLocation();
  const found = findSectionSwitch(pathname, search);
  if (!found) return null;
  const tone = found.tone ? NAV_TONES[found.tone] : null;

  return (
    <nav
      className={
        tone
          ? cn(
              "inline-flex max-w-full shrink-0 items-center gap-0.5 overflow-x-auto rounded-full p-0.5 ring-1 ring-inset",
              tone.group,
            )
          : segmentedGroupClass
      }
      aria-label={found.label}
    >
      {found.options.map((variant) => {
        const active = variant.active;
        const Icon = variant.icon;
        return (
          <Link
            key={variant.to}
            to={variant.to}
            onMouseEnter={() => prefetchRoute(variant.to)}
            onFocus={() => prefetchRoute(variant.to)}
            className={
              tone
                ? cn(
                    "inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-medium transition-colors",
                    active ? tone.pillActive : tone.pill,
                  )
                : segmentedItemClass(active)
            }
            aria-current={active ? "page" : undefined}
          >
            {Icon ? (
              <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />
            ) : null}
            {variant.label}
          </Link>
        );
      })}
    </nav>
  );
}
