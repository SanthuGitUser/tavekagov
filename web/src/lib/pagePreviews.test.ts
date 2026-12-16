import { describe, expect, it } from "vitest";

import { buildPagePreviews, renderPage, renderSitemap, seatWinners } from "../../build/pagePreviews";
import { wrap } from "../../build/previewImages";
import { districtPath } from "@/lib/districtPages";
import { ministerPath } from "@/lib/ministerPages";
import { mlaPath, seatPath } from "@/lib/seatPages";
import { tamilNaduAssemblyConstituenciesFeed } from "@/lib/tamilNaduAssemblyConstituenciesFeed";
import { tamilNaduDistrictsFeed } from "@/lib/tamilNaduDistrictsFeed";
import { tamilNaduMinistersFeed } from "@/lib/tamilNaduMinistersFeed";

const pages = buildPagePreviews();
const paths = new Set(pages.map((p) => p.path));

describe("page previews", () => {
  it("has a page for every URL the app links to", () => {
    for (const d of tamilNaduDistrictsFeed.districts) expect(paths).toContain(districtPath(d.name));
    for (const s of tamilNaduAssemblyConstituenciesFeed.constituencies) {
      expect(paths).toContain(seatPath(s));
      expect(paths).toContain(mlaPath(s));
    }
    for (const m of tamilNaduMinistersFeed.ministers) expect(paths).toContain(ministerPath(m));
  });

  it("gives every page its own title", () => {
    expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length);
    expect(paths.size).toBe(pages.length);
  });

  const shell = `<!doctype html><html><head>
    <meta name="description" content="old" />
    <meta property="og:title" content="old" />
    <meta name="twitter:card" content="summary" />
    <title>Old</title>
  </head><body><div id="root"></div></body></html>`;

  it("replaces the head tags and escapes text", () => {
    const html = renderPage(
      shell,
      { path: "/districts/salem", title: 'Salem & "Co"', description: "A <district>" },
      "https://example.org/tavekagov/",
    );
    expect(html).not.toContain('content="old"');
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html).toContain("<title>Salem &amp; &quot;Co&quot; | TavekaGov</title>");
    expect(html).toContain('<link rel="canonical" href="https://example.org/tavekagov/districts/salem/" />');
    expect(html).toContain('content="https://example.org/tavekagov/og-image.png"');
    expect(html).toContain("A &lt;district&gt;");
    expect(html).toContain('<div id="root"></div>');
  });

  it("lists every page in the sitemap", () => {
    const xml = renderSitemap(pages, "https://example.org/tavekagov/", "2026-12-16");
    expect(xml.match(/<url>/g)).toHaveLength(pages.length);
    expect(xml).toContain("<loc>https://example.org/tavekagov/</loc>");
  });

  it("reads each seat's winner and margin, the bye-election replacing the general result", () => {
    const winners = seatWinners();
    expect(winners.size).toBe(234);
    expect(winners.get(1)).toMatchObject({ winner: "S.Vijayakumar", party: "TVK", election: "2026" });
    expect(winners.get(1)?.margin).toMatch(/^won by 27,926 votes \(12\.1%\)$/);
    expect(winners.get(35)?.election).toMatch(/bye-election/);
  });

  it("gives every constituency, district and minister page a card", () => {
    const withCards = pages.filter((p) => p.card);
    expect(withCards.filter((p) => p.path.startsWith("/constituencies/"))).toHaveLength(234);
    expect(withCards.filter((p) => p.path.startsWith("/mla/"))).toHaveLength(234);
    expect(withCards.filter((p) => p.path.startsWith("/districts/"))).toHaveLength(38);
    expect(withCards.filter((p) => p.path.startsWith("/ministers/"))).toHaveLength(35);
  });

  it("wraps card text and ends cut text with an ellipsis", () => {
    expect(wrap("one two three", 1000, 20, 2)).toEqual(["one two three"]);
    const lines = wrap("word ".repeat(40), 200, 20, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith("…")).toBe(true);
  });
});
