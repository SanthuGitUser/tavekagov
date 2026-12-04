import { run as axeRun } from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { HomePage } from "@/pages/HomePage";
import { AboutPage } from "@/pages/AboutPage";
import { NotFoundPage } from "@/pages/NotFoundPage";

afterEach(() => cleanup());

const pages = [
  { name: "HomePage", component: <HomePage /> },
  { name: "AboutPage", component: <AboutPage /> },
  { name: "NotFoundPage", component: <NotFoundPage /> },
] as const;

describe.each(pages)("accessibility: $name", ({ component }) => {
  it("has no detectable axe violations", async () => {
    // Wrap in <main> to match the real AppLayout structure which provides
    // <main id="main-content"> as the page landmark.
    render(
      <MemoryRouter initialEntries={["/"]}>
        <main>{component}</main>
      </MemoryRouter>,
    );

    const results = await axeRun(document.body, {
      // Only check rules that are meaningful when testing pages in isolation
      // without the full AppLayout shell (header, nav, etc.).
      runOnly: {
        type: "tag",
        values: ["wcag2a", "best-practice"],
      },
    });

    expect(results.violations).toEqual([]);
    if (results.violations.length > 0) {
      // Print details for debugging when a violation occurs
      for (const violation of results.violations) {
        // eslint-disable-next-line no-console
        console.error(
          `A11Y violation (${violation.id}): ${violation.description} - ${violation.help}`,
        );
        for (const node of violation.nodes) {
          // eslint-disable-next-line no-console
          console.error(`  HTML: ${node.html}`);
          // eslint-disable-next-line no-console
          console.error(`  Target: ${node.target.join(", ")}`);
        }
      }
    }
  });
});