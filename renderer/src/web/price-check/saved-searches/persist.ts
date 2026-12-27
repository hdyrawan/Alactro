import { createGlobalState } from "@vueuse/core";
import { watch } from "vue";
import { createSavedSearchStore, type SavedSearch } from "./store";

const STORAGE_KEY = "alactro.savedSearches";

/**
 * A single app-wide saved-search store, persisted to localStorage. Host-side
 * persistence lives here so the store module itself stays pure/testable.
 */
export const useSavedSearches = createGlobalState(() => {
  let initial: SavedSearch[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) initial = JSON.parse(raw) as SavedSearch[];
  } catch {
    /* ignore malformed/unavailable storage */
  }

  const store = createSavedSearchStore(initial);

  watch(store.list, (list) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      /* ignore quota/unavailable storage */
    }
  });

  return store;
});
