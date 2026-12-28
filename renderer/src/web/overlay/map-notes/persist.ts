// App-wide map-notes store, persisted to localStorage. Keeping persistence here
// (not in store.ts) lets the store stay pure and unit-testable.

import { createGlobalState } from "@vueuse/core";
import { watch } from "vue";
import { createMapNotesStore } from "./store";
import type { MapNote } from "./types";

const STORAGE_KEY = "alactro.mapNotes";

export const useMapNotes = createGlobalState(() => {
  let initial: MapNote[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) initial = parsed as MapNote[];
    }
  } catch {
    /* ignore malformed/unavailable storage */
  }

  const store = createMapNotesStore(initial);

  watch(
    store.list,
    (list) => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      } catch {
        /* ignore quota/unavailable storage */
      }
    },
    { deep: true },
  );

  return store;
});
