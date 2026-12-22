import bundledSummary from "virtual:home-summary";

import { loadHomeSummary, type HomeSummary } from "@/lib/runtimeData";
import { createRuntimeStore } from "@/lib/runtimeStore";

/** Totals and latest items per feed for the home page: bundled, then data/home-summary.json. */
const store = createRuntimeStore<HomeSummary>(bundledSummary, loadHomeSummary);

export const useHomeSummary = store.use;
