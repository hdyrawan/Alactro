import { getCurrentInstance, onBeforeUnmount, readonly, ref } from "vue";
import { Host } from "@/web/background/IPC";
import type { TradeWhisper } from "@ipc/types";

export interface TradeToastEntry {
  id: number;
  whisper: TradeWhisper;
  receivedAt: number;
}

export interface UseTradeToastOptions {
  /** Maximum number of toasts kept in the queue (oldest dropped). */
  max?: number;
}

/**
 * Subscribe to incoming trade whispers coming from the main-process
 * `ClientLogTailer` and expose a small reactive queue of recent whispers.
 *
 * Read-only: this only observes events the host already broadcasts. It never
 * sends input to the game. It stays inert if the `trade-whisper` event is not
 * wired up yet, so it is safe to mount ahead of the main-process feature.
 */
export function useTradeToast(options: UseTradeToastOptions = {}) {
  const max = Math.max(1, options.max ?? 5);
  const entries = ref<TradeToastEntry[]>([]);
  let nextId = 0;

  function push(whisper: TradeWhisper): void {
    // Only surface incoming buy requests; outgoing whispers are our own.
    if (!whisper || whisper.direction !== "incoming") return;
    const next = [
      ...entries.value,
      { id: nextId++, whisper, receivedAt: Date.now() },
    ];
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
    controller = Host.onEvent("MAIN->CLIENT::trade-whisper", push);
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
