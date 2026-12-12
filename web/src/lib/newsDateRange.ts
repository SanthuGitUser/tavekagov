import { format, parseISO } from "date-fns";

/** An inclusive range of ISO dates (YYYY-MM-DD); either end may be empty. */
export type NewsDateRange = {
  from: string;
  to: string;
};

export function parseIsoDate(value: string): Date {
  return parseISO(value.includes("T") ? value : `${value}T00:00:00`);
}

function formatRangeLabel(range: NewsDateRange): string {
  const from = parseIsoDate(range.from);
  const to = parseIsoDate(range.to);
  if (range.from === range.to) {
    return format(from, "MMM d, yyyy");
  }
  if (format(from, "yyyy") === format(to, "yyyy")) {
    if (format(from, "MMM") === format(to, "MMM")) {
      return `${format(from, "MMM d")} – ${format(to, "d, yyyy")}`;
    }
    return `${format(from, "MMM d")} – ${format(to, "MMM d, yyyy")}`;
  }
  return `${format(from, "MMM d, yyyy")} – ${format(to, "MMM d, yyyy")}`;
}

export function formatNewsDateRangeLabel(range: NewsDateRange): string {
  if (!range.from && !range.to) return "Pick dates";
  return formatRangeLabel({
    from: range.from || range.to,
    to: range.to || range.from,
  });
}

export function isDateInNewsRange(
  articleDate: string,
  range: NewsDateRange,
): boolean {
  if (!range.from && !range.to) return true;
  const from = range.from || range.to;
  const to = range.to || range.from;
  return articleDate >= from && articleDate <= to;
}
