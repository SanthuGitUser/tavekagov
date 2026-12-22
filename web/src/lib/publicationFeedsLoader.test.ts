import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const loadDataVersion = vi.fn<() => Promise<{ version?: string }>>();
vi.mock("@/lib/runtimeData", () => ({ loadDataVersion: () => loadDataVersion() }));

const resets = vi.hoisted(() => ({ dipr: vi.fn(), gov: vi.fn(), dvac: vi.fn() }));
vi.mock("@/lib/tamilNaduPressReleaseFeed", () => ({
  resetTamilNaduPressReleaseFeedCache: resets.dipr,
  ensureTamilNaduPressReleaseFeedLoaded: vi.fn(),
}));
vi.mock("@/lib/tamilNaduGovPressReleaseFeed", () => ({
  resetTamilNaduGovPressReleaseFeedCache: resets.gov,
  ensureTamilNaduGovPressReleaseFeedLoaded: vi.fn(),
}));
vi.mock("@/lib/tamilNaduDvacPressReleaseFeed", () => ({
  resetTamilNaduDvacPressReleaseFeedCache: resets.dvac,
  ensureTamilNaduDvacPressReleaseFeedLoaded: vi.fn(),
}));
vi.mock("@/lib/tamilNaduGovernmentOrdersFeed", () => ({
  resetTamilNaduGovernmentOrdersFeedCache: vi.fn(),
  ensureTamilNaduGovernmentOrdersFeedLoaded: vi.fn(),
}));
vi.mock("@/lib/tamilNaduTransfersPostingsFeed", () => ({
  resetTamilNaduTransfersPostingsFeedCache: vi.fn(),
  ensureTamilNaduTransfersPostingsFeedLoaded: vi.fn(),
}));
vi.mock("@/lib/tamilNaduMagazineFeed", () => ({
  resetTamilNaduMagazineFeedCache: vi.fn(),
  ensureTamilNaduMagazineFeedLoaded: vi.fn(),
}));

const { refreshBundledDataIfStale } = await import("@/lib/publicationFeedsLoader");

describe("data version check", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("records the first version, and resets the feeds only when it changes", async () => {
    vi.setSystemTime(new Date("2026-12-22T10:00:00Z"));
    loadDataVersion.mockResolvedValue({ version: "v1" });
    await refreshBundledDataIfStale();
    expect(resets.dipr).not.toHaveBeenCalled();

    // Within 10 minutes: not asked again.
    vi.setSystemTime(new Date("2026-12-22T10:05:00Z"));
    loadDataVersion.mockResolvedValue({ version: "v2" });
    await refreshBundledDataIfStale();
    expect(loadDataVersion).toHaveBeenCalledTimes(1);

    // Later, a new version drops every cached feed.
    vi.setSystemTime(new Date("2026-12-22T10:11:00Z"));
    await refreshBundledDataIfStale();
    expect(resets.dipr).toHaveBeenCalledTimes(1);
    expect(resets.gov).toHaveBeenCalledTimes(1);
    expect(resets.dvac).toHaveBeenCalledTimes(1);

    // The same version again changes nothing; nor does a failed check.
    vi.setSystemTime(new Date("2026-12-22T10:22:00Z"));
    await refreshBundledDataIfStale();
    vi.setSystemTime(new Date("2026-12-22T10:33:00Z"));
    loadDataVersion.mockRejectedValue(new Error("offline"));
    await refreshBundledDataIfStale();
    expect(resets.dipr).toHaveBeenCalledTimes(1);
  });
});
