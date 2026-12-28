// Campaign-notes: types shared by the pure dataset/logic, the composable and the
// UI. Everything here is derived read-only from the player's own Client.txt log
// the app already tails (zone-generation + level-up lines). Nothing is written
// back to the game or any account.

import type { Anchor, Widget } from "@/web/overlay/interfaces";

/**
 * A level-gated gem / skill reminder for a zone.
 *
 * `level` is the character level at which the reminder becomes relevant, so the
 * logic can surface "slot this now" versus "coming up next" as the player
 * levels. Reminders are stored ascending by `level` inside a {@link CampaignNote}.
 */
export interface GemReminder {
  /** Character level at (or above) which this reminder is considered unlocked. */
  level: number;
  /** The gem / skill / setup to slot, e.g. "Add a second support to your main skill". */
  gem: string;
  /** Optional one-line rationale shown on hover / under the reminder. */
  note?: string;
}

/**
 * One campaign note: the short "what to do here" guidance plus gem reminders for
 * a single zone, keyed by the internal area id the log exposes.
 */
export interface CampaignNote {
  /**
   * Internal area id, lower-cased, exactly as the app stores `zoneName`
   * (e.g. "g1_1"). The zone-generation log line prints it with original case
   * ("G1_1"); the logic lower-cases before matching so either form works.
   */
  area: string;
  /** Act this zone belongs to (1-3 for the current PoE2 campaign; Cruel reuses them). */
  act: number;
  /** Human-readable zone name, e.g. "The Riverbank". */
  zone: string;
  /** Short, imperative what-to-do note for this zone. */
  note: string;
  /** Level-gated gem / skill reminders, ascending by `level`. */
  gems?: GemReminder[];
}

/**
 * The live selection the composable exposes and the panel renders: the note for
 * the current area correlated against the current character level.
 */
export interface CampaignSelection {
  /** The matched note, or a synthetic fallback when the area is unknown. */
  note: CampaignNote;
  /** True when `note` came from the dataset; false for the inferred fallback. */
  known: boolean;
  /** Reminders already unlocked at the current level (level <= current). */
  unlockedGems: GemReminder[];
  /** The next reminder not yet unlocked, if any (lowest level > current). */
  nextGem?: GemReminder;
  /** Character level used to compute this selection. */
  level: number;
}

/** The streaming tracker's snapshot after ingesting log lines. */
export interface CampaignState {
  /** Current internal area id (lower-cased), once a zone line has been seen. */
  area?: string;
  /** Monster/area level of the current zone, from its zone-generation line. */
  areaLevel?: number;
  /** Last observed character level (defaults to 1 until a level-up is seen). */
  level: number;
  /** The note/gem selection derived from `area` + `level`. */
  selection: CampaignSelection;
}

export interface CampaignParseOptions {
  /**
   * Localised level-up matcher, mirroring `CLIENT_STRINGS.LOG_LEVEL_UP`. Must
   * expose a named `level` group. Defaults to the English PoE2 string.
   */
  levelUpRe?: RegExp;
}

/** A stateful streaming parser that keeps area/level context between batches. */
export interface CampaignTracker {
  /** Feed one or more raw log lines; returns the current state afterwards. */
  push(input: string | string[]): CampaignState;
  /** Current state without feeding new lines. */
  current(): CampaignState;
  /** Forget all accumulated area/level context (back to defaults). */
  reset(): void;
}

/** Overlay widget config for the campaign-notes panel. */
export interface CampaignNotesWidget extends Widget {
  anchor: Anchor;
}
