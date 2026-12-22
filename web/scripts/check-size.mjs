// Size budget for the built site: fails (exit 1) when dist/ grows past a limit.
// Run after `npm run build`: `npm run size`. Sizes are gzipped, as served.
// Raise a limit only on purpose, in the same change that needs it.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

const KB = 1024;
const BUDGETS = {
  // Everything index.html loads before the first page renders.
  initial: 150 * KB,
  // Any one JavaScript chunk (pages, feeds).
  jsChunk: 100 * KB,
  // All app JavaScript together, without the per-seat Form 20 chunks.
  jsTotal: 850 * KB,
  // One seat's Form 20 booth chunk (001-*.js ... 234-*.js); a page loads only its own.
  seatBooths: 30 * KB,
  css: 30 * KB,
  // Any one data file (JSON, GeoJSON). The map outline is the largest today.
  dataFile: 320 * KB,
  // One seat's round-wise result (see build/electionRoundsPlugin.ts).
  seatRounds: 25 * KB,
};

const dist = path.resolve(import.meta.dirname, "../dist");
const assets = path.join(dist, "assets");
const gz = (file) => gzipSync(readFileSync(file)).length;
const files = readdirSync(assets).map((name) => ({ name, size: gz(path.join(assets, name)) }));
const byName = new Map(files.map((f) => [f.name, f.size]));

const html = readFileSync(path.join(dist, "index.html"), "utf-8");
const initialNames = [...new Set([...html.matchAll(/assets\/([^"'?#]+\.(?:js|css))/g)].map((m) => m[1]))];
const initial = initialNames.reduce((sum, name) => sum + (byName.get(name) ?? 0), 0);

const isSeatBooths = (name) => /^\d{3}-[^.]+\.js$/.test(name);
const js = files.filter((f) => f.name.endsWith(".js") && !isSeatBooths(f.name));
const seatBooths = files.filter((f) => isSeatBooths(f.name));
const css = files.filter((f) => f.name.endsWith(".css"));
const seatRounds = files.filter((f) => f.name.startsWith("rounds-"));
// Data in assets/ and the nightly data at fixed names in data/ (build/runtimeData.ts).
const runtimeDir = path.join(dist, "data");
const runtime = readdirSync(runtimeDir).map((name) => ({ name: `data/${name}`, size: gz(path.join(runtimeDir, name)) }));
const data = [...files, ...runtime].filter((f) => /\.(json|geojson)$/.test(f.name) && !f.name.startsWith("rounds-"));
const largest = (list) => list.reduce((max, f) => (f.size > max.size ? f : max), { name: "-", size: 0 });

const checks = [
  ["Initial load (index.html)", initial, BUDGETS.initial, `${initialNames.length} files`],
  ["Largest JS chunk", largest(js).size, BUDGETS.jsChunk, largest(js).name],
  ["All app JS", js.reduce((s, f) => s + f.size, 0), BUDGETS.jsTotal, `${js.length} chunks`],
  ["Largest seat booths", largest(seatBooths).size, BUDGETS.seatBooths, `${seatBooths.length} seats, ${largest(seatBooths).name}`],
  ["Largest CSS", largest(css).size, BUDGETS.css, largest(css).name],
  ["Largest data file", largest(data).size, BUDGETS.dataFile, largest(data).name],
  ["Largest seat rounds", largest(seatRounds).size, BUDGETS.seatRounds, `${seatRounds.length} seats`],
];

const kb = (n) => `${(n / KB).toFixed(1)} KB`;
let failed = 0;
for (const [label, size, limit, note] of checks) {
  const over = size > limit;
  if (over) failed++;
  console.log(`${over ? "FAIL" : "ok  "}  ${label.padEnd(26)} ${kb(size).padStart(10)} / ${kb(limit).padStart(10)}  ${note}`);
}
if (failed) {
  console.error(`\n${failed} size budget(s) exceeded. Make the code smaller or lazy-load it; raise the limit in web/scripts/check-size.mjs only on purpose.`);
  process.exit(1);
}
