import { getCurrentInstance, onBeforeUnmount, readonly, ref } from "vue";
import { Host } from "@/web/background/IPC";
import { createWhisperLog } from "./store";
import type { WhisperLogEntry } from "./types";

export interface UseWhisperLogOptions {
  /** Maximum number of whispers kept in the log (oldest dropped past it). */
  max?: number;
}

/**
 * Subscribe to incoming trade whispers coming from the main-process
 * `ClientLogTailer` and expose a persistent, capped reactive log of them.
 *
 * Read-only: this only observes events the host already broadcasts. It never
 * sends input to the game. It stays inert if the `trade-whisper` event is not
 * wired up yet, so it is safe to mount ahead of the main-process feature. The
 * log is held in memory only and is not persisted, for privacy.
 */
export function useWhisperLog(options: UseWhisperLogOptions = {}) {
  const log = createWhisperLog(options.max ?? 200);
  // Re-expose the store's list as a plain ref so the readonly wrapper below is
  // the only thing the UI can mutate through.
  const entries = ref<WhisperLogEntry[]>(log.entries.value);

  function clear(): void {
    log.clear();
    entries.value = log.entries.value;
  }

  let controller: AbortController | undefined;
  try {
    controller = Host.onEvent("MAIN->CLIENT::trade-whisper", (whisper) => {
      log.add(whisper);
      entries.value = log.entries.value;
    });
  } catch {
    // Event contract not available in this host build; log stays empty.
    controller = undefined;
  }

  if (getCurrentInstance()) {
    onBeforeUnmount(() => controller?.abort());
  }

  return {
    entries: readonly(entries),
    clear,
    stop: () => controller?.abort(),
  };
}
