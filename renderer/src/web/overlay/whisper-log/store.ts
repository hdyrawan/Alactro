// Pure, reactive store of received incoming trade whispers. No I/O here: the
// composable wires up the host subscription so this module stays unit-testable.
// Newest entries are kept at the front and the list is hard-capped, so a long
// trading session cannot grow memory without bound. The history lives in memory
// only; whisper contents are never written to localStorage, for privacy.

import { ref, type Ref } from "vue";
import type { TradeWhisper } from "@ipc/types";
import type { WhisperLogEntry } from "./types";

export interface WhisperLog {
  /** Reactive list of captured whispers, newest first. */
  entries: Ref<WhisperLogEntry[]>;
  /** Record an incoming whisper; non-incoming and malformed input is ignored. */
  add(w: TradeWhisper, now?: number): void;
  /** Forget every captured whisper. */
  clear(): void;
}

export function createWhisperLog(max = 200): WhisperLog {
  // Guard the cap so a bad caller value cannot disable the bound.
  const cap = Math.max(1, max);
  const entries = ref<WhisperLogEntry[]>([]);
  let nextId = 0;

  function add(w: TradeWhisper, now = Date.now()): void {
    // Only surface incoming buy requests; drop outgoing or malformed objects.
    if (!w || w.direction !== "incoming" || typeof w.player !== "string") return;
    const entry: WhisperLogEntry = { id: nextId++, whisper: w, receivedAt: now };
    // Prepend newest-first, then drop the oldest beyond the cap.
    entries.value = [entry, ...entries.value].slice(0, cap);
  }

  function clear(): void {
    entries.value = [];
  }

  return { entries, add, clear };
}
