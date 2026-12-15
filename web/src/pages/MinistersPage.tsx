import { Link } from "react-router-dom";
import { useMemo } from "react";

import { Card, CardContent } from "@/components/ui/card";
import { useGovernmentSearch } from "@/context/GovernmentSearchContext";
import { ministerDisplayName, ministerPath } from "@/lib/ministerPages";
import { tamilNaduMinistersFeed } from "@/lib/tamilNaduMinistersFeed";

/** The council of ministers (tn.gov.in), each linking to their page. */
export function MinistersPage() {
  const governmentSearch = useGovernmentSearch();
  const search = (governmentSearch?.search ?? "").trim().toLowerCase();

  const ministers = useMemo(
    () =>
      tamilNaduMinistersFeed.ministers.filter(
        (m) =>
          !search ||
          [m.name, m.designation, ...m.portfolios].join(" ").toLowerCase().includes(search),
      ),
    [search],
  );

  if (ministers.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-muted-foreground">No minister matches “{search}”.</CardContent>
      </Card>
    );
  }

  return (
    <ul className="grid gap-3 pb-6 sm:grid-cols-2 xl:grid-cols-3">
      {ministers.map((m) => (
        <li key={m.id}>
          <Link
            to={ministerPath(m)}
            viewTransition
            className="flex h-full gap-4 rounded-xl border border-border/70 bg-card p-4 shadow-card transition-shadow hover:shadow-card-hover"
          >
            {m.photo_url ? (
              <img
                src={m.photo_url}
                alt=""
                loading="lazy"
                className="h-20 w-16 shrink-0 rounded-lg border border-border object-cover object-top"
              />
            ) : null}
            <div className="min-w-0">
              <p className="font-semibold leading-tight text-foreground">{ministerDisplayName(m)}</p>
              <p className="mt-1 text-sm text-muted-foreground">{m.designation}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {m.portfolios.length} portfolio{m.portfolios.length === 1 ? "" : "s"}
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
