// Session-analytics: types shared by the pure core, the composable and the UI.
// Everything here is derived read-only from the player's own Client.txt log the
// app already tails. Nothing is written back to the game or any account.

import type { Anchor, Widget } from "@/web/overlay/interfaces";

/**
 * A single "entered an area" event, as recovered from a Client.txt
 * zone-generation line. The pure core consumes a sequence of these and knows
 * nothing about log lines or I/O.
 */
export interface ZoneEnterEvent {
  /** Internal area id, e.g. "G2_1" or "G1_town" (same id the app uses for
   *  `zoneName`). Case is preserved; map/town detection is case-insensitive. */
  areaId: string;
  /** Monster/area level from the zone-generation line. */
  areaLevel: number;
  /** Epoch milliseconds (local time) taken from the line's timestamp. */
  at: number;
}

/**
 * One map run this session. A run spans the time from entering a map until a
 * *different* map is entered; town/hideout trips in between do not end it, so
 * returning to the same map continues the same run (see {@link computeSession}).
 */
export interface MapRun {
  /** Area id of the map for this run. */
  mapId: string;
  /** Area level recorded when the run first started. */
  areaLevel: number;
  /** Epoch ms the run started (first entry into this map). */
  startedAt: number;
  /** Active time spent in the map for this run (town trips excluded). */
  durationMs: number;
  /** How many times this map was entered within the run (1 + re-entries). */
  visits: number;
}

/** Aggregate, read-only session statistics derived from the zone events. */
export interface SessionStats {
  /** Number of map runs this session. */
  mapRuns: number;
  /** Per-run detail, in the order the runs started. */
  maps: MapRun[];
  /** Total active time spent in map areas (town/hideout and idle excluded). */
  totalMapMs: number;
  /** Total active time spent in town/hideout areas (idle excluded). */
  totalTownMs: number;
  /** Active wall-clock session time (map + town, idle/logout gaps excluded). */
  activeSessionMs: number;
  /** Time excluded as idle/logout (segment time beyond the idle threshold). */
  idleMs: number;
  /** Map runs per active hour. 0 when there is no active time yet. */
  mapsPerHour: number;
  /** Mean active time per map run. 0 when there are no runs. */
  avgMapMs: number;
  /** Map id of the in-progress run, unless the session has gone idle. */
  currentMapId?: string;
  /** Active time in the current run so far. 0 when there is no current run. */
  currentMapElapsedMs: number;
  /** Epoch ms of the first observed event. */
  sessionStartAt?: number;
  /** Epoch ms the first map was entered. */
  firstMapAt?: number;
}

export interface SessionOptions {
  /**
   * Any single segment longer than this (ms) is treated as an idle/logout gap:
   * only the first `idleGapMs` of it counts toward active time, the rest is
   * excluded. Also used to decide whether the session has gone idle (which
   * clears the "current map"). Defaults to {@link DEFAULT_IDLE_GAP_MS}.
   */
  idleGapMs?: number;
}

/** Overlay widget config for the session-analytics panel. */
export interface SessionAnalyticsWidget extends Widget {
  anchor: Anchor;
}
