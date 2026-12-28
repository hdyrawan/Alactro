// Pure map-area tracker. Reads only the zone-generation line the host already
// tails (the same `Generating level N area "ID" with seed S` line the
// campaign-notes and death-recap parsers consume) to follow which area the
// player is currently in. No game memory, no input automation, no network:
// just raw log strings -> the current area id.

import type { MapState, MapTracker } from "./types";

// Whole Client.txt line: timestamp + millis + source tag + "[LVL Client id]" +
// message body. Mirrors LINE_RE in campaign-notes.ts / client-log.ts.
const LINE_RE =
  /^(?<datetime>\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}) \d+ [a-f0-9]+ \[\S+ \S+ \S+\] (?<text>.*)$/;

// Area-generation line. English in every client locale, so one pattern covers
// all languages. The captured id matches the app's `zoneName`.
const ZONE_RE =
  /^Generating level (?<areaLevel>\d+) area "(?<area>[^"]*)" with seed \d+$/;

/** Lower-case + trim an area id so lookups are case-insensitive. */
export function normalizeArea(area: string): string {
  return area.trim().toLowerCase();
}

function toLines(input: string | string[]): string[] {
  const arr = Array.isArray(input) ? input : [input];
  return arr.map((l) => l.trim()).filter((l) => l.length > 0);
}

interface TrackerState {
  area?: string;
  label?: string;
  areaLevel?: number;
}

function applyLine(state: TrackerState, line: string): void {
  const lineMatch = LINE_RE.exec(line);
  if (!lineMatch?.groups) return;

  const zone = ZONE_RE.exec(lineMatch.groups.text);
  if (!zone?.groups) return;

  const raw = zone.groups.area;
  state.label = raw.trim();
  state.area = normalizeArea(raw);
  const lvl = Number.parseInt(zone.groups.areaLevel, 10);
  state.areaLevel = Number.isFinite(lvl) ? lvl : undefined;
}

function snapshot(state: TrackerState): MapState {
  const out: MapState = {};
  if (state.area !== undefined) out.area = state.area;
  if (state.label !== undefined) out.label = state.label;
  if (state.areaLevel !== undefined) out.areaLevel = state.areaLevel;
  return out;
}

/**
 * A stateful streaming tracker. Keeps the current area across `push` calls, so a
 * zone change in one log batch is still reflected when the next batch arrives.
 */
export function createMapTracker(): MapTracker {
  let state: TrackerState = {};
  return {
    push(input) {
      for (const line of toLines(input)) applyLine(state, line);
      return snapshot(state);
    },
    current() {
      return snapshot(state);
    },
    reset() {
      state = {};
    },
  };
}
