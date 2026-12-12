import districtIncome from "virtual:tn-district-income";

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const dec0 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const dec1 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

export { districtIncome };

/** District income figures (DES) for one district, by its standard name. */
export function districtIncomeRow(name: string) {
  return districtIncome?.rows.find((r) => r.district === name) ?? null;
}

/** ₹4,07,804 -> "₹4.1 lakh"; smaller amounts in full. */
export function shortRupees(v: number): string {
  return v >= 100000 ? `₹${dec1.format(v / 100000)} lakh` : `₹${inr.format(v)}`;
}

const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

/** Rise in income per person from the first year to the last, per cent (null if either is missing). */
function incomeRise(trend: (number | null)[]): number | null {
  const first = trend[0];
  const last = trend.at(-1);
  return first && last != null ? (last / first - 1) * 100 : null;
}

/** Plain-language comparisons with the other districts and the state. */
export function districtHighlights(name: string): string[] {
  const data = districtIncome;
  const row = districtIncomeRow(name);
  if (!data || !row) return [];
  const lines: string[] = [];

  const rise = incomeRise(row.perCapitaTrend);
  if (rise !== null && data.years.length > 1) {
    const rises = data.rows
      .map((r) => incomeRise(r.perCapitaTrend))
      .filter((v): v is number => v !== null)
      .sort((a, b) => b - a);
    const stateRise = incomeRise(data.state.perCapitaTrend);
    lines.push(
      `Income per person rose ${dec0.format(rise)}% from ${data.years[0]} to ${data.year}, the ${ordinal(rises.indexOf(rise) + 1)} fastest of ${rises.length}` +
        (stateRise !== null ? ` (state ${dec0.format(stateRise)}%).` : "."),
    );
  }

  const growthRanked = data.rows
    .filter((r) => r.growth !== null)
    .sort((a, b) => b.growth! - a.growth!);
  const growthRank = growthRanked.findIndex((r) => r.district === name) + 1;
  if (growthRank > 0) {
    lines.push(
      `Real growth in ${data.year} was the ${ordinal(growthRank)} fastest of ${growthRanked.length}.`,
    );
  }

  const recent = row.inflationTrend
    .map((v, i) => [v, data.state.inflationTrend[i]] as const)
    .slice(-12)
    .filter(([d, st]) => d !== null && st !== null);
  if (recent.length >= 6) {
    const above = recent.filter(([d, st]) => d! > st!).length;
    lines.push(
      `Inflation was above the state's in ${above} of the last ${recent.length} months.`,
    );
  }
  return lines;
}
