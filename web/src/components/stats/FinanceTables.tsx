import stats from "virtual:tn-stats";

import { inr, percent, shortYear } from "@/components/stats/format";

export type Finance = NonNullable<typeof stats.finance>;

export function BudgetTable({ finance }: { finance: Finance }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">
          Tamil Nadu budget totals by year, ₹ crore
        </caption>
        <thead>
          <tr className="border-b border-border text-left text-xs text-muted-foreground">
            <th scope="col" className="py-2 pr-3 font-medium">
              ₹ crore
            </th>
            {finance.budgetYears.map((y) => (
              <th
                key={y}
                scope="col"
                className="whitespace-nowrap px-3 py-2 text-right font-medium last:pr-0"
              >
                {shortYear(y)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {finance.budget.map((row) => (
            <tr
              key={row.label}
              className="border-b border-border/60 last:border-0"
            >
              <th
                scope="row"
                className="py-2 pr-3 text-left font-normal text-foreground"
              >
                {row.label}
              </th>
              {row.values.map((v, i) => (
                <td
                  key={finance.budgetYears[i]}
                  className="px-3 py-2 text-right tabular-nums text-foreground last:pr-0"
                >
                  {v === null ? "–" : inr.format(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function RatiosTable({ finance }: { finance: Finance }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">
          Tamil Nadu fiscal ratios compared with all states,{" "}
          {finance.ratiosYear}
        </caption>
        <thead>
          <tr className="border-b border-border text-left text-xs text-muted-foreground">
            <th scope="col" className="py-2 pr-3 font-medium">
              Per cent
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Tamil Nadu
            </th>
            <th scope="col" className="py-2 pl-3 text-right font-medium">
              All states
            </th>
          </tr>
        </thead>
        <tbody>
          {finance.ratios.map((r) => (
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
              <td className="px-3 py-2 text-right font-medium tabular-nums text-foreground">
                {r.tn === null ? "–" : percent(r.tn)}
              </td>
              <td className="py-2 pl-3 text-right tabular-nums text-muted-foreground">
                {r.all === null ? "–" : percent(r.all)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
