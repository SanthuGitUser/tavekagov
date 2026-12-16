import { format, parseISO } from "date-fns";
import { ExternalLink, FileText, Image as ImageIcon, Landmark, Search } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { getReleaseName } from "@/components/gov-press-releases/govPressReleaseUtils";
import { NewsDatePicker } from "@/components/news/NewsDatePicker";
import { PdfLink, releaseCardClassName } from "@/components/shared/PdfLink";
import { PublicationFeedGate } from "@/components/shared/PublicationFeedGate";
import { Input } from "@/components/ui/input";
import { useLatestDateRange } from "@/hooks/useLatestDateRange";
import { usePublicationFeed } from "@/hooks/usePublicationFeed";
import { isDateInNewsRange, type NewsDateRange } from "@/lib/newsDateRange";
import { formatPrNumber, getLatestValidDate } from "@/lib/publicationDates";
import {
  ensureGovPressReleasePageFeedsLoaded,
  ensurePressReleasePageFeedsLoaded,
} from "@/lib/publicationFeedsLoader";
import { segmentedGroupClass, segmentedItemClass } from "@/lib/navStyles";
import { getGovPressReleases } from "@/lib/tamilNaduGovPressReleaseFeed";
import { tamilNaduPressReleaseFeed } from "@/lib/tamilNaduPressReleaseFeed";
import type { GovPressRelease, PressRelease } from "@/types/models";

type Item =
  | { kind: "text"; date: string; title: string; release: PressRelease }
  | { kind: "photo"; date: string; title: string; release: GovPressRelease };

type KindFilter = "all" | "text" | "photo";

const KIND_OPTIONS: { id: KindFilter; label: string }[] = [
  { id: "all", label: "Both" },
  { id: "text", label: "Press releases" },
  { id: "photo", label: "Photo releases" },
];

/** Most results shown for a search across every date, so the list stays quick. */
const SEARCH_LIMIT = 200;

const day = (value: string) => value.slice(0, 10);

function loadBoth() {
  return Promise.all([ensurePressReleasePageFeedsLoaded(), ensureGovPressReleasePageFeedsLoaded()]);
}

function selectFeeds(): [PressRelease[], GovPressRelease[]] {
  return [tamilNaduPressReleaseFeed.results, getGovPressReleases()];
}

function buildItems(texts: PressRelease[], photos: GovPressRelease[]): Item[] {
  const text: Item[] = texts.map((release) => ({
    kind: "text",
    date: day(release.pr_date),
    title: release.name,
    release,
  }));
  const photo: Item[] = photos.map((release) => ({
    kind: "photo",
    date: day(release.release_date),
    title: getReleaseName(release),
    release,
  }));
  // Newest day first; within a day, press releases before photo releases.
  return [...text, ...photo].sort(
    (a, b) => b.date.localeCompare(a.date) || (a.kind === b.kind ? 0 : a.kind === "text" ? -1 : 1),
  );
}

function TextCard({ release }: { release: PressRelease }) {
  const prNumber = formatPrNumber(release.dipr_pr_no);
  return (
    <article className={releaseCardClassName}>
      <FileText aria-hidden className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-300" />
      <div className="min-w-0 flex-1 space-y-1.5">
        <h3 className="text-sm font-medium leading-snug text-foreground">{release.name}</h3>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          {prNumber ? (
            <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-foreground/80">
              PR {prNumber}
            </span>
          ) : null}
          {release.department_name ? <DepartmentChip name={release.department_name} /> : null}
        </div>
      </div>
      <PdfLink href={release.pdf_url} title={release.name} />
    </article>
  );
}

function PhotoCard({ release, title }: { release: GovPressRelease; title: string }) {
  return (
    <article className={releaseCardClassName}>
      <a
        href={release.image_url}
        target="_blank"
        rel="noreferrer"
        className="shrink-0 overflow-hidden rounded-md border border-border bg-muted/40"
        aria-label={`Open image: ${title}`}
      >
        <img
          src={release.image_url}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-16 w-24 object-cover object-top"
        />
      </a>
      <div className="min-w-0 flex-1 space-y-1.5">
        <h3 className="line-clamp-2 text-sm font-medium leading-snug text-foreground">{title}</h3>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
            <ImageIcon aria-hidden className="h-3 w-3" />
            Photo
          </span>
          {release.department_name ? <DepartmentChip name={release.department_name} /> : null}
        </div>
      </div>
      <a
        href={release.image_url}
        target="_blank"
        rel="noreferrer"
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-primary hover:text-primary-foreground"
        aria-label={`Open image: ${title}`}
      >
        <ImageIcon className="h-3.5 w-3.5" />
        Image
        <ExternalLink className="h-3 w-3 opacity-60" />
      </a>
    </article>
  );
}

function DepartmentChip({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-1.5 py-0.5 text-blue-800 dark:bg-blue-950/50 dark:text-blue-200">
      <Landmark aria-hidden className="h-3 w-3 shrink-0" />
      {name}
    </span>
  );
}

/** Press releases and photo releases in one day-by-day feed. */
export function AllReleasesPage() {
  const feed = usePublicationFeed({ load: loadBoth, select: selectFeeds });
  const [texts, photos] = feed.data;
  const items = useMemo(() => buildItems(texts, photos), [texts, photos]);
  const [params, setParams] = useSearchParams();
  const kindParam = params.get("type");
  const kind: KindFilter = kindParam === "text" || kindParam === "photo" ? kindParam : "all";
  const [range, setRange] = useState<NewsDateRange>({ from: "", to: "" });
  const [query, setQuery] = useState("");

  const ofKind = useMemo(
    () => (kind === "all" ? items : items.filter((item) => item.kind === kind)),
    [items, kind],
  );
  const dates = useMemo(() => [...new Set(ofKind.map((item) => item.date))], [ofKind]);
  const latestDate = useMemo(() => getLatestValidDate(dates), [dates]);
  useLatestDateRange(range, setRange, latestDate, dates);

  const search = query.trim().toLowerCase();
  const shown = useMemo(() => {
    if (search) {
      return ofKind
        .filter((item) =>
          [item.title, item.release.department_name ?? ""].join(" ").toLowerCase().includes(search),
        )
        .slice(0, SEARCH_LIMIT);
    }
    if (!range.from) return [];
    return ofKind.filter((item) => isDateInNewsRange(item.date, range));
  }, [ofKind, search, range]);

  const byDay = useMemo(() => {
    const groups = new Map<string, Item[]>();
    for (const item of shown) groups.set(item.date, [...(groups.get(item.date) ?? []), item]);
    return [...groups];
  }, [shown]);

  const setKind = useCallback(
    (next: KindFilter) => setParams(next === "all" ? {} : { type: next }, { replace: true }),
    [setParams],
  );

  const textCount = shown.filter((item) => item.kind === "text").length;
  const photoCount = shown.length - textCount;

  return (
    <PublicationFeedGate loading={feed.loading} error={feed.error} label="Loading releases…">
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <nav className={segmentedGroupClass} aria-label="Release type">
            {KIND_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={segmentedItemClass(kind === option.id)}
                aria-pressed={kind === option.id}
                onClick={() => setKind(option.id)}
              >
                {option.label}
              </button>
            ))}
          </nav>
          {search ? null : (
            <NewsDatePicker
              value={range}
              onChange={setRange}
              availableDates={dates}
              navigateAvailableDatesOnly
            />
          )}
          <div className="relative min-w-[12rem] flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search all releases…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-9 w-full pl-8"
              aria-label="Search all releases"
            />
          </div>
          <p className="text-sm tabular-nums text-muted-foreground">
            {textCount} press · {photoCount} photo
            {search
              ? shown.length === SEARCH_LIMIT
                ? ` · first ${SEARCH_LIMIT} matches`
                : " matching"
              : range.from === range.to
                ? " on this date"
                : " in range"}
          </p>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pb-6 pr-1">
          {byDay.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              {search ? `No release matches “${query.trim()}”.` : "No releases on this date."}
            </p>
          ) : (
            byDay.map(([date, dayItems]) => (
              <section key={date} className="mb-5">
                <h2 className="mb-2 text-base font-semibold">
                  {format(parseISO(`${date}T00:00:00`), "EEEE, d MMMM yyyy")}
                </h2>
                <div className="space-y-2">
                  {dayItems.map((item) =>
                    item.kind === "text" ? (
                      <TextCard key={`t${item.release.id}`} release={item.release} />
                    ) : (
                      <PhotoCard key={`p${item.release.id}`} release={item.release} title={item.title} />
                    ),
                  )}
                </div>
              </section>
            ))
          )}
        </div>
      </div>
    </PublicationFeedGate>
  );
}
