import { describe, expect, it } from "vitest";

import { buildPagePreviews, renderPage, renderSitemap } from "../../build/pagePreviews";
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
});
