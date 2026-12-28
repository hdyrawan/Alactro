import { describe, it, expect } from "vitest";
import { createMapTracker, normalizeArea } from "./map-parse";

// Real-shaped PoE2 Client.txt zone lines (same shape as the campaign-notes and
// death-recap fixtures). The host trims each line before forwarding, so these
// carry no trailing CR. The id inside the quotes is whatever the client emits;
// the parser is agnostic to its exact spelling.
const ZONE_MAP =
  '2026/04/26 10:00:00 1785290000 2caa22d2 [DEBUG Client 443804] Generating level 74 area "MapWorlds_Augury" with seed 123';
const ZONE_HIDEOUT =
  '2026/04/26 10:05:00 1785290500 2caa22d2 [DEBUG Client 443804] Generating level 1 area "Hideout_Felled" with seed 7';
const UNRELATED =
  '2026/04/26 10:06:00 1785290600 2caa22d2 [INFO Client 443804] : someone (Witch) is now level 90';

describe("normalizeArea", () => {
  it("lower-cases and trims", () => {
    expect(normalizeArea("  MapWorlds_Augury ")).toBe("mapworlds_augury");
  });
});

describe("createMapTracker", () => {
  it("captures area id (normalised) and area level from a zone line", () => {
    const t = createMapTracker();
    const state = t.push(ZONE_MAP);
    expect(state.area).toBe("mapworlds_augury");
    expect(state.label).toBe("MapWorlds_Augury");
    expect(state.areaLevel).toBe(74);
  });

  it("ignores lines that are not zone-generation lines", () => {
    const t = createMapTracker();
    expect(t.push(UNRELATED)).toEqual({});
  });

  it("keeps the latest area across separate push batches", () => {
    const t = createMapTracker();
    t.push([ZONE_MAP]);
    const state = t.push([UNRELATED, ZONE_HIDEOUT]);
    expect(state.area).toBe("hideout_felled");
    expect(state.label).toBe("Hideout_Felled");
    expect(state.areaLevel).toBe(1);
  });

  it("reset forgets the current area", () => {
    const t = createMapTracker();
    t.push(ZONE_MAP);
    t.reset();
    expect(t.current()).toEqual({});
  });
});
