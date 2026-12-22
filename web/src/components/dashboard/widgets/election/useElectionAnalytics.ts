import { useAsyncData } from "@/hooks/useAsyncData";
import {
  loadByeVsMayComparisons,
  loadMay2026DashboardAnalytics,
} from "@/lib/dashboardElectionWidgetData";

export function useMay2026Analytics() {
  return useAsyncData(() => loadMay2026DashboardAnalytics(), []);
}

export function useByeVsMayComparisons() {
  return useAsyncData(() => loadByeVsMayComparisons(), []);
}
