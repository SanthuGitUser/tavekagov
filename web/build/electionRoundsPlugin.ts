import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { Plugin } from "vite";

const ID = "virtual:election-rounds";
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** The round-wise result files, by election. */
export const ROUNDWISE_FILES = {
  may: "TN-Election-Results/manifests/tn_assembly_2026_roundwise.json",
  bye: "TN-Election-Results/manifests/tn_assembly_2026_bye_roundwise.json",
} as const;

type Result = { ac_number: number };

/**
 * `import { loadSeatRounds } from "virtual:election-rounds"`: one seat's round-wise
 * result. The build splits the round-wise files (11.5 MB for May) into a small JSON
 * asset per seat, so Election Results fetches only the seat being looked at and
 * uses the final-round file for everything else.
 */
export function electionRoundsPlugin(): Plugin {
  let isBuild = false;
  return {
    name: "election-rounds",
    configResolved(config) {
      isBuild = config.command === "build";
    },
    resolveId(id) {
      return id === ID ? `\0${ID}` : null;
    },
    load(id) {
      if (id !== `\0${ID}`) return null;
      if (!isBuild) {
        // Dev: fetch the whole file once through /@fs/ and pick the seat.
        const urls = Object.fromEntries(
          Object.entries(ROUNDWISE_FILES).map(([kind, rel]) => [
            kind,
            `/@fs/${path.join(REPO_ROOT, rel).split(path.sep).join("/").replace(/^\//, "")}`,
          ]),
        );
        return `const urls = ${JSON.stringify(urls)};
const files = {};
export async function loadSeatRounds(kind, ac) {
  if (!urls[kind]) return null;
  files[kind] ??= fetch(urls[kind]).then((r) => { if (!r.ok) throw new Error("Failed to load rounds (" + r.status + ")"); return r.json(); });
  const file = await files[kind].catch((error) => { delete files[kind]; throw error; });
  return (file.results ?? []).find((row) => row.ac_number === ac) ?? null;
}`;
      }
      const refs: Record<string, Record<number, string>> = {};
      for (const [kind, rel] of Object.entries(ROUNDWISE_FILES)) {
        const file = path.join(REPO_ROOT, rel);
        this.addWatchFile(file);
        const results = (JSON.parse(readFileSync(file, "utf-8")) as { results?: Result[] }).results ?? [];
        refs[kind] = {};
        for (const result of results) {
          refs[kind][result.ac_number] = this.emitFile({
            type: "asset",
            name: `rounds-${kind}-${String(result.ac_number).padStart(3, "0")}.json`,
            source: JSON.stringify(result),
          });
        }
      }
      const table = Object.entries(refs)
        .map(
          ([kind, byAc]) =>
            `${kind}: {${Object.entries(byAc)
              .map(([ac, ref]) => `${ac}: import.meta.ROLLUP_FILE_URL_${ref}`)
              .join(", ")}}`,
        )
        .join(",\n  ");
      return `const urls = {\n  ${table}\n};
export async function loadSeatRounds(kind, ac) {
  const url = urls[kind]?.[ac];
  if (!url) return null;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Failed to load rounds (" + response.status + ")");
  return response.json();
}`;
    },
  };
}
