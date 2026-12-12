/** Download a table as a CSV file from the browser. */

export type CsvTable = {
  name: string;
  head: string[];
  rows: (string | number | null)[][];
};

function csvCell(value: string | number | null): string {
  if (value === null) return "";
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function slug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || "data"
  );
}

/** Saves the table's raw numbers (not the formatted labels) as a CSV file. */
export function downloadCsv({ name, head, rows }: CsvTable) {
  // BOM so Excel reads ₹ and other non-ASCII text as UTF-8.
  const text =
    "\ufeff" +
    [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") +
    "\r\n";
  const url = URL.createObjectURL(
    new Blob([text], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug(name)}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
