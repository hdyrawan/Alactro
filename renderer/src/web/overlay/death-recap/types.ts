// Death-recap: types shared by the pure parser, the composable and the UI.
// Everything here is derived read-only from the player's own Client.txt log the
// app already tails. Nothing is written back to the game or any account.

import type { Anchor, Widget } from "@/web/overlay/interfaces";

/**
 * A single player death reconstructed from the Client.txt log stream.
 *
 * Only `at` is guaranteed: the game's "has been slain." line carries just the
 * timestamp and the character name. `level` and `area` are correlated from the
 * most recent level-up / zone-generation lines seen in the same stream, so they
 * are absent until those lines have been observed. `cause` is only ever set if a
 * line actually exposes a killer (the standard PoE2 death line does not).
 */
export interface DeathEvent {
  /** Epoch milliseconds (local time) taken from the death line's timestamp. */
  at: number;
  /** The slain character's name, as printed on the death line. */
  character?: string;
  /** The character's last observed level, if a level-up line was seen. */
  level?: number;
  /** Internal area id of the last generated zone, e.g. "G2_1" (same id the app
   *  uses for `zoneName`). Absent until a zone-generation line is seen. */
  area?: string;
  /** Monster/area level of that zone, from the zone-generation line. */
  areaLevel?: number;
  /** Killing blow / cause, only when the log line exposes one. */
  cause?: string;
  /** The raw death line that produced this event. */
  raw: string;
}

/** What {@link parseDeathLine} can recover from a single death line alone. */
export interface DeathLineInfo {
  at: number;
  character: string;
  cause?: string;
  raw: string;
}

export interface DeathParseOptions {
  /**
   * Localised level-up matcher, mirroring `CLIENT_STRINGS.LOG_LEVEL_UP`. Must
   * expose named groups `char_name` and `level`. Defaults to the English PoE2
   * string. Pass the active locale's regex to correlate levels in that locale.
   */
  levelUpRe?: RegExp;
}

/** A stateful streaming parser that keeps zone/level context between batches. */
export interface DeathTracker {
  /** Feed one or more raw log lines; returns any death events they completed. */
  push(input: string | string[]): DeathEvent[];
  /** Forget all accumulated zone/level context. */
  reset(): void;
}

/** One entry in the recent-deaths queue the UI renders. */
export interface DeathRecapEntry {
  id: number;
  death: DeathEvent;
  receivedAt: number;
}

/** Overlay widget config for the death-recap panel. */
export interface DeathRecapWidget extends Widget {
  anchor: Anchor;
}
