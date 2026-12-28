// Whisper-log: types shared by the pure store, the composable and the UI.
//
// This feature keeps a scrollable history of INCOMING trade whispers the player
// receives (buyers asking to buy an item), the persistent counterpart to the
// transient `trade-toast`. It derives read-only from the `trade-whisper` events
// the main-process client-log tailer already broadcasts. Nothing is written to
// the game, and the history is held in memory only (never persisted) for privacy.

import type { TradeWhisper } from "@ipc/types";
import type { Anchor, Widget } from "@/web/overlay/interfaces";

/** One captured incoming whisper, wrapped with a stable id for list rendering. */
export interface WhisperLogEntry {
  /** Monotonic id, unique within a store instance, for `:key` stability. */
  id: number;
  /** The incoming whisper as broadcast by the host. */
  whisper: TradeWhisper;
  /** Epoch millis the entry was recorded, for display ordering. */
  receivedAt: number;
}

/** Overlay widget config for the whisper-log panel. */
export interface WhisperLogWidget extends Widget {
  anchor: Anchor;
}
