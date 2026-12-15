import { defineConfig } from "vitest/config";
import path from "node:path";

import { dailyJsonBundlePlugin, homeSummaryPlugin } from "./build/dailyJsonBundlePlugin.ts";
import { districtMentionsPlugin } from "./build/districtMentions.ts";
import { tnStatsPlugin } from "./build/tnStatsPlugin.ts";
import { searchIndexPlugin } from "./build/searchIndexPlugin.ts";

export default defineConfig({
  plugins: [dailyJsonBundlePlugin(), homeSummaryPlugin(), districtMentionsPlugin(), tnStatsPlugin(), searchIndexPlugin()],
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
