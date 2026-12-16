import { Link } from "react-router-dom";
import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";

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
        <MinisterCard key={m.id} minister={m} />
      ))}
    </ul>
  );
}

type Minister = (typeof tamilNaduMinistersFeed.ministers)[number];

/** A minister's card: the card opens their page; the portfolio count lists their portfolios. */
function MinisterCard({ minister: m }: { minister: Minister }) {
  const [open, setOpen] = useState(false);
  const count = m.portfolios.length;
  const listId = `portfolios-${m.id}`;
  return (
    <li className="relative flex h-full gap-4 rounded-xl border border-border/70 bg-card p-4 shadow-card transition-shadow hover:shadow-card-hover">
      {m.photo_url ? (
        <img
          src={m.photo_url}
          alt=""
          loading="lazy"
          className="h-20 w-16 shrink-0 rounded-lg border border-border object-cover object-top"
        />
      ) : null}
      <div className="min-w-0">
        <Link
          to={ministerPath(m)}
          viewTransition
          className="font-semibold leading-tight text-foreground after:absolute after:inset-0 after:rounded-xl after:content-['']"
        >
          {ministerDisplayName(m)}
        </Link>
        <p className="mt-1 text-sm text-muted-foreground">{m.designation}</p>
        {count > 0 ? (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls={listId}
            className="relative z-10 mt-1 inline-flex items-center gap-1 rounded text-xs font-medium text-primary hover:underline"
          >
            {count} portfolio{count === 1 ? "" : "s"}
            <ChevronDown aria-hidden className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
        ) : (
          <p className="mt-1 text-xs text-muted-foreground">No portfolios listed</p>
        )}
        {open ? (
          <ul id={listId} className="relative z-10 mt-2 list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">
            {m.portfolios.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </li>
  );
}
