import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import bundled from "virtual:home-summary";
import { afterEach, describe, expect, it, vi } from "vitest";

// The data/ copy is newer than the bundled one: 99,999 press releases.
vi.mock("@/lib/runtimeData", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/runtimeData")>();
  return {
    ...actual,
    loadHomeSummary: async () => ({ ...bundled, dipr: { ...bundled.dipr, total: 99999 } }),
  };
});

const { HomePage } = await import("@/pages/HomePage");

afterEach(() => cleanup());

describe("home page", () => {
  it("shows the bundled totals first, then the fetched ones", async () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );
    const format = new Intl.NumberFormat("en-IN");
    expect(screen.queryByText(format.format(99999))).toBeNull();
    expect(await screen.findByText(format.format(99999))).toBeTruthy();
  });
});
