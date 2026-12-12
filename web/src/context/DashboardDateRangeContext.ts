import { createContext, useContext } from "react";

import type { NewsDateRange } from "@/components/news/NewsDatePicker";

export type DashboardDateRangePreset =
  "all" | "today" | "7d" | "30d" | "3m" | "6m" | "custom";

export type DashboardDateRangeState = {
  preset: DashboardDateRangePreset;
  setPreset: (preset: DashboardDateRangePreset) => void;
  customRange: NewsDateRange;
  setCustomRange: (range: NewsDateRange) => void;
  /** Effective ISO range for filtering (inclusive). `null` means "All". */
  effectiveRange: { from: string; to: string } | null;
};

/** Provided by DashboardDateRangeProvider (DashboardDateRangeProvider.tsx). */
export const DashboardDateRangeContext =
  createContext<DashboardDateRangeState | null>(null);

export function useDashboardDateRange(): DashboardDateRangeState | null {
  return useContext(DashboardDateRangeContext);
}
