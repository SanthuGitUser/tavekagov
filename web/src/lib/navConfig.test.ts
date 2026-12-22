import { describe, expect, it } from "vitest";

import {
  isActivePath,
  isSubNavItemActive,
  itemPaths,
  primaryNav,
  resolvePrimaryId,
  resolveSubItems,
  subNavLinkTo,
} from "@/lib/navConfig";
import { isPausedPath, PAUSED_PATHS } from "@/lib/pausedSections";

describe("paused sections", () => {
  it.each(["/tvk-manifesto", "/tvk-manifesto/", "/government-orders/123", "/dashboard"])("%s is paused", (path) => {
    expect(isPausedPath(path)).toBe(true);
  });

  it.each(["/", "/press-releases", "/districts/madurai", "/tvk"])("%s is not paused", (path) => {
    expect(isPausedPath(path)).toBe(false);
  });

  it("keeps paused pages out of every menu", () => {
    for (const item of primaryNav) {
      for (const sub of resolveSubItems(item.to ?? "/", item.id)) {
        expect(isPausedPath(sub.to.split("?")[0] ?? sub.to), `${item.id} -> ${sub.to}`).toBe(false);
      }
    }
  });

  it("lists each paused path once", () => {
    expect(new Set(PAUSED_PATHS).size).toBe(PAUSED_PATHS.length);
  });
});

describe("navigation", () => {
  it("matches a path and the pages under it, not a longer name", () => {
    expect(isActivePath("/districts/madurai", "/districts")).toBe(true);
    expect(isActivePath("/districts", "/districts")).toBe(true);
    expect(isActivePath("/districts-old", "/districts")).toBe(false);
  });

  it("opens the right menu section for a page", () => {
    const news = primaryNav.find((item) =>
      item.items?.some((sub) => itemPaths(sub).includes("/press-releases")),
    );
    expect(news).toBeDefined();
    expect(resolvePrimaryId("/press-releases")).toBe(news!.id);
    expect(resolvePrimaryId("/districts/madurai")).not.toBe(news!.id);
    expect(resolvePrimaryId("/no-such-page")).toBeNull();
  });

  it("links and highlights view tabs by query string", () => {
    const sub = { to: "/dvac-press-releases", label: "Tracker", matchView: "tracker" };
    expect(subNavLinkTo(sub)).toBe("/dvac-press-releases?view=tracker");
    expect(isSubNavItemActive("/dvac-press-releases", "?view=tracker", sub)).toBe(true);
    expect(isSubNavItemActive("/dvac-press-releases", "", sub)).toBe(false);
    expect(subNavLinkTo({ ...sub, matchView: "all" })).toBe("/dvac-press-releases");
  });
});
