import { getCurrentInstance, onBeforeUnmount, readonly, ref } from "vue";
import { Host } from "@/web/background/IPC";
import { createMapTracker } from "./map-parse";
import type { MapState } from "./types";

/**
 * Follow the player's current area by parsing the raw Client.txt line stream the
 * host already broadcasts for tailing features (the same `MAIN->CLIENT::game-log`
 * batches the client-log, death-recap and campaign-notes panels consume). The
 * stateful {@link createMapTracker} keeps the current area across batches.
 *
 * Read-only: it only observes lines the host already emits (gated by the user's
 * client-log opt-in) and never sends input to the game. It stays inert if the
 * `game-log` event is not wired up, so it is safe to mount early.
 */
export function useMapTracker() {
  const tracker = createMapTracker();
  const state = ref<MapState>({});

  function ingest(lines: string[]): void {
    if (!Array.isArray(lines)) return;
    state.value = tracker.push(lines);
  }

  let controller: AbortController | undefined;
  try {
    controller = Host.onEvent("MAIN->CLIENT::game-log", (payload) => {
      ingest(payload.lines);
    });
  } catch {
    // Event contract not available in this host build; state stays empty.
    controller = undefined;
  }

  if (getCurrentInstance()) {
    onBeforeUnmount(() => controller?.abort());
  }

  return {
    state: readonly(state),
    stop: () => controller?.abort(),
  };
}
