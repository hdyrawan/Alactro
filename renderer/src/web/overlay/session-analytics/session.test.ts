import { describe, it, expect } from "vitest";
import {
  computeSession,
  isMapArea,
  DEFAULT_IDLE_GAP_MS,
} from "./session";
import type { ZoneEnterEvent } from "./types";

const MIN = 60_000;
const HOUR = 60 * MIN;

/** Build a zone-enter event at a given minute offset from an arbitrary base. */
const BASE = 1_700_000_000_000;
function ev(areaId: string, minutes: number, areaLevel = 70): ZoneEnterEvent {
  return { areaId, areaLevel, at: BASE + minutes * MIN };
}

describe("isMapArea", () => {
  it("treats ordinary area ids as maps", () => {
    expect(isMapArea("G2_1")).toBe(true);
    expect(isMapArea("G1_1")).toBe(true);
    expect(isMapArea("MapWorldsCrypt")).toBe(true);
  });

  it("treats town and hideout ids as non-maps (case-insensitive)", () => {
    expect(isMapArea("G1_town")).toBe(false);
    expect(isMapArea("G1_TOWN")).toBe(false);
    expect(isMapArea("1_Hideout")).toBe(false);
    expect(isMapArea("MyHideOut")).toBe(false);
  });
});

describe("computeSession", () => {
  it("returns an empty session for no events", () => {
    const s = computeSession([], BASE + 10 * MIN);
    expect(s.mapRuns).toBe(0);
    expect(s.maps).toEqual([]);
    expect(s.activeSessionMs).toBe(0);
    expect(s.mapsPerHour).toBe(0);
    expect(s.avgMapMs).toBe(0);
    expect(s.currentMapId).toBeUndefined();
    expect(s.currentMapElapsedMs).toBe(0);
    expect(s.sessionStartAt).toBeUndefined();
  });

  it("measures a single open-ended map run against `now`", () => {
    const s = computeSession([ev("G2_1", 0, 65)], BASE + 10 * MIN);
    expect(s.mapRuns).toBe(1);
    expect(s.totalMapMs).toBe(10 * MIN);
    expect(s.activeSessionMs).toBe(10 * MIN);
    expect(s.maps[0]).toMatchObject({
      mapId: "G2_1",
      areaLevel: 65,
      durationMs: 10 * MIN,
      visits: 1,
    });
    expect(s.currentMapId).toBe("G2_1");
    expect(s.currentMapElapsedMs).toBe(10 * MIN);
    // 1 map in 10 minutes = 6 maps/hour.
    expect(s.mapsPerHour).toBeCloseTo(6, 5);
    expect(s.avgMapMs).toBe(10 * MIN);
    expect(s.sessionStartAt).toBe(BASE);
    expect(s.firstMapAt).toBe(BASE);
  });

  it("counts distinct maps and excludes town-trip time from map durations", () => {
    // A (0-10) -> town (10-12) -> B (12-20, open).
    const events = [
      ev("G2_1", 0),
      ev("G1_town", 10, 1),
      ev("G3_2", 12),
    ];
    const s = computeSession(events, BASE + 20 * MIN);
    expect(s.mapRuns).toBe(2);
    expect(s.maps.map((m) => m.mapId)).toEqual(["G2_1", "G3_2"]);
    expect(s.maps[0].durationMs).toBe(10 * MIN);
    expect(s.maps[1].durationMs).toBe(8 * MIN);
    expect(s.totalMapMs).toBe(18 * MIN);
    expect(s.totalTownMs).toBe(2 * MIN);
    expect(s.activeSessionMs).toBe(20 * MIN);
    expect(s.currentMapId).toBe("G3_2");
    expect(s.currentMapElapsedMs).toBe(8 * MIN);
  });

  it("continues the same run when a map is re-entered after a town trip", () => {
    // A (0-10) -> town (10-12) -> A again (12-18, open).
    const events = [
      ev("G2_1", 0),
      ev("G1_town", 10, 1),
      ev("G2_1", 12),
    ];
    const s = computeSession(events, BASE + 18 * MIN);
    expect(s.mapRuns).toBe(1);
    expect(s.maps[0]).toMatchObject({
      mapId: "G2_1",
      visits: 2,
      durationMs: 16 * MIN, // 10 + 6, town excluded
    });
    expect(s.totalMapMs).toBe(16 * MIN);
    expect(s.totalTownMs).toBe(2 * MIN);
    expect(s.currentMapId).toBe("G2_1");
    expect(s.currentMapElapsedMs).toBe(16 * MIN);
  });

  it("reports no current map while sitting in town between runs", () => {
    // A (0-10) -> town (10, open).
    const s = computeSession(
      [ev("G2_1", 0), ev("G1_hideout", 10, 1)],
      BASE + 15 * MIN,
    );
    expect(s.mapRuns).toBe(1);
    expect(s.totalMapMs).toBe(10 * MIN);
    expect(s.totalTownMs).toBe(5 * MIN);
    // Current run id is retained (the map you'd return to) ...
    expect(s.currentMapId).toBe("G2_1");
    // ... but elapsed is the map time only, not the town trip.
    expect(s.currentMapElapsedMs).toBe(10 * MIN);
  });

  it("produces no map runs for a town/hideout-only session", () => {
    const s = computeSession([ev("G1_town", 0, 1)], BASE + 5 * MIN);
    expect(s.mapRuns).toBe(0);
    expect(s.totalMapMs).toBe(0);
    expect(s.totalTownMs).toBe(5 * MIN);
    expect(s.activeSessionMs).toBe(5 * MIN);
    expect(s.currentMapId).toBeUndefined();
    expect(s.currentMapElapsedMs).toBe(0);
    expect(s.mapsPerHour).toBe(0);
  });

  it("caps an idle/logout gap at the idle threshold and tracks excluded time", () => {
    // A (0 -> +3h), then B for 5 min. The 3h gap is mostly idle.
    const events = [ev("G2_1", 0), ev("G3_2", 180)];
    const s = computeSession(events, BASE + 185 * MIN);
    expect(s.mapRuns).toBe(2);
    // A's segment is 3h raw, capped to the 30-min default.
    expect(s.maps[0].durationMs).toBe(DEFAULT_IDLE_GAP_MS);
    expect(s.maps[1].durationMs).toBe(5 * MIN);
    expect(s.totalMapMs).toBe(DEFAULT_IDLE_GAP_MS + 5 * MIN);
    expect(s.idleMs).toBe(180 * MIN - DEFAULT_IDLE_GAP_MS);
    expect(s.activeSessionMs).toBe(DEFAULT_IDLE_GAP_MS + 5 * MIN);
  });

  it("clears the current map when the final segment has gone idle", () => {
    // Entered A 2 hours ago and nothing since: the session is idle now.
    const s = computeSession([ev("G2_1", 0)], BASE + 2 * HOUR);
    expect(s.mapRuns).toBe(1);
    expect(s.maps[0].durationMs).toBe(DEFAULT_IDLE_GAP_MS); // capped
    expect(s.currentMapId).toBeUndefined();
    expect(s.currentMapElapsedMs).toBe(0);
  });

  it("honours a custom idle threshold", () => {
    const s = computeSession([ev("G2_1", 0)], BASE + 20 * MIN, {
      idleGapMs: 10 * MIN,
    });
    expect(s.maps[0].durationMs).toBe(10 * MIN);
    expect(s.idleMs).toBe(10 * MIN);
    expect(s.currentMapId).toBeUndefined(); // 20min tail > 10min threshold
  });

  it("sorts out-of-order events before computing", () => {
    const events = [ev("G3_2", 12), ev("G2_1", 0), ev("G1_town", 10, 1)];
    const s = computeSession(events, BASE + 20 * MIN);
    expect(s.sessionStartAt).toBe(BASE);
    expect(s.maps.map((m) => m.mapId)).toEqual(["G2_1", "G3_2"]);
    expect(s.maps[0].durationMs).toBe(10 * MIN);
  });

  it("computes maps/hour and average across several runs", () => {
    // Three 10-minute maps back to back = 30 min, 6 maps/hour.
    const events = [ev("G2_1", 0), ev("G3_2", 10), ev("G4_3", 20)];
    const s = computeSession(events, BASE + 30 * MIN);
    expect(s.mapRuns).toBe(3);
    expect(s.avgMapMs).toBe(10 * MIN);
    expect(s.mapsPerHour).toBeCloseTo(6, 5);
  });

  it("treats a different map entered directly as a new run", () => {
    // No town between: A then B are two runs.
    const s = computeSession(
      [ev("G2_1", 0), ev("G3_2", 5)],
      BASE + 10 * MIN,
    );
    expect(s.mapRuns).toBe(2);
    expect(s.maps.map((m) => m.mapId)).toEqual(["G2_1", "G3_2"]);
  });
});
