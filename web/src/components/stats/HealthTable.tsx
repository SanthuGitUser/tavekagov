import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import stats from "virtual:tn-stats";

import { dec1 } from "@/components/stats/format";

type HealthRow = (typeof stats.health)[number];

/** NFHS-4 vs NFHS-5 as a table: two survey rounds are a before/after, not a time series. */
export function HealthTable({ rows }: { rows: HealthRow[] }) {
  const fmt = (v: number | null, unit: string) =>
    v === null ? "–" : `${dec1.format(v)}${unit}`;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">
          Tamil Nadu health indicators, NFHS-4 (2015-16) and NFHS-5 (2019-21)
        </caption>
        <thead>
          <tr className="border-b border-border text-left text-xs text-muted-foreground">
            <th scope="col" className="py-2 pr-3 font-medium">
              Indicator
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              2015-16
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              2019-21
            </th>
            <th scope="col" className="py-2 pl-3 text-right font-medium">
              Change
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const change =
              r.nfhs4 !== null && r.nfhs5 !== null ? r.nfhs5 - r.nfhs4 : null;
            const better =
              change === null || Math.abs(change) < 0.05
                ? null
                : change < 0 === r.lowerIsBetter;
            const Arrow =
              change !== null && change < 0 ? ArrowDownRight : ArrowUpRight;
            return (
              <tr
                key={r.label}
                className="border-b border-border/60 last:border-0"
              >
                <th
                  scope="row"
                  className="py-2 pr-3 text-left font-normal text-foreground"
                >
                  {r.label}
                </th>
                <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                  {fmt(r.nfhs4, r.unit)}
                </td>
                <td className="px-3 py-2 text-right font-medium tabular-nums text-foreground">
                  {fmt(r.nfhs5, r.unit)}
                </td>
                <td className="whitespace-nowrap py-2 pl-3 text-right tabular-nums">
                  {change === null ? (
                    "–"
                  ) : (
                    <span
                      className={
                        better === null
                          ? "text-muted-foreground"
                          : better
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-red-700 dark:text-red-400"
                      }
                    >
                      {better !== null && (
                        <Arrow
                          aria-hidden
                          className="mr-0.5 inline size-3.5 align-[-2px]"
                        />
                      )}
                      {change > 0 ? "+" : ""}
                      {dec1.format(change)}
                      <span className="sr-only">
                        {better === null ? "" : better ? ", better" : ", worse"}
                      </span>
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
