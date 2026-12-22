import { loadDataVersion } from "@/lib/runtimeData";
import { resetTamilNaduDvacPressReleaseFeedCache } from "@/lib/tamilNaduDvacPressReleaseFeed";
import { resetTamilNaduGovPressReleaseFeedCache } from "@/lib/tamilNaduGovPressReleaseFeed";
import { resetTamilNaduGovernmentOrdersFeedCache } from "@/lib/tamilNaduGovernmentOrdersFeed";
import { resetTamilNaduMagazineFeedCache } from "@/lib/tamilNaduMagazineFeed";
import { resetTamilNaduPressReleaseFeedCache } from "@/lib/tamilNaduPressReleaseFeed";
import { resetTamilNaduTransfersPostingsFeedCache } from "@/lib/tamilNaduTransfersPostingsFeed";
import {
  ensureTamilNaduDvacPressReleaseFeedLoaded,
} from "@/lib/tamilNaduDvacPressReleaseFeed";
import {
  ensureTamilNaduGovPressReleaseFeedLoaded,
} from "@/lib/tamilNaduGovPressReleaseFeed";
import {
  ensureTamilNaduGovernmentOrdersFeedLoaded,
} from "@/lib/tamilNaduGovernmentOrdersFeed";
import { ensureTamilNaduMagazineFeedLoaded } from "@/lib/tamilNaduMagazineFeed";
import {
  ensureTamilNaduPressReleaseFeedLoaded,
} from "@/lib/tamilNaduPressReleaseFeed";
import {
  ensureTamilNaduTransfersPostingsFeedLoaded,
} from "@/lib/tamilNaduTransfersPostingsFeed";

/** How often an open tab asks whether the data has changed. */
const VERSION_CHECK_INTERVAL_MS = 10 * 60 * 1000;

let appliedDataVersion = "";
let lastVersionCheck = 0;

export function resetAllPublicationFeedCaches(): void {
  resetTamilNaduPressReleaseFeedCache();
  resetTamilNaduGovPressReleaseFeedCache();
  resetTamilNaduGovernmentOrdersFeedCache();
  resetTamilNaduTransfersPostingsFeedCache();
  resetTamilNaduMagazineFeedCache();
  resetTamilNaduDvacPressReleaseFeedCache();
}

/**
 * A tab left open across a nightly sync would keep showing the feeds it loaded first.
 * Every few minutes, ask data/data-version.json (a few bytes) whether the sync has run
 * since, and if so drop the cached feeds so the next page loads the new ones.
 */
async function applyDataVersionIfNeeded(): Promise<void> {
  const now = Date.now();
  if (now - lastVersionCheck < VERSION_CHECK_INTERVAL_MS) return;
  lastVersionCheck = now;
  try {
    const version = (await loadDataVersion()).version ?? "";
    if (!version || version === appliedDataVersion) return;
    // The first answer only records the version the loaded feeds belong to.
    if (appliedDataVersion) resetAllPublicationFeedCaches();
    appliedDataVersion = version;
  } catch {
    // Offline or no data/ folder: keep what is loaded.
  }
}

async function preparePublicationFeeds(): Promise<void> {
  await applyDataVersionIfNeeded();
}

export async function refreshBundledDataIfStale(): Promise<void> {
  await applyDataVersionIfNeeded();
}

/** Loads publication JSON chunks on demand (dashboard + publication pages). */
export async function ensureDashboardPublicationFeedsLoaded(): Promise<void> {
  await preparePublicationFeeds();
  await Promise.all([
    ensureTamilNaduPressReleaseFeedLoaded(),
    ensureTamilNaduGovPressReleaseFeedLoaded(),
    ensureTamilNaduGovernmentOrdersFeedLoaded(),
    ensureTamilNaduTransfersPostingsFeedLoaded(),
    ensureTamilNaduMagazineFeedLoaded(),
    ensureTamilNaduDvacPressReleaseFeedLoaded(),
  ]);
}

export async function ensurePressReleasePageFeedsLoaded(): Promise<void> {
  await preparePublicationFeeds();
  await ensureTamilNaduPressReleaseFeedLoaded();
}

export async function ensureGovPressReleasePageFeedsLoaded(): Promise<void> {
  await preparePublicationFeeds();
  await ensureTamilNaduGovPressReleaseFeedLoaded();
}

export async function ensureGovernmentOrdersPageFeedsLoaded(): Promise<void> {
  await preparePublicationFeeds();
  await ensureTamilNaduGovernmentOrdersFeedLoaded();
}

export async function ensureTransfersPostingsPageFeedsLoaded(): Promise<void> {
  await preparePublicationFeeds();
  await ensureTamilNaduTransfersPostingsFeedLoaded();
}

export async function ensureMagazinePageFeedsLoaded(): Promise<void> {
  await preparePublicationFeeds();
  await ensureTamilNaduMagazineFeedLoaded();
}

export async function ensureDvacPressReleasePageFeedsLoaded(): Promise<void> {
  await preparePublicationFeeds();
  await ensureTamilNaduDvacPressReleaseFeedLoaded();
}
