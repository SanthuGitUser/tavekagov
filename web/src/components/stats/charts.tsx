import { ChevronRight, Download } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

export type ChartPoint = { x: string; values: Record<string, number | null> };
export type ChartBar = { label: string; value: number };

/** Categorical slots 1-4 of the validated reference palette (light / dark steps). */
const SERIES_TONES = [
  { stroke: "stroke-[#257de0] dark:stroke-[#338ced]", fill: "fill-[#257de0] dark:fill-[#338ced]", bg: "bg-[#257de0] dark:bg-[#338ced]" },
  { stroke: "stroke-[#f47230] dark:stroke-[#e76624]", fill: "fill-[#f47230] dark:fill-[#e76624]", bg: "bg-[#f47230] dark:bg-[#e76624]" },
  { stroke: "stroke-[#00b894] dark:stroke-[#00a888]", fill: "fill-[#00b894] dark:fill-[#00a888]", bg: "bg-[#00b894] dark:bg-[#00a888]" },
  { stroke: "stroke-[#f2a600] dark:stroke-[#d28e05]", fill: "fill-[#f2a600] dark:fill-[#d28e05]", bg: "bg-[#f2a600] dark:bg-[#d28e05]" },
] as const;

export type Series = { key: string; label: string };

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

/** About four round-number ticks covering [min, max]. */
function niceTicks(min: number, max: number, count = 4): number[] {
  if (min === max) max = min + 1;
  const raw = (max - min) / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? raw;
  const start = Math.floor(min / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + step * 0.001; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  if (ticks.at(-1)! < max) ticks.push(ticks.at(-1)! + step);
  return ticks;
}

function Legend({ series }: { series: Series[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {series.map((s, i) => (
        <li key={s.key} className="flex items-center gap-1.5">
          <span aria-hidden className={cn("h-0.5 w-3.5 rounded-full", SERIES_TONES[i].bg)} />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

export type CsvTable = { name: string; head: string[]; rows: (string | number | null)[][] };

function csvCell(value: string | number | null): string {
  if (value === null) return "";
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "data";
}

/** Saves the table's raw numbers (not the formatted labels) as a CSV file. */
function downloadCsv({ name, head, rows }: CsvTable) {
  // BOM so Excel reads ₹ and other non-ASCII text as UTF-8.
  const text = "\ufeff" + [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug(name)}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function DataTable({ head, rows, csv }: { head: string[]; rows: ReactNode[][]; csv: CsvTable }) {
  return (
    <details className="group mt-2 text-xs">
      <summary className="flex cursor-pointer select-none list-none items-center gap-3 text-muted-foreground [&::-webkit-details-marker]:hidden">
        <span className="inline-flex items-center gap-0.5 hover:text-foreground">
          <ChevronRight aria-hidden className="size-3.5 transition-transform group-open:rotate-90" />
          Show data table
        </span>
        <button
          type="button"
          onClick={(event) => {
            event.preventDefault(); // don't toggle the table
            downloadCsv(csv);
          }}
          className="ml-auto inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium text-teal-700 hover:bg-teal-50 hover:text-teal-800 dark:text-teal-400 dark:hover:bg-teal-950/50"
          aria-label={`Download CSV: ${csv.name}`}
        >
          <Download aria-hidden className="size-3.5" />
          CSV
        </button>
      </summary>
      <div className="mt-2 max-h-64 overflow-auto rounded-md border border-border">
        <table className="w-full text-left tabular-nums">
          <thead className="sticky top-0 bg-muted">
            <tr>
              {head.map((h) => (
                <th key={h} className="px-2 py-1 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, i) => (
              <tr key={i} className="border-t border-border">
                {cells.map((c, j) => (
                  <td key={j} className="px-2 py-1">{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

type LineChartProps = {
  data: ChartPoint[];
  series: Series[];
  format: (v: number) => string;
  formatX?: (x: string) => string;
  /** Include zero on the y axis (for amounts); off for rates that sit far from zero. */
  zero?: boolean;
  height?: number;
  label: string;
  /** Unit of the values, for the CSV header, e.g. "₹ lakh crore" or "%". */
  unit?: string;
};

export function LineChart({ data, series, format, formatX = (x) => x, zero = true, height = 220, label, unit }: LineChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const clipId = useId();

  const ticks = useMemo(() => {
    const values = data.flatMap((d) => series.map((s) => d.values[s.key])).filter((v): v is number => v !== null);
    if (!values.length) return [0, 1];
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    return niceTicks(zero ? Math.min(0, lo) : lo, zero ? Math.max(0, hi) : hi);
  }, [data, series, zero]);

  // Room for the widest y label (about 6.5px per character at 11px).
  const labelWidth = Math.max(...ticks.map((t) => format(t).length)) * 6.5;
  const margin = { top: 8, right: 12, bottom: 24, left: Math.ceil(labelWidth + 12) };
  const innerW = Math.max(0, width - margin.left - margin.right);
  const innerH = height - margin.top - margin.bottom;

  const yMin = ticks[0];
  const yMax = ticks.at(-1)!;
  const x = (i: number) => (data.length < 2 ? innerW / 2 : (i / (data.length - 1)) * innerW);
  const y = (v: number) => innerH - ((v - yMin) / (yMax - yMin)) * innerH;

  const paths = series.map((s) => {
    let d = "";
    let pen = false;
    data.forEach((p, i) => {
      const v = p.values[s.key];
      if (v === null || v === undefined) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      pen = true;
    });
    return d;
  });

  // Show at most ~6 x labels, always including the last one.
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(innerW / 90))));
  const showLabel = (i: number) => i === data.length - 1 || (i % labelEvery === 0 && data.length - 1 - i >= labelEvery);

  const onPointer = (clientX: number, rect: DOMRect) => {
    if (data.length === 0 || innerW <= 0) return;
    const rel = (clientX - rect.left - margin.left) / innerW;
    setActive(Math.min(data.length - 1, Math.max(0, Math.round(rel * (data.length - 1)))));
  };

  const activePoint = active === null ? null : data[active];
  const tooltipLeft = active === null ? 0 : margin.left + x(active);

  return (
    <figure aria-label={label} className="space-y-2">
      <Legend series={series} />
      <div ref={ref} className="relative" style={{ height }}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={label}
            tabIndex={0}
            className="touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
            onPointerMove={(e) => onPointer(e.clientX, e.currentTarget.getBoundingClientRect())}
            onPointerLeave={() => setActive(null)}
            onBlur={() => setActive(null)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") setActive((a) => Math.min(data.length - 1, (a ?? -1) + 1));
              if (e.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? data.length) - 1));
            }}
          >
            <defs>
              <clipPath id={clipId}>
                <rect x={-2} y={-2} width={innerW + 4} height={innerH + 4} />
              </clipPath>
            </defs>
            <g transform={`translate(${margin.left},${margin.top})`}>
              {ticks.map((t) => (
                <g key={t} transform={`translate(0,${y(t)})`}>
                  <line x2={innerW} className={cn("stroke-border", t === 0 ? "opacity-100" : "opacity-60")} />
                  <text x={-8} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
                    {format(t)}
                  </text>
                </g>
              ))}
              {data.map((p, i) =>
                showLabel(i) ? (
                  <text
                    key={p.x}
                    x={x(i)}
                    y={innerH + 16}
                    textAnchor={i === data.length - 1 ? "end" : i === 0 ? "start" : "middle"}
                    className="fill-muted-foreground text-[11px]"
                  >
                    {formatX(p.x)}
                  </text>
                ) : null,
              )}
              <g clipPath={`url(#${clipId})`}>
                {paths.map((d, i) => (
                  <path key={series[i].key} d={d} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className={SERIES_TONES[i].stroke} />
                ))}
              </g>
              {activePoint && (
                <g>
                  <line x1={x(active!)} x2={x(active!)} y2={innerH} className="stroke-muted-foreground/60" strokeDasharray="3 3" />
                  {series.map((s, i) => {
                    const v = activePoint.values[s.key];
                    return v === null || v === undefined ? null : (
                      <circle key={s.key} cx={x(active!)} cy={y(v)} r={4} strokeWidth={2} className={cn(SERIES_TONES[i].fill, "stroke-card")} />
                    );
                  })}
                </g>
              )}
            </g>
          </svg>
        )}
        {activePoint && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 min-w-32 rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-card"
            style={
              tooltipLeft > width / 2
                ? { right: width - tooltipLeft + 10 }
                : { left: tooltipLeft + 10 }
            }
          >
            <div className="mb-1 font-medium text-foreground">{formatX(activePoint.x)}</div>
            {series.map((s, i) => {
              const v = activePoint.values[s.key];
              return (
                <div key={s.key} className="flex items-center gap-2">
                  {series.length > 1 && <span aria-hidden className={cn("h-0.5 w-3 rounded-full", SERIES_TONES[i].bg)} />}
                  <span className="font-semibold tabular-nums text-foreground">{v === null || v === undefined ? "–" : format(v)}</span>
                  {series.length > 1 && <span className="text-muted-foreground">{s.label}</span>}
                </div>
              );
            })}
          </div>
        )}
      </div>
      <DataTable
        head={["", ...series.map((s) => s.label)]}
        rows={[...data].reverse().map((p) => [formatX(p.x), ...series.map((s) => {
          const v = p.values[s.key];
          return v === null || v === undefined ? "–" : format(v);
        })])}
        csv={{
          name: label,
          head: ["Period", ...series.map((s) => (unit ? `${s.label} (${unit})` : s.label))],
          rows: data.map((p) => [p.x, ...series.map((s) => p.values[s.key] ?? null)]),
        }}
      />
    </figure>
  );
}

type BarListProps = { data: ChartBar[]; format: (v: number) => string; label: string; unit?: string };

/** Horizontal bars, largest first, with the value printed beside each bar. */
export function BarList({ data, format, label, unit }: BarListProps) {
  const max = Math.max(...data.map((d) => Math.abs(d.value)), 0) || 1;
  return (
    <figure aria-label={label}>
      <ul className="space-y-2.5">
        {data.map((d) => (
          <li key={d.label} className="text-xs" title={`${d.label}: ${format(d.value)}`}>
            <div className="mb-1 flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-foreground">{d.label}</span>
              <span className="shrink-0 font-semibold tabular-nums text-foreground">{format(d.value)}</span>
            </div>
            <div className="h-2 rounded-full bg-muted">
              <div
                className={cn("h-2 rounded-full", SERIES_TONES[0].bg)}
                style={{ width: `${Math.max(1, (Math.abs(d.value) / max) * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
      <DataTable
        head={["", "Value"]}
        rows={data.map((d) => [d.label, format(d.value)])}
        csv={{ name: label, head: ["Item", unit ? `Value (${unit})` : "Value"], rows: data.map((d) => [d.label, d.value]) }}
      />
    </figure>
  );
}
