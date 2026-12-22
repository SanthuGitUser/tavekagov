import { describe, expect, it } from "vitest";

import { filterConstituencies, getConstituencyCategory, type ConstituencyFilters } from "@/lib/constituencyFilterUtils";
import {
  europeanAqiToLabel,
  formatDistrictWeatherSummary,
  readIsDay,
  weatherCodeToIcon,
  weatherCodeToLabel,
} from "@/lib/districtWeatherUtils";
import type { TnConstituency } from "@/types/models";

const seat = (over: Partial<TnConstituency>): TnConstituency => ({
  ac_number: 1,
  name: "Gummidipoondi",
  district: "Tiruvallur",
  reserved_category: null,
  member_name: "A",
  party: "DMK",
  is_minister: false,
  vacancy: null,
  ...over,
});

const seats = [
  seat({}),
  seat({ ac_number: 2, name: "Ponneri", reserved_category: "SC", party: "TVK", is_minister: true }),
  seat({ ac_number: 3, name: "Madurai East", district: "Madurai", party: null, member_name: "Vacant" }),
];

const all: ConstituencyFilters = {
  search: "",
  districtFilter: "all",
  partyFilter: "all",
  categoryFilter: "all",
  memberFilter: "all",
};

describe("constituency filters", () => {
  it("calls unreserved seats General", () => {
    expect(getConstituencyCategory(seats[0]!)).toBe("General");
    expect(getConstituencyCategory(seats[1]!)).toBe("SC");
  });

  it("combines filters", () => {
    const names = (f: Partial<ConstituencyFilters>) => filterConstituencies(seats, { ...all, ...f }).map((s) => s.name);
    expect(names({})).toHaveLength(3);
    expect(names({ districtFilter: "Madurai" })).toEqual(["Madurai East"]);
    expect(names({ partyFilter: "TVK" })).toEqual(["Ponneri"]);
    expect(names({ categoryFilter: "General" })).toEqual(["Gummidipoondi", "Madurai East"]);
    expect(names({ memberFilter: "minister" })).toEqual(["Ponneri"]);
    expect(names({ memberFilter: "mla" })).toEqual(["Gummidipoondi", "Madurai East"]);
  });

  it("searches names, districts and seat numbers, ignoring case and spaces", () => {
    expect(filterConstituencies(seats, { ...all, search: "  PONNERI " }).map((s) => s.ac_number)).toEqual([2]);
    expect(filterConstituencies(seats, { ...all, search: "madurai" }).map((s) => s.ac_number)).toEqual([3]);
    expect(filterConstituencies(seats, { ...all, search: "3" }).map((s) => s.ac_number)).toContain(3);
  });
});

describe("district weather", () => {
  it("names weather codes and picks day or night icons", () => {
    expect(weatherCodeToLabel(95)).toBe("Thunderstorm");
    expect(weatherCodeToLabel(12345)).toBe("Unknown");
    expect(weatherCodeToIcon(0, true)).toBe("sun");
    expect(weatherCodeToIcon(0, false)).toBe("moon");
    expect(weatherCodeToIcon(61, true)).toBe("rain");
    expect(weatherCodeToIcon(96, true)).toBe("storm");
  });

  it("bands the air quality index", () => {
    expect(europeanAqiToLabel(null)).toBeNull();
    expect(europeanAqiToLabel(20)).toBe("Good");
    expect(europeanAqiToLabel(21)).toBe("Fair");
    expect(europeanAqiToLabel(101)).toBe("Extremely poor");
  });

  it("summarises the weather in one line", () => {
    const summary = formatDistrictWeatherSummary({ temperatureC: 31.6, weatherLabel: "Clear sky", aqiLabel: "Fair" } as never);
    expect(summary).toBe("32°C · Clear sky · AQI Fair");
    expect(readIsDay(1)).toBe(true);
    expect(readIsDay(0)).toBe(false);
  });
});
