/**
 * Data the site fetches while it runs, published at fixed URLs under `data/`
 * (for example `/tavekagov/data/dipr-daily.json`) instead of hashed asset names.
 *
 * Because the URLs never change, new data reaches readers without rebuilding the
 * app: the deploy workflow's data-only path reuses the last build and rewrites just
 * this folder (see `writeRuntimeData` below and .github/workflows/deploy-web.yml).
 * The browser revalidates each file (`cache: "no-cache"`), so a reader sees the
 * new data on their next page load.
 *
 * Only data the nightly sync changes lives here: the three daily publication feeds,
 * what is derived from them (home summary, search index, district mentions) and the
 * sync status. Everything else is still bundled at build time.
 *
 * Runs in Vite (`runtimeDataPlugin`) and under plain Node
 * (`node --experimental-strip-types build/runtimeData.ts <dist>`), so it must only
 * import Node built-ins and other files under build/ or src/ by relative path.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { Plugin } from "vite";

import { readPublicationFeeds } from "./dailyJsonBundlePlugin.ts";
import { districtMentionsData } from "./districtMentions.ts";
import { publicationSearchDocuments } from "./searchIndexPlugin.ts";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DAILY_FILE_RE = /^\d{4}-\d{2}-\d{2}\.json$/;

/** Folder of the published site that holds the files. */
export const RUNTIME_DATA_DIR = "data";

/** Daily feed folder (repo-relative) -> its merged file under data/. */
export const DAILY_FEED_FILES: Record<string, string> = {
  "TN-DIPR-Press-Release/Response-JSON": "dipr-daily.json",
  "TN-GOV-Press-Release/Response-JSON": "gov-daily.json",
  "TN-DVAC-Press-Release/Response-JSON": "dvac-daily.json",
};

const SYNC_FILES: Record<string, string> = {
  "last-sync.json": "Sync-Config/last-sync.json",
  "data-version.json": "Sync-Config/data-version.json",
};

/** Every YYYY-MM-DD.json of a folder, keyed by repo-relative path. */
function mergeDaily(folder: string, watch: (file: string) => void): Record<string, unknown> {
  const dir = path.join(REPO_ROOT, folder);
  const merged: Record<string, unknown> = {};
  for (const name of readdirSync(dir).filter((n) => DAILY_FILE_RE.test(n)).sort()) {
    const file = path.join(dir, name);
    watch(file);
    merged[`${folder}/${name}`] = JSON.parse(readFileSync(file, "utf-8"));
  }
  return merged;
}

function readRepoJson(relative: string, watch: (file: string) => void): unknown {
  const file = path.join(REPO_ROOT, relative);
  watch(file);
  return JSON.parse(readFileSync(file, "utf-8"));
}

/** File name under data/ -> its JSON text. */
export function runtimeDataFiles(watch: (file: string) => void = () => {}): Record<string, string> {
  const files: Record<string, string> = {};
  for (const [folder, name] of Object.entries(DAILY_FEED_FILES)) {
    files[name] = JSON.stringify(mergeDaily(folder, watch));
  }
  const { dipr, gov, dvac } = readPublicationFeeds(watch);
  files["home-summary.json"] = JSON.stringify({ dipr: dipr.summary, gov: gov.summary, dvac: dvac.summary });
  files["search-index.json"] = JSON.stringify(
    publicationSearchDocuments({ dipr: dipr.all, gov: gov.all, dvac: dvac.all }),
  );
  files["district-mentions.json"] = JSON.stringify(districtMentionsData(watch));
  for (const [name, source] of Object.entries(SYNC_FILES)) {
    files[name] = JSON.stringify(readRepoJson(source, watch));
  }
  return files;
}

/** Writes every file into `<siteDir>/data/`. Returns the names written. */
export function writeRuntimeData(siteDir: string): string[] {
  const dir = path.join(siteDir, RUNTIME_DATA_DIR);
  mkdirSync(dir, { recursive: true });
  const files = runtimeDataFiles();
  for (const [name, json] of Object.entries(files)) {
    writeFileSync(path.join(dir, name), json);
  }
  return Object.keys(files);
}

const MODULE_ID = "virtual:runtime-data";

/**
 * `import { fetchRuntimeData } from "virtual:runtime-data"`. In a build it fetches
 * `<base>data/<name>`, revalidating with the server each time, and the files are
 * written into the output. On the dev server and in tests the same data is inlined,
 * so neither needs a built data/ folder.
 */
export function runtimeDataPlugin(): Plugin {
  let isBuild = false;
  return {
    name: "runtime-data",
    configResolved(config) {
      isBuild = config.command === "build";
    },
    resolveId(id) {
      return id === MODULE_ID ? `\0${MODULE_ID}` : null;
    },
    load(id) {
      if (id !== `\0${MODULE_ID}`) return null;
      if (isBuild) {
        return `const base = import.meta.env.BASE_URL + ${JSON.stringify(`${RUNTIME_DATA_DIR}/`)};
export async function fetchRuntimeData(name) {
  const response = await fetch(base + name, { cache: "no-cache" });
  if (!response.ok) throw new Error("Failed to load " + name + " (" + response.status + ")");
  return response.json();
}`;
      }
      const files = runtimeDataFiles((file) => this.addWatchFile(file));
      return `const files = ${JSON.stringify(files)};
export async function fetchRuntimeData(name) {
  if (!(name in files)) throw new Error("Unknown data file " + name);
  return JSON.parse(files[name]);
}`;
    },
    generateBundle() {
      if (!isBuild) return;
      for (const [name, json] of Object.entries(runtimeDataFiles())) {
        this.emitFile({ type: "asset", fileName: `${RUNTIME_DATA_DIR}/${name}`, source: json });
      }
    },
  };
}

// `node --experimental-strip-types build/runtimeData.ts <site dir>`
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const siteDir = process.argv[2];
  if (!siteDir) {
    console.error("usage: node --experimental-strip-types build/runtimeData.ts <site dir>");
    process.exit(2);
  }
  const written = writeRuntimeData(path.resolve(siteDir));
  console.log(`Wrote ${written.length} files to ${path.join(siteDir, RUNTIME_DATA_DIR)}: ${written.join(", ")}`);
}
