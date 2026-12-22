// The headline figures at the top of TN in Numbers. Each opens its tab.
import {
  Baby,
  BriefcaseBusiness,
  Coins,
  Factory,
  GraduationCap,
  IndianRupee,
  Landmark,
  MapPin,
  Percent,
  ShoppingCart,
  Sun,
  TrendingUp,
  UserRound,
  Wallet,
} from "lucide-react";
import stats from "virtual:tn-stats";

import {
  dec1,
  inr,
  lakhCrore,
  last,
  monthLabel,
  percent,
  rupees,
} from "@/components/stats/format";
import type { Tile } from "@/components/stats/StatsLayout";
import { budget } from "@/lib/budget";

export function headlineTiles(): Tile[] {
  const { nas, cpi, plfs, asi, schools, spending, health, energy, finance, districts } = stats;
  const gsdp = last(nas.gsdp);
  const growth = last(nas.growth);
  const perCapita = last(nas.perCapita);
  const inflation = last(cpi.inflation);
  const latestInflation =
    inflation?.values.base2024 ?? inflation?.values.base2012 ?? null;
  const factories = last(asi.factories);

  const tiles: Tile[] = [
    {
      label: "State GDP (GSDP)",
      icon: IndianRupee,
      tab: "economy",
      value:
        gsdp?.values.current != null ? lakhCrore(gsdp.values.current) : "–",
      note: `${gsdp?.x ?? ""}, current prices`,
    },
    {
      label: "GSDP growth",
      icon: TrendingUp,
      tab: "economy",
      value:
        growth?.values.constant != null ? percent(growth.values.constant) : "–",
      note: `${growth?.x ?? ""}, real (constant prices)`,
    },
    {
      label: "Income per person",
      icon: UserRound,
      tab: "economy",
      value:
        perCapita?.values.current != null
          ? rupees(perCapita.values.current)
          : "–",
      note: `${perCapita?.x ?? ""}, per-capita NSDP`,
    },
    {
      label: "Inflation",
      icon: ShoppingCart,
      tab: "prices",
      value: latestInflation != null ? percent(latestInflation) : "–",
      note: `${inflation ? monthLabel(inflation.x) : ""}, consumer prices`,
    },
    {
      label: "Unemployment",
      icon: BriefcaseBusiness,
      tab: "jobs",
      value:
        plfs.latestCalendar.unemployment != null
          ? percent(plfs.latestCalendar.unemployment)
          : "–",
      note: `${plfs.latestCalendar.year}, age 15+`,
    },
    {
      label: "Factories",
      icon: Factory,
      tab: "industries",
      value:
        factories?.values.value != null
          ? inr.format(factories.values.value)
          : "–",
      note: `${factories?.x ?? ""}, registered factories`,
    },
  ];
  const debt = finance ? last(finance.debt) : undefined;
  const debtGsdp = finance ? last(finance.debtGsdp) : undefined;
  if (finance) {
    tiles.splice(
      3,
      0,
      {
        label: "State debt",
        icon: Landmark,
        value: debt?.values.tn != null ? lakhCrore(debt.values.tn) : "–",
        note: `March ${debt?.x ?? ""}, outstanding liabilities`,
        tab: "finance",
      },
      {
        label: "Debt to GSDP",
        icon: Percent,
        value: debtGsdp?.values.tn != null ? percent(debtGsdp.values.tn) : "–",
        note: `March ${debtGsdp?.x ?? ""}; all states ${debtGsdp?.values.all != null ? percent(debtGsdp.values.all) : "–"}`,
        tab: "finance",
      },
    );
  }
  tiles.splice(tiles.findIndex((t) => t.tab === "prices"), 0, {
    label: "State budget",
    icon: Wallet,
    value: lakhCrore(budget.total_spending / 1e5),
    note: `${budget.year}, planned spending`,
    tab: "budget",
  });
  const imr = health.find((h) => h.label.startsWith("Infant deaths"));
  const secondaryDropout = schools.dropout.find((d) =>
    d.label.startsWith("Secondary"),
  );
  tiles.push(
    {
      label: "Students in school",
      icon: GraduationCap,
      value:
        last(schools.counts)?.values.students != null
          ? `${dec1.format(last(schools.counts)!.values.students!)} lakh`
          : "–",
      note: `${last(schools.counts)?.x ?? ""}${secondaryDropout ? `; secondary dropout ${percent(secondaryDropout.value)}` : ""}`,
      tab: "education",
    },
    {
      label: "Spending per person",
      icon: Coins,
      value:
        spending.mpce.urban != null ? `${rupees(spending.mpce.urban)}` : "–",
      note: `a month, urban; rural ${spending.mpce.rural != null ? rupees(spending.mpce.rural) : "–"} (${spending.year})`,
      tab: "spending",
    },
    {
      label: "Infant deaths",
      icon: Baby,
      value: imr?.nfhs5 != null ? dec1.format(imr.nfhs5) : "–",
      note: "per 1,000 births, 2019-21",
      tab: "health",
    },
    {
      label: "Renewable capacity",
      icon: Sun,
      value: energy.total != null ? `${dec1.format(energy.total)} GW` : "–",
      note: `${energy.latestMonth ? monthLabel(energy.latestMonth) : ""}, excluding large hydro`,
      tab: "energy",
    },
  );

  if (districts) {
    const byIncome = districts.rows
      .filter((r) => r.perCapita !== null)
      .sort((a, b) => b.perCapita! - a.perCapita!);
    const top = byIncome[0];
    const bottom = byIncome.at(-1);
    if (top && bottom)
      tiles.splice(3, 0, {
        label: "District incomes",
        icon: MapPin,
        value: rupees(top.perCapita!),
        note: `per person in ${top.district}; ${bottom.district} ${rupees(bottom.perCapita!)} (${districts.year})`,
        tab: "districts",
      });
  }
  return tiles;
}
