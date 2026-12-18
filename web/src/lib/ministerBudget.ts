/**
 * Links the state budget's demands to ministers through their portfolio names.
 * Portfolios change with reshuffles, so the link is by wording, not by minister.
 */
import { budget } from "@/lib/budget";
import { tamilNaduMinistersFeed } from "@/lib/tamilNaduMinistersFeed";
import type { TnMinister } from "@/types/models";

/**
 * Demand number -> the portfolios it pays for. More than one pattern means the demand
 * covers separate portfolios, judged from the offices listed in its demand book. Left out:
 * 2 (Governor and Council of Ministers) and debt charges, which belong to no one portfolio.
 */
export const DEMAND_PORTFOLIOS: Record<number, RegExp[]> = {
  1: [/legislative assembly/i],
  3: [/\bcourts\b/i],
  4: [/adi dravidar/i],
  5: [/^agriculture/i],
  6: [/animal husbandry/i],
  7: [/fisheries/i],
  8: [/dairy/i],
  9: [/backward classes/i, /minorities/i],
  10: [/commercial taxes/i],
  11: [/registration and stamp/i],
  12: [/^co-operation/i],
  13: [/civil supplies/i],
  14: [/electricity/i],
  15: [/^environment/i],
  16: [/^finance/i],
  17: [/handlooms/i],
  18: [/khadi/i],
  19: [/^health/i],
  20: [/higher education/i],
  21: [/highways/i],
  22: [/^police/i],
  23: [/^home$/i],
  24: [/prisons/i],
  25: [/motor vehicle/i],
  26: [/^housing/i],
  27: [/^industries/i],
  28: [/information & publicity/i],
  29: [/tourism/i, /archaeology/i],
  30: [/stationery and printing/i],
  31: [/information technology/i],
  32: [/labour welfare/i],
  33: [/^law\b/i],
  34: [/municipal administration/i],
  35: [/human resources management/i, /prevention of corruption/i],
  36: [/^planning/i],
  37: [/prohibition and excise/i],
  38: [/^public, general administration/i, /ex-servicemen/i, /non-resident tamils/i, /^elections/i],
  39: [/public works/i],
  40: [/irrigation/i],
  41: [/^revenue/i],
  42: [/^rural development/i],
  43: [/school education/i],
  44: [/small industries/i],
  45: [/social welfare including/i, /welfare of children/i],
  46: [/tamil official language/i],
  47: [/hindu religious/i],
  48: [/nationalised transport/i],
  49: [/youth welfare/i, /sports development/i],
  50: [/pensions/i],
  51: [/disaster management/i],
  52: [/differently abled/i],
  53: [/special programme implementation/i],
  54: [/^forests/i],
  55: [/minerals/i],
};

export type MinisterDemand = {
  demand: number;
  name: string;
  /** ₹ crore, for the whole demand. */
  total: number;
  /** Other ministers whose portfolios the same demand pays for. */
  sharedWith: TnMinister[];
};

const holds = (minister: TnMinister, patterns: RegExp[]) =>
  minister.portfolios.some((portfolio) => patterns.some((p) => p.test(portfolio)));

/** The budgets behind a minister's portfolios; shared ones are kept out of the total. */
export function ministerBudget(
  minister: TnMinister,
  ministers: TnMinister[] = tamilNaduMinistersFeed.ministers,
): { own: MinisterDemand[]; shared: MinisterDemand[]; total: number } {
  const linked = budget.demands.flatMap((d): MinisterDemand[] => {
    const patterns = d.demand === null ? undefined : DEMAND_PORTFOLIOS[d.demand];
    if (d.demand === null || !patterns || !holds(minister, patterns)) return [];
    const sharedWith = ministers.filter((m) => m.id !== minister.id && holds(m, patterns));
    return [{ demand: d.demand, name: d.name, total: d.total, sharedWith }];
  });
  const own = linked.filter((d) => d.sharedWith.length === 0);
  return {
    own,
    shared: linked.filter((d) => d.sharedWith.length > 0),
    total: own.reduce((sum, d) => sum + d.total, 0),
  };
}
