import { useCallback, useMemo, useState, type ReactNode } from "react";

import type { NewsDateRange } from "@/components/news/NewsDatePicker";
import { NewsSearchContext } from "@/context/NewsSearchContext";
import { getLatestNewsDate } from "@/lib/tamilNaduNewsFeed";

const initialDate = getLatestNewsDate();

export function NewsSearchProvider({ children }: { children: ReactNode }) {
  const [search, setSearch] = useState("");
  const [filterDateRange, setFilterDateRange] = useState<NewsDateRange>({
    from: initialDate,
    to: initialDate,
  });
  const [filteredCount, setFilteredCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);

  const setArticleCounts = useCallback((filtered: number, total: number) => {
    setFilteredCount((current) => (current === filtered ? current : filtered));
    setTotalCount((current) => (current === total ? current : total));
  }, []);

  const value = useMemo(
    () => ({
      search,
      setSearch,
      filterDateRange,
      setFilterDateRange,
      filteredCount,
      totalCount,
      setArticleCounts,
    }),
    [search, filterDateRange, filteredCount, totalCount, setArticleCounts],
  );

  return (
    <NewsSearchContext.Provider value={value}>
      {children}
    </NewsSearchContext.Provider>
  );
}
