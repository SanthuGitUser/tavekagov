// Number and date formats shared by the TN in Numbers page.
import { format, parseISO } from "date-fns";

export const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export const dec1 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

export const dec2 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

export const lakhCrore = (v: number) => `₹${dec2.format(v)}L cr`;

export const percent = (v: number) => `${dec1.format(v)}%`;

const fixed1 = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Always one decimal, so a column of percentages lines up. */
export const percentFixed = (v: number) => `${fixed1.format(v)}%`;

export const rupees = (v: number) => `₹${inr.format(v)}`;

export const crore = (v: number) => `₹${inr.format(v)} cr`;

export function monthLabel(key: string): string {
  try {
    return format(parseISO(`${key}-01`), "MMM yyyy");
  } catch {
    return key;
  }
}

export const lastX = (points: { x: string }[] | undefined) => points?.at(-1)?.x ?? "";

export function last<T>(items: T[]): T | undefined {
  return items[items.length - 1];
}

export const gw = (v: number) => `${dec2.format(v)} GW`;

export const lakh = (v: number) => `${dec2.format(v)}L`;

/** "2024-25 (Revised Estimates)" -> "2024-25 revised": actual accounts, revised or budget estimates. */
export const shortYear = (y: string) =>
  y.replace(
    /\s*\((Accounts|Revised Estimates|Budget Estimates|RE|BE)\)/,
    (_, k: string) =>
      k.startsWith("Acc")
        ? " actual"
        : k.startsWith("Rev") || k === "RE"
          ? " revised"
          : " budget",
  );
