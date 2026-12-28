import { createGlobalState } from "@vueuse/core";
import { ref, watch } from "vue";

const STORAGE_KEY = "alactro.lootFilter";

/**
 * App-wide persistence of the loot-filter working draft (the serialised filter
 * text), mirroring the saved-searches store: a single `createGlobalState` with a
 * `watch` that writes to localStorage. The editor keeps the parsed model as its
 * live source of truth and syncs the serialised text here so the draft survives
 * remounts. Host-side persistence lives here; the model module stays pure.
 */
export const useLootFilterDraft = createGlobalState(() => {
  let initial = "";
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw != null) initial = raw;
  } catch {
    /* ignore malformed/unavailable storage */
  }

  const draft = ref<string>(initial);

  watch(draft, (value) => {
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {
      /* ignore quota/unavailable storage */
    }
  });

  return { draft };
});
