import { createGlobalState } from "@vueuse/core";
import { watch } from "vue";
import { createCheckHistoryStore } from "./check-history";
import type { PriceCheckRecord } from "./types";

const STORAGE_KEY = "alactro.checkHistory";

/**
 * One app-wide recent-checks store, persisted to localStorage. Mirrors
 * saved-searches/persist.ts: the store stays pure/testable, this layer owns the
 * host-side persistence. The widget reads `list`; a caller (the price-check
 * flow, wired by the orchestrator) calls `record(...)` when a check completes.
 */
export const useCheckHistory = createGlobalState(() => {
  let initial: PriceCheckRecord[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      // Guard against a valid-JSON-but-non-array persisted value (e.g. tampered
      // or corrupted storage): the store iterates `initial`, so a non-iterable
      // would throw. Fall back to empty rather than crash the widget.
      if (Array.isArray(parsed)) initial = parsed as PriceCheckRecord[];
    }
  } catch {
    /* ignore malformed/unavailable storage */
  }

  const store = createCheckHistoryStore({ initial });

  watch(store.list, (list) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      /* ignore quota/unavailable storage */
    }
  });

  return store;
});
