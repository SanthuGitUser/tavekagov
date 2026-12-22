import { describe, expect, it } from "vitest";

import { dvacDistrictIn, dvacKind, makeDistrictMatchers, rupees } from "@/lib/dvacParse";
import { partyCodeFromEciName } from "@/lib/partyCodes";

const TRAP =
  "Vigilance V&AC - Press Release-145 - Trapped and arrested, Tmt.Bhuvaneswari, Sub Inspector of Police, Thiruppalai, Madurai for demanding and accepting bribe of Rs.5,000/-";

describe("DVAC title parsing", () => {
  it("tells traps, judgements and searches apart", () => {
    expect(dvacKind(TRAP)).toBe("trap");
    expect(dvacKind("Judgement - Court of Special Judge convicted a Village Administrative Officer")).toBe("judgement");
    expect(dvacKind("Searches conducted at premises of a Sub-Registrar")).toBe("search");
    expect(dvacKind("Annual report")).toBe("other");
  });

  it("reads the bribe amount", () => {
    expect(rupees(TRAP)).toBe(5000);
    expect(rupees("no amount here")).toBeNull();
  });

  it("finds the district named in the title", () => {
    const matchers = makeDistrictMatchers(["Madurai", "Chennai"]);
    expect(dvacDistrictIn(TRAP, matchers)).toBe("Madurai");
    expect(dvacDistrictIn("Trap in an unnamed place", matchers)).toBeNull();
  });
});

describe("partyCodeFromEciName", () => {
  it.each([
    ["Dravida Munnetra Kazhagam", "DMK"],
    ["All India Anna Dravida Munnetra Kazhagam", "AIADMK"],
    ["Tamilaga Vettri Kazhagam", "TVK"],
    ["Bharatiya Janata Party", "BJP"],
    ["Naam Tamilar Katchi", "NTK"],
  ])("%s -> %s", (name, code) => {
    expect(partyCodeFromEciName(name)).toBe(code);
  });

  it("keeps a name it doesn't know", () => {
    expect(partyCodeFromEciName("Independent")).toBe("Independent");
  });
});
