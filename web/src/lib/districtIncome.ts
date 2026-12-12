import districtIncome from "virtual:tn-district-income";

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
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
