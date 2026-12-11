import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * Keeps a page's view mode in step with the `?view=` query parameter, so the
 * top menu's sub-tabs (Calendar / Department / Minister) can link to each view.
 * A missing or unknown value selects the first view.
 */
export function useViewModeFromUrl<V extends string>(
  views: readonly V[],
  setViewMode: ((view: V) => void) | undefined,
): void {
  const [params] = useSearchParams();
  const raw = params.get("view");
  const view = (views as readonly string[]).includes(raw ?? "") ? (raw as V) : views[0];

  useEffect(() => {
    if (view !== undefined) setViewMode?.(view);
  }, [view, setViewMode]);
}
