import { createContext, useContext } from "react";

import type { NewsDateRange } from "@/components/news/NewsDatePicker";

export type NewsSearchContextValue = {
  search: string;
  setSearch: (value: string) => void;
  filterDateRange: NewsDateRange;
  setFilterDateRange: (value: NewsDateRange) => void;
  filteredCount: number;
  totalCount: number;
  setArticleCounts: (filtered: number, total: number) => void;
};

/** Provided by NewsSearchProvider (NewsSearchProvider.tsx). */
export const NewsSearchContext = createContext<NewsSearchContextValue | null>(
  null,
);

export function useNewsSearch() {
  return useContext(NewsSearchContext);
}
