import { Wallet } from "lucide-react";
import { Link } from "react-router-dom";

import { SectionCard } from "@/components/seats/SeatCards";
import { budget } from "@/lib/budget";
import { ministerBudget } from "@/lib/ministerBudget";
import { ministerDisplayName, ministerPath } from "@/lib/ministerPages";
import type { TnMinister } from "@/types/models";

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const crore = (v: number) => `₹${inr.format(v)} cr`;
const linkClass = "text-teal-700 hover:underline dark:text-teal-400";

/** This year's budget for the departments a minister is in charge of. */
export function MinisterBudgetCard({ minister }: { minister: TnMinister }) {
  const { own, shared, total } = ministerBudget(minister);
  if (own.length + shared.length === 0) return null;
  return (
    <SectionCard
      icon={Wallet}
      title={`Budget, ${budget.year}`}
      note="What the Assembly approved for the departments in this minister's portfolios. These are plans, not money spent."
    >
      <dl className="divide-y divide-border text-sm">
        {own.map((d) => (
          <div key={d.demand} className="flex items-baseline justify-between gap-4 py-1.5">
            <dt>{d.name}</dt>
            <dd className="shrink-0 tabular-nums">{crore(d.total)}</dd>
          </div>
        ))}
        {own.length > 1 ? (
          <div className="flex items-baseline justify-between gap-4 py-1.5 font-semibold">
            <dt>Total</dt>
            <dd className="shrink-0 tabular-nums">{crore(total)}</dd>
          </div>
        ) : null}
      </dl>
      {shared.length > 0 ? (
        <div className={own.length > 0 ? "mt-4" : undefined}>
          <h3 className="text-xs font-medium text-muted-foreground">
            Shared with other ministers{own.length > 0 ? " (not in the figures above)" : ""}
          </h3>
          <dl className="mt-1 divide-y divide-border text-sm">
            {shared.map((d) => (
              <div key={d.demand} className="flex items-baseline justify-between gap-4 py-1.5">
                <dt>
                  {d.name}
                  <span className="block text-xs text-muted-foreground">
                    with{" "}
                    {d.sharedWith.map((m, i) => (
                      <span key={m.id}>
                        {i > 0 ? ", " : ""}
                        <Link to={ministerPath(m)} className={linkClass}>
                          {ministerDisplayName(m)}
                        </Link>
                      </span>
                    ))}
                  </span>
                </dt>
                <dd className="shrink-0 tabular-nums">{crore(d.total)}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
      <p className="mt-3 text-xs text-muted-foreground">
        Matched by us from portfolio names, not an official list.{" "}
        <Link to="/stats?tab=budget" className={linkClass}>
          Full state budget →
        </Link>
      </p>
    </SectionCard>
  );
}
