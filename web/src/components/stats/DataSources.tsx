import { format, parseISO } from "date-fns";
import { ChevronRight } from "lucide-react";
import stats from "virtual:tn-stats";

import { lastX, monthLabel } from "@/components/stats/format";

const MOSPI = {
  name: "MoSPI eSankhyiki",
  url: "https://esankhyiki.mospi.gov.in/",
};

const RBI = {
  name: "Reserve Bank of India",
  url: "https://www.rbi.org.in/Scripts/AnnualPublications.aspx?head=State%20Finances%20:%20A%20Study%20of%20Budgets",
};

const DES = {
  name: "Tamil Nadu Department of Economics and Statistics",
  url: "https://des.tn.gov.in/node/346",
};

/** Every dataset on the page: who publishes it and the latest period we have. */
function dataSourceRows(): {
  dataset: string;
  publisher: { name: string; url: string };
  latest: string;
}[] {
  const rows = [
    {
      dataset: "State GDP and income per person (National Accounts)",
      publisher: MOSPI,
      latest: lastX(stats.nas.gsdp),
    },
    {
      dataset: "Consumer price inflation (CPI)",
      publisher: MOSPI,
      latest: monthLabel(lastX(stats.cpi.inflation)),
    },
    {
      dataset: "Jobs and unemployment (PLFS)",
      publisher: MOSPI,
      latest: lastX(stats.plfs.unemployment),
    },
    {
      dataset: "Factories and industrial output (ASI)",
      publisher: MOSPI,
      latest: lastX(stats.asi.factories),
    },
    {
      dataset: "Schools (UDISE+, via MoSPI)",
      publisher: MOSPI,
      latest: lastX(stats.schools.counts),
    },
    {
      dataset: "Colleges and universities (AISHE, via MoSPI)",
      publisher: MOSPI,
      latest: lastX(stats.higher.enrolment),
    },
    {
      dataset: "Household spending (HCES)",
      publisher: MOSPI,
      latest: stats.spending.year,
    },
    {
      dataset: "Health (NFHS, via MoSPI)",
      publisher: MOSPI,
      latest: stats.health.length ? "NFHS-5, 2019-21" : "",
    },
    {
      dataset: "Renewable power capacity (MNRE, via MoSPI)",
      publisher: MOSPI,
      latest: monthLabel(stats.energy.latestMonth),
    },
  ];
  if (stats.finance) {
    rows.push({
      dataset:
        "State budget, debt and spending (State Finances: A Study of Budgets)",
      publisher: RBI,
      latest: `${stats.finance.budgetYears.at(-1) ?? ""}, ${monthLabel(stats.finance.edition)} edition`,
    });
  }
  if (stats.districts) {
    rows.push({
      dataset: "District income estimates",
      publisher: DES,
      latest: `${stats.districts.year}${stats.districts.provisional ? " (provisional)" : ""}`,
    });
    if (stats.districts.inflationMonth) {
      rows.push({
        dataset: "District consumer price inflation",
        publisher: DES,
        latest: monthLabel(stats.districts.inflationMonth),
      });
    }
  }
  return rows.filter((r) => r.latest.trim() !== "");
}

export function DataSources() {
  const rows = dataSourceRows();
  return (
    <details className="group rounded-lg border border-border bg-card text-sm">
      <summary className="flex cursor-pointer select-none list-none items-center gap-1 px-4 py-3 font-medium text-foreground [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden
          className="size-4 transition-transform group-open:rotate-90"
        />
        Data sources and latest figures ({rows.length})
      </summary>
      <div className="overflow-x-auto px-4 pb-4">
        <table className="w-full text-left text-xs">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1.5 pr-4 font-medium">Dataset</th>
              <th className="py-1.5 pr-4 font-medium">Published by</th>
              <th className="py-1.5 font-medium">Latest figures</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.dataset} className="border-t border-border">
                <td className="py-1.5 pr-4 text-foreground">{r.dataset}</td>
                <td className="py-1.5 pr-4">
                  <a
                    className="underline hover:text-foreground"
                    href={r.publisher.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {r.publisher.name}
                  </a>
                </td>
                <td className="py-1.5 tabular-nums text-foreground">
                  {r.latest}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-muted-foreground">
          Figures are as published; recent years are often provisional estimates
          and get revised. The site checks for new figures on each sync
          {stats.fetchedAt
            ? `, last on ${format(parseISO(stats.fetchedAt), "d MMM yyyy")}`
            : ""}
          .
        </p>
      </div>
    </details>
  );
}
