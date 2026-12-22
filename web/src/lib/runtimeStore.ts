import { useEffect, useSyncExternalStore } from "react";

/**
 * A value that starts as the copy bundled at build time and is replaced, once per
 * page load, by the copy under data/ (src/lib/runtimeData.ts). Pages render at once
 * from the bundled copy and update in place when the newer one arrives.
 */
export function createRuntimeStore<T>(bundled: T, load: () => Promise<T>) {
  let current = bundled;
  let started = false;
  const listeners = new Set<() => void>();

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  /** Fetches the newer copy once; later calls do nothing. Failures keep the bundled copy. */
  const refresh = (): void => {
    if (started) return;
    started = true;
    load()
      .then((value) => {
        current = value;
        for (const listener of listeners) listener();
      })
      .catch(() => {
        // Offline, or data/ is missing: the bundled copy is still correct, just older.
      });
  };

  /** The current value; re-renders when the newer copy arrives. */
  const use = (): T => {
    useEffect(refresh, []);
    return useSyncExternalStore(subscribe, () => current, () => bundled);
  };

  return { get: () => current, refresh, use, subscribe };
}
