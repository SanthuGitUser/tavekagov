import { describe, expect, it } from "vitest";

import { publicationSearchDocuments } from "../../build/searchIndexPlugin";
import { staticSearchDocuments } from "@/lib/siteSearchDocuments";
import { buildSearchIndex, querySearchIndex } from "@/lib/siteSearchIndex";

describe("site search", () => {
  const docs = publicationSearchDocuments({
    dipr: [{ title: "Water Resources Dept Press Release", date: "2026-12-15", href: "https://example.org/a.pdf" }],
    gov: [{ title: "Chief Minister opens bridge", date: "2026-12-14", href: "", tag: "Highways" }],
    dvac: [{ title: "Village Administrative Officer trapped", date: "2026-12-01", href: "https://example.org/d.pdf" }],
  });

  it("makes a document per press release, falling back to the section page", () => {
    expect(docs.map((d) => d.id)).toEqual(["dipr-0", "gov-0", "dvac-0"]);
    expect(docs[1]).toMatchObject({ href: "/gov-press-releases", subtitle: "Highways · 14-12-2026" });
  });

  it("searches the press releases together with the static pages", () => {
    buildSearchIndex([...staticSearchDocuments(), ...docs]);
    expect(querySearchIndex("water resources")[0]?.href).toBe("https://example.org/a.pdf");
    const seat = querySearchIndex("kulithalai")[0];
    expect(seat?.href).toMatch(/^\/constituencies\/137-/);
  });

  it("leaves paused sections out", () => {
    const hrefs = staticSearchDocuments().map((d) => d.href);
    expect(hrefs).not.toContain("/departments");
    expect(hrefs.some((h) => h.startsWith("/ministers/"))).toBe(true);
  });
});
