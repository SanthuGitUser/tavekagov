import type { TnConstituency } from "@/types/models";

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "Vacant since 10 May 2026: C. Joseph Vijay (TVK) won two seats and kept Perambur." */
export function VacancyNote({ vacancy }: { vacancy: NonNullable<TnConstituency["vacancy"]> }) {
  return (
    <p className="text-sm text-muted-foreground">
      Vacant since {day.format(new Date(vacancy.since))}: {vacancy.reason}.
    </p>
  );
}
