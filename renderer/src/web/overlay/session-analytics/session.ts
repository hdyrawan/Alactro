// Pure session/map analytics core. No I/O, no game memory, no input automation:
// it only transforms a sequence of zone-enter events the app already derives
// from Client.txt into aggregate session statistics.

import type {
  MapRun,
  SessionOptions,
  SessionStats,
  ZoneEnterEvent,
} from "./types";

/** Default idle/logout threshold: 30 minutes. */
export const DEFAULT_IDLE_GAP_MS = 30 * 60 * 1000;

const MS_PER_HOUR = 60 * 60 * 1000;

/**
 * Whether an area id is a playable "map" rather than a town or hideout.
 *
 * This mirrors the repo's existing area-type rule in
 * `renderer/src/web/client-log/client-log.ts`, which skips any zone whose id
 * contains "town" or "hideout" for level tracking. Matching is case-insensitive:
 * the client log lowercases ids, while a raw "Generating level ... area" line
 * keeps the original case (e.g. "G1_town").
 *
 * Caveat: exactly like that rule, every other zone counts as a "map", including
 * campaign act areas (e.g. "G1_1"). The repo has no maps-only classifier, so
 * this is the closest reusable notion of "a playable area".
 */
export function isMapArea(areaId: string): boolean {
  const id = areaId.toLowerCase();
  return !(id.includes("town") || id.includes("hideout"));
}

function emptyStats(): SessionStats {
  return {
    mapRuns: 0,
    maps: [],
    totalMapMs: 0,
    totalTownMs: 0,
    activeSessionMs: 0,
    idleMs: 0,
    mapsPerHour: 0,
    avgMapMs: 0,
    currentMapElapsedMs: 0,
  };
}

/**
 * Compute read-only session statistics from a sequence of zone-enter events.
 *
 * Each event marks the moment the player entered an area; the player is assumed
 * to stay there until the next event (or until `now` for the last event). From
 * these segments we derive per-map durations, the map-run count, maps/hour, the
 * total active session time and the current-map elapsed time.
 *
 * Rules:
 *  - Town/hideout segments are excluded from map durations (but their bounded
 *    time still counts as active session time).
 *  - A town/hideout trip does NOT end the current run, so re-entering the same
 *    map id continues that run (its duration accumulates, `visits` increments).
 *    Entering a different map id starts a new run.
 *  - A segment longer than `idleGapMs` is an idle/logout gap: only the first
 *    `idleGapMs` counts, the remainder is excluded as idle. If the final (open)
 *    segment exceeds `idleGapMs`, the session is considered idle and no current
 *    map is reported.
 *
 * Pure: it sorts a copy of the input and returns a fresh object each call.
 */
export function computeSession(
  events: ZoneEnterEvent[],
  now: number,
  options: SessionOptions = {},
): SessionStats {
  const idleGapMs = Math.max(0, options.idleGapMs ?? DEFAULT_IDLE_GAP_MS);

  // Defensive: callers may feed out-of-order or malformed batches.
  const sorted = events
    .filter((e) => Number.isFinite(e.at))
    .slice()
    .sort((a, b) => a.at - b.at);

  if (!sorted.length) return emptyStats();

  const stats = emptyStats();
  stats.sessionStartAt = sorted[0].at;

  const maps: MapRun[] = [];
  let currentRun: MapRun | undefined;

  for (let i = 0; i < sorted.length; i++) {
    const ev = sorted[i];
    const end = i + 1 < sorted.length ? sorted[i + 1].at : now;
    const raw = Math.max(0, end - ev.at);
    const counted = Math.min(raw, idleGapMs);

    stats.idleMs += raw - counted;
    stats.activeSessionMs += counted;

    if (isMapArea(ev.areaId)) {
      if (stats.firstMapAt === undefined) stats.firstMapAt = ev.at;
      stats.totalMapMs += counted;

      if (currentRun && currentRun.mapId === ev.areaId) {
        // Re-entry (e.g. after a town trip) or a re-rolled same-id instance:
        // continue the current run rather than starting a new one.
        currentRun.durationMs += counted;
        currentRun.visits += 1;
      } else {
        currentRun = {
          mapId: ev.areaId,
          areaLevel: ev.areaLevel,
          startedAt: ev.at,
          durationMs: counted,
          visits: 1,
        };
        maps.push(currentRun);
      }
    } else {
      // Town/hideout: excluded from map durations, still active session time.
      // Does not end the current run (preserves re-entry grouping).
      stats.totalTownMs += counted;
    }
  }

  stats.maps = maps;
  stats.mapRuns = maps.length;
  stats.avgMapMs = maps.length ? stats.totalMapMs / maps.length : 0;
  stats.mapsPerHour =
    stats.activeSessionMs > 0
      ? maps.length / (stats.activeSessionMs / MS_PER_HOUR)
      : 0;

  // The "current map" is the in-progress run, unless the final open segment has
  // run past the idle threshold (player left the game sitting idle / logged out).
  const last = sorted[sorted.length - 1];
  const sessionIdle = now - last.at > idleGapMs;
  if (currentRun && !sessionIdle) {
    stats.currentMapId = currentRun.mapId;
    stats.currentMapElapsedMs = currentRun.durationMs;
  }

  return stats;
}
