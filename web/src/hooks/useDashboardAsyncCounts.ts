import { useEffect, useState } from "react";

import { fetchNewsArticleCountForRange } from "@/lib/dashboardWidgetData";
import { loadTVKManifestoFeed } from "@/lib/tvkManifestoFeed";

type DateRange = { from: string; to: string } | null;

/** News article and TVK manifesto section counts for the dashboard, loaded in the background. */
export function useDashboardAsyncCounts(dateRange: DateRange) {
  const [newsCount, setNewsCount] = useState<number | null>(null);
  const [tvkSectionCount, setTvkSectionCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    Promise.all([
      fetchNewsArticleCountForRange(dateRange),
      loadTVKManifestoFeed().then((feed) => feed.sectionCount),
    ])
      .then(([news, tvkSections]) => {
        if (cancelled) return;
        setNewsCount(news);
        setTvkSectionCount(tvkSections);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [dateRange?.from, dateRange?.to]);

  return { newsCount, tvkSectionCount, loading };
}
