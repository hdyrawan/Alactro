import { getCurrentInstance, onBeforeUnmount, readonly, ref } from "vue";
import { Host } from "@/web/background/IPC";
import { createDeathTracker } from "./death-parse";
import type { DeathParseOptions, DeathRecapEntry } from "./types";

export interface UseDeathRecapOptions extends DeathParseOptions {
  /** Maximum number of deaths kept in the queue (oldest dropped). */
  max?: number;
}

/**
 * Observe the player's deaths by parsing the raw Client.txt line stream the
 * host already broadcasts for tailing features (the same `MAIN->CLIENT::game-log`
 * batches the overlay feeds to the client-log/XP tracker). A stateful
 * {@link createDeathTracker} keeps zone/level context across batches so each
 * death is attributed correctly.
 *
 * Read-only: it only observes lines the host already emits (gated by the user's
 * `readClientLog` opt-in) and never sends input to the game. It stays inert if
 * the `game-log` event is not wired up, so it is safe to mount early.
 */
export function useDeathRecap(options: UseDeathRecapOptions = {}) {
  const max = Math.max(1, options.max ?? 10);
  const entries = ref<DeathRecapEntry[]>([]);
  const tracker = createDeathTracker(options);
  let nextId = 0;

  function ingest(lines: string[]): void {
    if (!Array.isArray(lines)) return;
    const deaths = tracker.push(lines);
    if (!deaths.length) return;
    const next = [...entries.value];
    for (const death of deaths) {
      next.push({ id: nextId++, death, receivedAt: Date.now() });
    }
    // Keep only the most recent `max` entries.
    entries.value = next.slice(-max);
  }

  function dismiss(id: number): void {
    entries.value = entries.value.filter((entry) => entry.id !== id);
  }

  function clear(): void {
    entries.value = [];
  }

  let controller: AbortController | undefined;
  try {
    controller = Host.onEvent("MAIN->CLIENT::game-log", (payload) => {
      ingest(payload.lines);
    });
  } catch {
    // Event contract not available in this host build; queue stays empty.
    controller = undefined;
  }

  if (getCurrentInstance()) {
    onBeforeUnmount(() => controller?.abort());
  }

  return {
    entries: readonly(entries),
    dismiss,
    clear,
    stop: () => controller?.abort(),
  };
}
