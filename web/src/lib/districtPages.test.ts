import { describe, expect, it } from "vitest";

import { districtMatcher, findMentions } from "../../build/districtMentions";
import { loadDistrictMentions } from "@/lib/runtimeData";
import {
  districtSeats,
  districtPath,
  districtSlug,
  findDistrictBySlug,
  neighbouringDistricts,
} from "@/lib/districtPages";
import { tamilNaduDistrictsFeed } from "@/lib/tamilNaduDistrictsFeed";

describe("district slugs", () => {
  it("makes readable slugs and finds the district again", () => {
    expect(districtSlug("The Nilgiris")).toBe("the-nilgiris");
    expect(districtPath("Tiruchirappalli")).toBe("/districts/tiruchirappalli");
    for (const d of tamilNaduDistrictsFeed.districts) {
      expect(findDistrictBySlug(districtSlug(d.name))?.name).toBe(d.name);
    }
    expect(findDistrictBySlug("atlantis")).toBeNull();
  });

  it("wraps round at the ends of the list", () => {
    const list = tamilNaduDistrictsFeed.districts;
    expect(neighbouringDistricts(list[0].name)?.previous.name).toBe(list.at(-1)!.name);
    expect(neighbouringDistricts(list.at(-1)!.name)?.next.name).toBe(list[0].name);
  });
});

describe("seats by district", () => {
  it("puts each of the 234 seats in one district", () => {
    const seats = tamilNaduDistrictsFeed.districts.flatMap((d) => districtSeats(d.name).map((s) => s.ac_number));
    expect(seats).toHaveLength(234);
    expect(new Set(seats).size).toBe(234);
  });
});

describe("district mentions", () => {
  it("matches whole words and other spellings", () => {
    expect(districtMatcher("Thoothukudi").test("Relief work in Tuticorin")).toBe(true);
    expect(districtMatcher("Salem").test("Trap laid at Salem District")).toBe(true);
    expect(districtMatcher("Salem").test("Jerusalem visit")).toBe(false);
    expect(districtMatcher("Erode").test("Soil eroded by rain")).toBe(false);
  });

  it("collects the newest items across feeds", () => {
    const result = findMentions(["Madurai"], {
      dipr: [{ title: "Madurai airport", date: "2026-12-01", href: "a" }],
      gov: [{ title: "Chennai metro", date: "2026-12-10", href: "b" }],
      dvac: [{ title: "Trap at Madurai", date: "2026-12-05", href: "c" }],
    });
    expect(result.Madurai.total).toBe(2);
    expect(result.Madurai.latest.map((m) => m.source)).toEqual(["dvac", "dipr"]);
  });

  it("builds an entry for every district", async () => {
    const mentions = await loadDistrictMentions();
    for (const d of tamilNaduDistrictsFeed.districts) {
      expect(mentions[d.name]).toBeDefined();
    }
  });
});
