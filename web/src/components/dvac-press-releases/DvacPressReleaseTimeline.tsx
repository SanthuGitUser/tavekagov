import { format, parseISO } from "date-fns";
import { ShareButtons, shareUrl } from "@/components/shared/ShareButtons";
import { useEffect, useMemo } from "react";

import { PdfLink, releaseCardClassName } from "@/components/shared/PdfLink";
import { useDvacPressReleaseSearch } from "@/context/DvacPressReleaseSearchContext";
import type { DvacPressRelease } from "@/types/models";

type DvacPressReleaseTimelineProps = {
  releases: DvacPressRelease[];
};

function normalizeQuery(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function monthKey(isoDate: string): string {
  return isoDate.slice(0, 7);
}

function parseIsoDate(value: string): Date {
  return parseISO(value.includes("T") ? value : `${value}T00:00:00`);
}

/** "Trapped and arrested, …" plus the PDF, short enough for a post. */
function dvacShareText(release: DvacPressRelease): string {
  const summary = release.title.replace(/^V&AC\s*-\s*(Press Release-\d+\s*-\s*)?/i, "").trim();
  const short = summary.length > 200 ? `${summary.slice(0, 199).trimEnd()}…` : summary;
  return `DVAC, ${release.release_date.slice(0, 10)}: ${short}\nPDF: ${release.pdf_url}`;
}

function ReleaseCard({ release }: { release: DvacPressRelease }) {
  return (
    <article className={releaseCardClassName}>
      <div className="min-w-0 flex-1">
        {/* The date is the group heading above, so the card shows just the title. */}
        <h3 className="text-sm font-medium leading-snug text-foreground">{release.title}</h3>
      </div>
      <ShareButtons compact text={dvacShareText(release)} url={shareUrl("/dvac-press-releases")} />
      <PdfLink href={release.pdf_url} title={release.title} />
    </article>
  );
}

export function DvacPressReleaseTimeline({ releases }: DvacPressReleaseTimelineProps) {
  const dvacSearch = useDvacPressReleaseSearch();
  const search = dvacSearch?.search ?? "";
  const selectedMonth = dvacSearch?.selectedMonth ?? "";

  const availableMonths = useMemo(() => {
    return [...new Set(releases.map((release) => monthKey(release.release_date)))]
      .filter(Boolean)
      .sort()
      .reverse();
  }, [releases]);

  const latestMonth = availableMonths[0] ?? "";

  useEffect(() => {
    dvacSearch?.setAvailableMonths(availableMonths);
  }, [availableMonths, dvacSearch]);

  useEffect(() => {
    if (!dvacSearch) return;
    if (!latestMonth) return;
    // Start on the latest month, and fall back to it if the chosen month has no
    // releases. Any other month the user picks (older ones too) is kept.
    if (!dvacSearch.selectedMonth || !availableMonths.includes(dvacSearch.selectedMonth)) {
      dvacSearch.setSelectedMonth(latestMonth);
    }
  }, [dvacSearch, latestMonth, availableMonths]);

  const query = normalizeQuery(search);

  const filtered = useMemo(() => {
    const month = selectedMonth || latestMonth;

    const inMonth = releases.filter((release) =>
      month ? monthKey(release.release_date) === month : true,
    );

    const inSearch = inMonth.filter((release) =>
      query ? normalizeQuery(release.title).includes(query) : true,
    );

    return inSearch
      .sort((left, right) => {
        const dateDiff = right.release_date.localeCompare(left.release_date);
        if (dateDiff !== 0) return dateDiff;
        return left.title.localeCompare(right.title);
      });
  }, [releases, selectedMonth, latestMonth, query]);

  useEffect(() => {
    if (!dvacSearch) return;
    const month = selectedMonth || latestMonth;
    const monthTotal = releases.filter((release) =>
      month ? monthKey(release.release_date) === month : true,
    ).length;
    dvacSearch.setTotalCount(monthTotal);
    dvacSearch.setFilteredCount(filtered.length);
  }, [dvacSearch, filtered.length, latestMonth, releases, selectedMonth]);

  const filteredByDate = useMemo(() => {
    const bucket = new Map<string, DvacPressRelease[]>();
    for (const release of filtered) {
      bucket.set(release.release_date, [...(bucket.get(release.release_date) ?? []), release]);
    }
    return [...bucket.entries()].sort(([left], [right]) => right.localeCompare(left));
  }, [filtered]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {filtered.length === 0 ? (
          <p className="rounded-lg border border-border bg-card p-4 text-center text-sm text-muted-foreground">
            No DVAC press releases in this month.
          </p>
        ) : (
          <div className="space-y-5">
            {filteredByDate.map(([isoDate, dayReleases]) => (
              <section key={isoDate}>
                <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
                  {format(parseIsoDate(isoDate), "EEEE, d MMMM yyyy")}
                </h3>
                <div className="space-y-2">
                  {dayReleases.map((release) => (
                    <ReleaseCard key={release.id} release={release} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

