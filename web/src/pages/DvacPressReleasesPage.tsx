import { lazy, Suspense } from "react";
import { useSearchParams } from "react-router-dom";

import { DvacPressReleaseTimeline } from "@/components/dvac-press-releases/DvacPressReleaseTimeline";
import { PublicationFeedGate } from "@/components/shared/PublicationFeedGate";
import { usePublicationFeed } from "@/hooks/usePublicationFeed";
import { segmentedGroupClass, segmentedItemClass } from "@/lib/navStyles";
import { ensureDvacPressReleasePageFeedsLoaded } from "@/lib/publicationFeedsLoader";
import { tamilNaduDvacPressReleaseFeed } from "@/lib/tamilNaduDvacPressReleaseFeed";

const DvacTrackerPanel = lazy(() =>
  import("@/components/dvac-press-releases/DvacTrackerPanel").then((m) => ({ default: m.DvacTrackerPanel })),
);

const VIEWS = [
  { id: "releases", label: "Releases" },
  { id: "tracker", label: "Tracker" },
] as const;

export function DvacPressReleasesPage() {
  const feed = usePublicationFeed({
    load: ensureDvacPressReleasePageFeedsLoaded,
    select: () => tamilNaduDvacPressReleaseFeed.results,
  });
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "tracker" ? "tracker" : "releases";

  return (
    <PublicationFeedGate loading={feed.loading} error={feed.error} label="Loading DVAC releases…">
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <nav className={`${segmentedGroupClass} self-start`} role="tablist" aria-label="DVAC view">
          {VIEWS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={view === id}
              className={segmentedItemClass(view === id)}
              onClick={() => setParams(id === "tracker" ? { view: id } : {}, { replace: true })}
            >
              {label}
            </button>
          ))}
        </nav>
        {view === "tracker" ? (
          <Suspense fallback={<p className="text-sm text-muted-foreground">Loading tracker…</p>}>
            <DvacTrackerPanel releases={feed.data} />
          </Suspense>
        ) : (
          <DvacPressReleaseTimeline releases={feed.data} />
        )}
      </div>
    </PublicationFeedGate>
  );
}
