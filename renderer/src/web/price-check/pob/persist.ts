import { createGlobalState } from "@vueuse/core";
import { ref, watch } from "vue";
import type { PobBuildData } from "./types";
import { isPobBuildData } from "./pob-model";

const STORAGE_KEY = "alactro.pobBuild";

/**
 * App-wide store for the imported PoB build, persisted to localStorage. Mirrors
 * the saved-searches persist pattern: host-side persistence lives here so the
 * pure model stays testable. The stored value is guarded by
 * {@link isPobBuildData}, so a corrupt/foreign value can never reach the UI.
 */
export const usePobBuild = createGlobalState(() => {
  const build = ref<PobBuildData | null>(null);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isPobBuildData(parsed)) build.value = parsed;
    }
  } catch {
    /* ignore malformed/unavailable storage */
  }

  watch(
    build,
    (value) => {
      try {
        if (value) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
        } else {
          localStorage.removeItem(STORAGE_KEY);
        }
      } catch {
        /* ignore quota/unavailable storage */
      }
    },
    { deep: true },
  );

  function setBuild(next: PobBuildData | null): void {
    build.value = next;
  }

  function clear(): void {
    build.value = null;
  }

  return { build, setBuild, clear };
});
