import { describe, expect, it } from "vitest";
import mentions from "virtual:district-mentions";

import { districtMatcher, findMentions } from "../../build/districtMentions";
import {
  districtSeats,
  seatKey,
  districtPath,
  districtSlug,
  findDistrictBySlug,
  mlaDistrict,
  neighbouringDistricts,
  shortAssets,
} from "@/lib/districtPages";
import { tamilNaduDistrictsFeed } from "@/lib/tamilNaduDistrictsFeed";
import { tamilNaduMlaFeed } from "@/lib/tamilNaduMlaFeed";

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

describe("MLAs by district", () => {
  it("places every MLA record in a district", () => {
    const unplaced = tamilNaduMlaFeed.mlas.filter((m) => mlaDistrict(m) === null);
    expect(unplaced.map((m) => m.district)).toEqual([]);
  });

  it("lists each district's official seats and matches nearly all to MyNeta", () => {
    let seats = 0;
    let matched = 0;
    const used = new Set<string>();
    for (const d of tamilNaduDistrictsFeed.districts) {
      for (const { mla } of districtSeats(d.name)) {
        seats += 1;
        if (mla) {
          matched += 1;
          expect(used.has(mla.candidate_id), `${mla.constituency_name} matched twice`).toBe(false);
          used.add(mla.candidate_id);
        }
      }
    }
    expect(seats).toBe(234);
    expect(matched).toBeGreaterThanOrEqual(230);
  });

  it("keeps directions and drops notes in seat keys", () => {
    expect(seatKey("SALEM (NORTH)")).not.toBe(seatKey("SALEM (SOUTH)"));
    expect(seatKey("GANGAVALLI (SC) (SALEM)")).toBe(seatKey("GANGAVALLI"));
    expect(seatKey("PALACODE")).toBe(seatKey("PALACODU"));
  });

  it("shortens asset text", () => {
    expect(shortAssets("Rs 35,40,07,224 ~ 35 Crore+")).toBe("35 Crore+");
    expect(shortAssets("Rs 5,40,84,284 ~5 Crore+")).toBe("5 Crore+");
    expect(shortAssets("")).toBe("—");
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

  it("builds an entry for every district", () => {
    for (const d of tamilNaduDistrictsFeed.districts) {
      expect(mentions[d.name]).toBeDefined();
    }
  });
});
