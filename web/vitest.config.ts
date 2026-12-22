import { defineConfig } from "vitest/config";
import path from "node:path";

import { homeSummaryPlugin } from "./build/dailyJsonBundlePlugin.ts";
import { tnStatsPlugin } from "./build/tnStatsPlugin.ts";
import { electionRoundsPlugin } from "./build/electionRoundsPlugin.ts";
import { runtimeDataPlugin } from "./build/runtimeData.ts";

export default defineConfig({
  plugins: [runtimeDataPlugin(), homeSummaryPlugin(), tnStatsPlugin(), electionRoundsPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./src/test/setup.ts"],
  },
});
