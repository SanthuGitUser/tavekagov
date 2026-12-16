import { lazy, Suspense } from "react";
import { useSearchParams } from "react-router-dom";

import { DvacPressReleaseTimeline } from "@/components/dvac-press-releases/DvacPressReleaseTimeline";
import { PublicationFeedGate } from "@/components/shared/PublicationFeedGate";
import { usePublicationFeed } from "@/hooks/usePublicationFeed";
import { ensureDvacPressReleasePageFeedsLoaded } from "@/lib/publicationFeedsLoader";
import { tamilNaduDvacPressReleaseFeed } from "@/lib/tamilNaduDvacPressReleaseFeed";

const DvacTrackerPanel = lazy(() =>
  import("@/components/dvac-press-releases/DvacTrackerPanel").then((m) => ({ default: m.DvacTrackerPanel })),
);

export function DvacPressReleasesPage() {
  const feed = usePublicationFeed({
    load: ensureDvacPressReleasePageFeedsLoaded,
    select: () => tamilNaduDvacPressReleaseFeed.results,
  });
  const [params] = useSearchParams();
  const view = params.get("view") === "tracker" ? "tracker" : "releases";

  return (
    <PublicationFeedGate loading={feed.loading} error={feed.error} label="Loading DVAC releases…">
      <div className="flex min-h-0 flex-1 flex-col gap-3">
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
