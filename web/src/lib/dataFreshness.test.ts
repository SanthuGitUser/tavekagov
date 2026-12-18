import { describe, expect, it } from "vitest";

import {
  FRESHNESS_SOURCES,
  formatAgo,
  formatEdition,
  formatNextCheck,
  getFreshness,
  getFreshnessById,
  nextNightlyRun,
  whatsNew,
} from "@/lib/dataFreshness";
import lastSync from "../../../Sync-Config/last-sync.json";

const source = (id: string) => {
  const s = getFreshnessById(id);
  if (!s) throw new Error(`unknown source ${id}`);
  return s;
};

describe("nextNightlyRun", () => {
  it("is 23:00 IST the same day before 11 pm", () => {
    // 15 Dec 2026, 10:00 IST
    const next = nextNightlyRun(new Date("2026-12-15T04:30:00Z"));
    expect(next.toISOString()).toBe("2026-12-15T17:30:00.000Z");
  });

  it("is the next day once 11 pm has passed", () => {
    // 15 Dec 2026, 23:30 IST
    const next = nextNightlyRun(new Date("2026-12-15T18:00:00Z"));
    expect(next.toISOString()).toBe("2026-12-16T17:30:00.000Z");
  });

  it("handles early morning IST, which is still the previous day in UTC", () => {
    // 16 Dec 2026, 01:00 IST = 15 Dec 19:30 UTC
    const next = nextNightlyRun(new Date("2026-12-15T19:30:00Z"));
    expect(next.toISOString()).toBe("2026-12-16T17:30:00.000Z");
  });
});

describe("getFreshness", () => {
  const now = new Date("2026-12-15T06:00:00Z"); // 11:30 IST

  it("marks a nightly source checked this morning as up to date, next check tonight", () => {
    const f = getFreshness(source("dipr"), now, {
      dipr_press_releases: {
        last_sync_at: "2026-12-15T11:00:00+05:30",
        synced_through: "2026-12-15",
        health_status: "ok",
      },
    });
    expect(f.status).toBe("ok");
    expect(f.dataAsOf).toBe("15 Dec 2026");
    expect(f.nextCheck?.toISOString()).toBe("2026-12-15T17:30:00.000Z");
  });

  it("marks a nightly source as delayed after a missed night", () => {
    const f = getFreshness(source("dipr"), now, {
      dipr_press_releases: { last_sync_at: "2026-12-13T23:00:00+05:30", health_status: "ok" },
    });
    expect(f.status).toBe("delayed");
  });

  it("gives yearly editions a week before calling them delayed", () => {
    const rbi = (last_sync_at: string) =>
      getFreshness(source("rbi"), now, { rbi_state_finances: { last_sync_at, health_status: "ok" } }).status;
    expect(rbi("2026-12-12T23:00:00+05:30")).toBe("ok");
    expect(rbi("2026-12-07T23:00:00+05:30")).toBe("delayed");
  });

  it("reports a problem when the sync's own health check says so", () => {
    const f = getFreshness(source("dipr"), now, {
      dipr_press_releases: { last_sync_at: "2026-12-15T11:00:00+05:30", health_status: "stale" },
    });
    expect(f.status).toBe("stale");
  });

  it("schedules a monthly source 28 days after its last check", () => {
    const f = getFreshness(source("mospi"), now, {
      mospi_stats: { last_sync_at: "2026-12-12T11:35:00+05:30", health_status: "ok" },
    });
    expect(f.status).toBe("ok");
    // due 9 Jan 2027 11:35 IST -> the 23:00 IST run that day
    expect(f.nextCheck?.toISOString()).toBe("2027-01-09T17:30:00.000Z");
  });

  it("does not schedule paused or fixed sources", () => {
    expect(getFreshness(source("magazine"), now, {}).nextCheck).toBeNull();
    expect(getFreshness(source("magazine"), now, {}).status).toBe("paused");
    expect(getFreshness(source("election-results"), now, {}).status).toBe("fixed");
  });

  it("shows editions and months as the data date", () => {
    expect(
      getFreshness(source("rbi"), now, {
        rbi_state_finances: { last_sync_at: "2026-12-15T11:00:00+05:30", edition: "2026-01" },
      }).dataAsOf,
    ).toBe("Jan 2026 edition");
    expect(
      getFreshness(source("district-inflation"), now, {
        district_inflation: { last_sync_at: "2026-12-15T11:00:00+05:30", latest_month: "2026-05" },
      }).dataAsOf,
    ).toBe("May 2026");
  });
});

describe("formatEdition", () => {
  it("keeps financial years and turns monthly editions into months", () => {
    expect(formatEdition("2023-24")).toBe("2023-24");
    expect(formatEdition("2011-12")).toBe("2011-12");
    expect(formatEdition("2026-01")).toBe("Jan 2026 edition");
  });
});

describe("formatting", () => {
  const now = new Date("2026-12-15T06:00:00Z");
  it("formats ages", () => {
    expect(formatAgo(new Date("2026-12-15T05:58:00Z"), now)).toBe("2 min ago");
    expect(formatAgo(new Date("2026-12-15T00:00:00Z"), now)).toBe("6 h ago");
    expect(formatAgo(new Date("2026-12-12T06:00:00Z"), now)).toBe("3 days ago");
  });
  it("formats the next check", () => {
    expect(formatNextCheck(new Date("2026-12-15T17:30:00Z"), now)).toBe("tonight, 11 pm");
    expect(formatNextCheck(new Date("2026-12-16T17:30:00Z"), now)).toBe("tomorrow, 11 pm");
  });
});

describe("registry", () => {
  it("has unique ids", () => {
    const ids = FRESHNESS_SOURCES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("points every sync job at a job the sync actually records", () => {
    const jobs = Object.keys((lastSync as { jobs: Record<string, unknown> }).jobs);
    for (const s of FRESHNESS_SOURCES) {
      if (s.job) expect(jobs, `${s.id} -> ${s.job}`).toContain(s.job);
    }
  });
});

describe("whatsNew", () => {
  it("lists what the latest run added and ignores older runs and paused feeds", () => {
    const result = whatsNew({
      dipr_press_releases: { last_sync_at: "2026-12-15T23:04:00+05:30", last_added: 3 },
      dvac_press_releases: { last_sync_at: "2026-12-15T23:02:00+05:30", last_added: 1 },
      gov_press_release_images: { last_sync_at: "2026-12-15T23:03:00+05:30", last_added: 0 },
      district_inflation: {
        last_sync_at: "2026-12-15T23:05:00+05:30",
        latest_month: "2026-06",
        previous_latest_month: "2026-05",
      },
      rbi_state_finances: { last_sync_at: "2026-12-15T23:06:00+05:30", edition: "2026-01", previous_edition: "2026-01" },
      mospi_stats: { last_sync_at: "2026-12-01T23:06:00+05:30", last_added: 50 },
      government_orders: { last_sync_at: "2026-12-15T23:06:00+05:30", last_added: 9 },
    });
    expect(result.runAt?.toISOString()).toBe("2026-12-15T17:36:00.000Z");
    expect(result.items.map((i) => `${i.source.id}: ${i.text}`)).toEqual([
      "dipr: 3 press releases",
      "dvac: 1 DVAC release",
      "district-inflation: New month: Jun 2026",
    ]);
  });

  it("is empty before any sync", () => {
    expect(whatsNew({})).toEqual({ runAt: null, items: [] });
  });
});
