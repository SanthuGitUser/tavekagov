/**
 * Sections that are temporarily paused: hidden from the menu, removed from
 * search, and redirected to the home page if opened by link.
 *
 * Their data is also not refreshed by scripts/sync-all.ps1 (see its
 * "Paused sections" block). To bring a section back, remove its paths here
 * and run the sync with -IncludePaused.
 */
export const PAUSED_PATHS: readonly string[] = [
  "/dashboard",
  "/news",
  // Government administration
  "/government",
  "/ministers",
  "/departments",
  "/districts",
  "/constituencies",
  "/mla",
  "/tvk-manifesto",
  // Publications sub-tabs
  "/finance-notifications",
  "/government-orders",
  "/transfers-postings",
  "/govt-schemes",
  "/magazine",
];

export function isPausedPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  return PAUSED_PATHS.some((paused) => path === paused || path.startsWith(`${paused}/`));
}
