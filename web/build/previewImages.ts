/**
 * Link-preview images (1200x630 PNG) for constituency, MLA, district and minister pages,
 * drawn as SVG and rendered with resvg at build time. See build/pagePreviews.ts.
 */
import { createRequire } from "node:module";
import path from "node:path";

import { Resvg } from "@resvg/resvg-js";

import { getPartyFillColor } from "../src/lib/partyColorUtils.ts";

export const IMAGE_WIDTH = 1200;
export const IMAGE_HEIGHT = 630;

const require = createRequire(import.meta.url);
const fontDir = path.dirname(require.resolve("@expo-google-fonts/inter/package.json"));
const FONT_FILES = [
  path.join(fontDir, "400Regular/Inter_400Regular.ttf"),
  path.join(fontDir, "600SemiBold/Inter_600SemiBold.ttf"),
  path.join(fontDir, "800ExtraBold/Inter_800ExtraBold.ttf"),
];

export type Stat = { label: string; value: string };

export type Card =
  | {
      kind: "seat";
      kicker: string;
      title: string;
      winner: string;
      party: string;
      margin: string;
      election: string;
    }
  | { kind: "district"; kicker: string; title: string; stats: Stat[] }
  | { kind: "minister"; kicker: string; title: string; subtitle: string; portfolios: string[]; photo?: string };

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Splits text into lines that fit `width` px at `size` px, adding "…" past `maxLines`.
 * Widths are estimated (Inter averages about 0.56em a character), which is close enough
 * for a preview card.
 */
export function wrap(text: string, width: number, size: number, maxLines: number, bold = false): string[] {
  const perLine = Math.max(4, Math.floor(width / (size * (bold ? 0.6 : 0.54))));
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (next.length <= perLine) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = word.length > perLine ? `${word.slice(0, perLine - 1)}…` : word;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1].replace(/[\s,.;:]+$/, "").slice(0, perLine - 1)}…`;
    return kept;
  }
  return lines;
}

function textLines(lines: string[], x: number, y: number, size: number, lineHeight: number, attrs: string): string {
  return lines
    .map((l, i) => `<text x="${x}" y="${y + i * lineHeight}" font-size="${size}" ${attrs}>${esc(l)}</text>`)
    .join("");
}

// A flat colour: gradients make the PNGs several times larger.
const BACKGROUND = `<rect width="${IMAGE_WIDTH}" height="${IMAGE_HEIGHT}" fill="#0f2a2e"/>`;

const FOOTER = `
  <rect x="0" y="${IMAGE_HEIGHT - 76}" width="${IMAGE_WIDTH}" height="76" fill="#0b1f24"/>
  <text x="80" y="${IMAGE_HEIGHT - 30}" font-size="28" font-weight="800" fill="#ffffff">TavekaGov</text>
  <text x="250" y="${IMAGE_HEIGHT - 30}" font-size="24" fill="#94a3b8">Tamil Nadu open data</text>`;

function kicker(text: string): string {
  return `<text x="80" y="110" font-size="26" font-weight="600" letter-spacing="3" fill="#5eead4">${esc(text.toUpperCase())}</text>`;
}

function seatSvg(c: Extract<Card, { kind: "seat" }>): string {
  const colour = getPartyFillColor(c.party);
  const title = wrap(c.title, 1040, 84, 1, true);
  const winner = wrap(c.winner, 820, 50, 1, true);
  const chipWidth = Math.max(90, c.party.length * 22 + 44);
  return `
    ${kicker(c.kicker)}
    ${textLines(title, 80, 200, 84, 90, 'font-weight="800" fill="#ffffff"')}
    <rect x="80" y="262" width="10" height="190" rx="5" fill="${colour}"/>
    <text x="116" y="300" font-size="26" fill="#94a3b8">${esc(c.election)} winner</text>
    ${textLines(winner, 116, 360, 50, 56, 'font-weight="600" fill="#ffffff"')}
    <rect x="116" y="388" width="${chipWidth}" height="50" rx="25" fill="${colour}"/>
    <text x="${116 + chipWidth / 2}" y="423" font-size="26" font-weight="600" fill="#ffffff" text-anchor="middle">${esc(c.party)}</text>
    <text x="${116 + chipWidth + 24}" y="423" font-size="32" font-weight="600" fill="#e2e8f0">${esc(c.margin)}</text>`;
}

function districtSvg(c: Extract<Card, { kind: "district" }>): string {
  const title = wrap(c.title, 1040, 96, 1, true);
  const stats = c.stats.slice(0, 4);
  const boxWidth = (IMAGE_WIDTH - 160 - (stats.length - 1) * 24) / Math.max(1, stats.length);
  const boxes = stats
    .map((s, i) => {
      const x = 80 + i * (boxWidth + 24);
      const label = wrap(s.label, boxWidth - 48, 24, 2);
      return `
        <rect x="${x}" y="270" width="${boxWidth}" height="210" rx="20" fill="#16393d" stroke="#2c5357"/>
        <text x="${x + 28}" y="360" font-size="${Math.min(58, Math.floor((boxWidth - 56) / (s.value.length * 0.62)))}" font-weight="800" fill="#ffffff">${esc(s.value)}</text>
        ${textLines(label, x + 28, 410, 24, 30, 'fill="#cbd5e1"')}`;
    })
    .join("");
  return `
    ${kicker(c.kicker)}
    ${textLines(title, 80, 210, 96, 100, 'font-weight="800" fill="#ffffff"')}
    ${boxes}`;
}

function ministerSvg(c: Extract<Card, { kind: "minister" }>): string {
  const left = c.photo ? 400 : 80;
  const width = IMAGE_WIDTH - left - 80;
  const title = wrap(c.title, width, 64, 2, true);
  const subtitleY = 190 + title.length * 72;
  const subtitle = wrap(c.subtitle, width, 30, 2);
  const listY = subtitleY + subtitle.length * 38 + 34;
  const room = Math.max(1, Math.floor((IMAGE_HEIGHT - 110 - listY) / 40));
  const shown = c.portfolios.length > room ? room - 1 : room;
  const items = c.portfolios.slice(0, Math.max(1, shown));
  const more = c.portfolios.length - items.length;
  const list =
    items
      .map(
        (p, i) => `<circle cx="${left + 8}" cy="${listY + i * 40 - 9}" r="5" fill="#5eead4"/>
        <text x="${left + 28}" y="${listY + i * 40}" font-size="26" fill="#e2e8f0">${esc(wrap(p, width - 30, 26, 1)[0])}</text>`,
      )
      .join("") +
    (more > 0
      ? `<text x="${left + 28}" y="${listY + items.length * 40}" font-size="26" fill="#94a3b8">and ${more} more portfolio${more === 1 ? "" : "s"}</text>`
      : "");
  const photo = c.photo
    ? `<clipPath id="ph"><rect x="80" y="90" width="270" height="360" rx="24"/></clipPath>
       <rect x="80" y="90" width="270" height="360" rx="24" fill="#16393d"/>
       <image href="${c.photo}" x="80" y="90" width="270" height="360" preserveAspectRatio="xMidYMin slice" clip-path="url(#ph)"/>`
    : "";
  return `
    ${photo}
    <text x="${left}" y="110" font-size="26" font-weight="600" letter-spacing="3" fill="#5eead4">${esc(c.kicker.toUpperCase())}</text>
    ${textLines(title, left, 190, 64, 72, 'font-weight="800" fill="#ffffff"')}
    ${textLines(subtitle, left, subtitleY, 30, 38, 'fill="#cbd5e1"')}
    ${list}`;
}

export function cardSvg(card: Card): string {
  const body = card.kind === "seat" ? seatSvg(card) : card.kind === "district" ? districtSvg(card) : ministerSvg(card);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${IMAGE_WIDTH}" height="${IMAGE_HEIGHT}" font-family="Inter">${BACKGROUND}${body}${FOOTER}</svg>`;
}

export function renderCard(card: Card): Buffer {
  const resvg = new Resvg(cardSvg(card), {
    font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: "Inter" },
    fitTo: { mode: "width", value: IMAGE_WIDTH },
  });
  return resvg.render().asPng();
}

/** An image URL as a data: URI for embedding, or undefined if it can't be fetched. */
export async function fetchPhoto(url: string | null | undefined, timeoutMs = 15_000): Promise<string | undefined> {
  if (!url) return undefined;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await fetch(encodeURI(url), { signal: AbortSignal.timeout(timeoutMs) });
      if (!res.ok) continue;
      const type = (res.headers.get("content-type") ?? "").split(";")[0];
      if (!/^image\/(jpeg|png)$/.test(type)) return undefined;
      return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
    } catch {
      /* try again */
    }
  }
  return undefined;
}

/** Runs `fn` over `items`, at most `limit` at a time, keeping their order. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}
