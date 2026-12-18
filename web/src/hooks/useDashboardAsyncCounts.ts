import { useEffect, useState } from "react";

import { loadTVKManifestoFeed } from "@/lib/tvkManifestoFeed";

/** TVK manifesto section count for the dashboard, loaded in the background. */
export function useDashboardAsyncCounts() {
  const [tvkSectionCount, setTvkSectionCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadTVKManifestoFeed()
      .then((feed) => {
        if (!cancelled) setTvkSectionCount(feed.sectionCount);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { tvkSectionCount, loading };
}
