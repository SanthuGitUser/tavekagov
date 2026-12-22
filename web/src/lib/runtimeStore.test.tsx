import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createRuntimeStore } from "@/lib/runtimeStore";

afterEach(() => cleanup());

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("createRuntimeStore", () => {
  it("renders the bundled value, then the loaded one", async () => {
    const pending = deferred<string>();
    const store = createRuntimeStore("bundled", () => pending.promise);
    function Show() {
      return <p>{store.use()}</p>;
    }
    render(<Show />);
    expect(screen.getByText("bundled")).toBeTruthy();
    await act(async () => pending.resolve("fetched"));
    expect(screen.getByText("fetched")).toBeTruthy();
    expect(store.get()).toBe("fetched");
  });

  it("loads once however many components use it", () => {
    const load = vi.fn(() => new Promise<string>(() => {}));
    const store = createRuntimeStore("bundled", load);
    function Show() {
      return <p>{store.use()}</p>;
    }
    render(
      <>
        <Show />
        <Show />
      </>,
    );
    store.refresh();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("keeps the bundled value when loading fails", async () => {
    const pending = deferred<string>();
    const store = createRuntimeStore("bundled", () => pending.promise);
    store.refresh();
    await act(async () => {
      pending.reject(new Error("offline"));
      await pending.promise.catch(() => {});
    });
    expect(store.get()).toBe("bundled");
  });
});
