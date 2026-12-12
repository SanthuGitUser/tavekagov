import { endOfDay, format, isAfter, parseISO } from "date-fns";

function parseDateValue(value: string): Date {
  return parseISO(value.includes("T") ? value : `${value}T00:00:00`);
}

/** The most recent date in the list that is not in the future (YYYY-MM-DD), or null. */
export function getLatestValidDate(availableDates: string[]): string | null {
  const today = endOfDay(new Date());
  const valid = availableDates
    .map(parseDateValue)
    .filter((date) => !isAfter(date, today))
    .sort((a, b) => b.getTime() - a.getTime());
  return valid.length > 0 ? format(valid[0], "yyyy-MM-dd") : null;
}

/** "PR No. 1234" -> "1234": the trailing number of a press release reference. */
export function formatPrNumber(value: string | null): string | null {
  if (!value) return null;
  const match = value.match(/(\d+)\s*$/);
  return match ? match[1] : value;
}
