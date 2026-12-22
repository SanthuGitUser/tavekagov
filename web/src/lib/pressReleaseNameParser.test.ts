import { describe, expect, it } from "vitest";

import { enrichPressRelease, parsePressReleaseName } from "@/lib/pressReleaseNameParser";
import type { PressRelease, TnDept, TnMinister } from "@/types/models";

describe("parsePressReleaseName", () => {
  it("reads the release type and topic, and drops the number and date", () => {
    expect(
      parsePressReleaseName(
        "DIPR - P.R.NO.1240 - Hon'ble CM Press Release - Distribution of New Vehicles to MLAs by HCM - Date - 17.12.2026",
      ),
    ).toEqual({
      release_type: "Hon'ble CM Press Release",
      department_name: null,
      topic: "Distribution of New Vehicles to MLAs by HCM",
      confidence: "medium",
    });
  });

  it("is confident when type, department and topic are all present", () => {
    const parsed = parsePressReleaseName(
      "DIPR - P.R.No.1247 - Hon'ble CM Press Release - I&PR Dept - Abdus Samath Centenary Function -Date 17.12.2026",
    );
    expect(parsed.release_type).toBe("Hon'ble CM Press Release");
    expect(parsed.department_name).toBe("I&PR Dept");
    expect(parsed.topic).toBe("Abdus Samath Centenary Function");
    expect(parsed.confidence).toBe("high");
  });

  it("finds a department named in a hyphenated title", () => {
    const parsed = parsePressReleaseName("DIPR-P.R.No.1242 - School Education Dept Press Release - Date-17.12.2026");
    expect(parsed.department_name).toBe("School Education Dept");
    expect(parsed.topic).toBeNull();
  });

  it("drops a language suffix", () => {
    const parsed = parsePressReleaseName("DIPR-P.R.No.1245-TNPCB-Press Release-English-Date 17.12.2026");
    expect(parsed.topic).not.toMatch(/English|Date|1245/);
  });

  it("keeps an unrecognised title as the topic, with low confidence", () => {
    expect(parsePressReleaseName("Some random title")).toEqual({
      release_type: null,
      department_name: null,
      topic: "Some random title",
      confidence: "low",
    });
  });
});

describe("enrichPressRelease", () => {
  const departments = [
    { id: 7, name: "School Education Department", minister_name: "Anbil Mahesh" },
  ] as unknown as TnDept[];
  const ministers = [
    { id: 3, name: "Anbil Mahesh", designation: "Minister for School Education", portfolios: ["School Education"] },
  ] as unknown as TnMinister[];
  const release = { name: "DIPR-P.R.No.1242 - School Education Dept Press Release - Date-17.12.2026" } as PressRelease;

  it("links the release to the department and its minister", () => {
    const enriched = enrichPressRelease(release, { departments, ministers });
    expect(enriched.department_id).toBe(7);
    expect(enriched.department_name).toBe("School Education Department");
    expect(enriched.minister_id).toBe(3);
    expect(enriched.name_parsed).toBe(true);
  });

  it("leaves the ids empty when nothing matches", () => {
    const enriched = enrichPressRelease({ name: "Some random title" } as PressRelease, { departments, ministers });
    expect(enriched.department_id).toBeNull();
    expect(enriched.minister_id).toBeNull();
  });
});
