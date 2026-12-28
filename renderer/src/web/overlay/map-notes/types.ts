// Map-notes: types shared by the pure parser/store, the composable and the UI.
//
// This feature stores ONLY the player's own free-text notes, keyed by the area
// id the client log already exposes. It bakes in no PoE2 map/mod dataset: every
// line of advice shown is something the user typed. State is derived read-only
// from the `Generating level N area "ID"` zone line the app already tails for
// the campaign-notes and death-recap panels. Nothing is written to the game.

import type { Anchor, Widget } from "@/web/overlay/interfaces";

/** A single user-authored note for one area, persisted locally. */
export interface MapNote {
  /** Normalised (trimmed, lower-cased) area id used as the lookup key. */
  area: string;
  /** Area id as last seen in the log, for display (original case). */
  label: string;
  /** The user's note text (trimmed, never empty once stored). */
  note: string;
  /** Epoch millis of the last edit, for ordering the saved list. */
  updatedAt: number;
}

/** The streaming parser's snapshot after ingesting log lines. */
export interface MapState {
  /** Current normalised area id, once a zone line has been seen. */
  area?: string;
  /** Current area id in its original case, for display. */
  label?: string;
  /** Monster/area level of the current zone, from its zone line. */
  areaLevel?: number;
}

/** A stateful streaming parser that keeps the current area between batches. */
export interface MapTracker {
  /** Feed one or more raw log lines; returns the current state afterwards. */
  push(input: string | string[]): MapState;
  /** Current state without feeding new lines. */
  current(): MapState;
  /** Forget the accumulated area context. */
  reset(): void;
}

/** Overlay widget config for the map-notes panel. */
export interface MapNotesWidget extends Widget {
  anchor: Anchor;
}
