import { describe, it, expect } from "vitest";
import {
  selectCampaignNote,
  findNote,
  fallbackNoteFor,
  hasAdvanced,
  normalizeArea,
  createCampaignTracker,
} from "./campaign-notes";
import type { CampaignNote } from "./types";

// Real-shaped PoE2 Client.txt lines (same shape as death-recap's fixtures). The
// host trims each line before forwarding, so these carry no trailing CR.
const ZONE_G1_1 =
  '2025/09/11 18:24:17 167845515 2caa1afc [DEBUG Client 438888] Generating level 1 area "G1_1" with seed 3515667606';
const ZONE_G1_TOWN =
  '2026/04/26 09:28:58 1785282093 2caa22d2 [DEBUG Client 443804] Generating level 2 area "G1_town" with seed 1';
const ZONE_G2_TOWN =
  '2026/04/26 10:00:00 1785290000 2caa22d2 [DEBUG Client 443804] Generating level 14 area "G2_town" with seed 7';
const ZONE_UNKNOWN =
  '2026/04/26 10:10:00 1785291000 2caa22d2 [DEBUG Client 443804] Generating level 50 area "G9_5" with seed 7';
const LEVEL_8 =
  "2025/09/11 18:24:03 167830843 3ef232c2 [INFO Client 438888] : Hero (Mercenary) is now level 8";
const LEVEL_16 =
  "2025/09/11 18:30:03 167930843 3ef232c2 [INFO Client 438888] : Hero (Mercenary) is now level 16";
const NOISE =
  "2025/09/11 18:21:43 167690796 f0c29dd2 [INFO Client 438888] Doodad hash: 1705339803";

describe("normalizeArea", () => {
  it("lower-cases and trims", () => {
    expect(normalizeArea("  G2_1 ")).toBe("g2_1");
  });
});

describe("findNote", () => {
  it("finds a dataset note case-insensitively", () => {
    expect(findNote("G1_1")?.zone).toBe("The Riverbank");
    expect(findNote("g1_1")?.zone).toBe("The Riverbank");
  });
  it("returns undefined for an unknown id", () => {
    expect(findNote("g9_5")).toBeUndefined();
  });
});

describe("selectCampaignNote — zone selection", () => {
  it("selects the right known note", () => {
    const sel = selectCampaignNote("g1_1", 1);
    expect(sel.known).toBe(true);
    expect(sel.note.zone).toBe("The Riverbank");
    expect(sel.note.act).toBe(1);
  });

  it("matches an original-case id from the log", () => {
    const sel = selectCampaignNote("G1_1", 1);
    expect(sel.known).toBe(true);
    expect(sel.note.zone).toBe("The Riverbank");
  });

  it("selects a different note when the area changes", () => {
    expect(selectCampaignNote("g1_town", 5).note.zone).toBe(
      "Clearfell Encampment",
    );
    expect(selectCampaignNote("g2_town", 16).note.zone).toBe(
      "The Ardura Caravan",
    );
  });
});

describe("selectCampaignNote — level thresholds", () => {
  it("unlocks reminders at or below the current level and surfaces the next", () => {
    const atOne = selectCampaignNote("g1_1", 1); // reminders at lvl 1 and 2
    expect(atOne.unlockedGems.map((g) => g.level)).toEqual([1]);
    expect(atOne.nextGem?.level).toBe(2);

    const atTwo = selectCampaignNote("g1_1", 2);
    expect(atTwo.unlockedGems.map((g) => g.level)).toEqual([1, 2]);
    expect(atTwo.nextGem).toBeUndefined();
  });

  it("leaves all reminders locked below the first threshold", () => {
    const sel = selectCampaignNote("g1_town", 1); // reminders at lvl 4 and 8
    expect(sel.unlockedGems).toHaveLength(0);
    expect(sel.nextGem?.level).toBe(4);
  });

  it("partially unlocks between thresholds", () => {
    const sel = selectCampaignNote("g1_town", 5);
    expect(sel.unlockedGems.map((g) => g.level)).toEqual([4]);
    expect(sel.nextGem?.level).toBe(8);
  });

  it("unlocks every reminder past the last threshold", () => {
    const sel = selectCampaignNote("g2_town", 99); // reminders at lvl 14 and 16
    expect(sel.unlockedGems).toHaveLength(2);
    expect(sel.nextGem).toBeUndefined();
  });

  it("clamps a non-positive / non-finite level to 1", () => {
    expect(selectCampaignNote("g1_1", 0).level).toBe(1);
    expect(selectCampaignNote("g1_1", -5).level).toBe(1);
    expect(selectCampaignNote("g1_1", Number.NaN).level).toBe(1);
  });

  it("floors a fractional level", () => {
    expect(selectCampaignNote("g1_1", 2.9).level).toBe(2);
  });
});

describe("selectCampaignNote — unknown zone fallback", () => {
  it("returns a synthetic note with known=false and the inferred act", () => {
    const sel = selectCampaignNote("g3_99", 30);
    expect(sel.known).toBe(false);
    expect(sel.note.act).toBe(3);
    expect(sel.note.area).toBe("g3_99");
    expect(sel.unlockedGems).toHaveLength(0);
    expect(sel.nextGem).toBeUndefined();
  });

  it("falls back with act 0 when the id has no act prefix", () => {
    const sel = selectCampaignNote("weird_place", 10);
    expect(sel.known).toBe(false);
    expect(sel.note.act).toBe(0);
    expect(sel.note.zone).toContain("Unknown area");
  });

  it("falls back for an undefined area (nothing seen yet)", () => {
    const sel = selectCampaignNote(undefined, 1);
    expect(sel.known).toBe(false);
    expect(sel.note.zone).toBe("Unknown area");
  });

  it("detects a Cruel-prefixed id and keeps the act", () => {
    const note = fallbackNoteFor("c_g2_1");
    expect(note.act).toBe(2);
    expect(note.note).toContain("Cruel");
  });

  it("detects a town suffix in the fallback", () => {
    const note = fallbackNoteFor("g4_town");
    expect(note.act).toBe(4);
    expect(note.zone).toBe("Act 4 town");
    expect(note.note.toLowerCase()).toContain("town");
  });
});

describe("selectCampaignNote — custom dataset override", () => {
  it("uses a provided notes array instead of the default", () => {
    const custom: CampaignNote[] = [
      { area: "x_1", act: 7, zone: "Test Zone", note: "do the thing" },
    ];
    const sel = selectCampaignNote("x_1", 1, custom);
    expect(sel.known).toBe(true);
    expect(sel.note.zone).toBe("Test Zone");
    // The default dataset is not consulted.
    expect(selectCampaignNote("g1_1", 1, custom).known).toBe(false);
  });
});

describe("hasAdvanced", () => {
  it("is true when there is no previous selection", () => {
    expect(hasAdvanced(undefined, selectCampaignNote("g1_1", 1))).toBe(true);
  });

  it("is false for an identical selection", () => {
    const a = selectCampaignNote("g1_1", 1);
    const b = selectCampaignNote("g1_1", 1);
    expect(hasAdvanced(a, b)).toBe(false);
  });

  it("is true on a zone change", () => {
    const a = selectCampaignNote("g1_1", 2);
    const b = selectCampaignNote("g1_town", 2);
    expect(hasAdvanced(a, b)).toBe(true);
  });

  it("is true when a new gem reminder unlocks in the same zone", () => {
    const a = selectCampaignNote("g1_1", 1);
    const b = selectCampaignNote("g1_1", 2);
    expect(hasAdvanced(a, b)).toBe(true);
  });
});

describe("createCampaignTracker — streaming", () => {
  it("sets the area from a zone line and selects its note", () => {
    const t = createCampaignTracker();
    const state = t.push([ZONE_G1_1]);
    expect(state.area).toBe("g1_1");
    expect(state.areaLevel).toBe(1);
    expect(state.selection.note.zone).toBe("The Riverbank");
  });

  it("keeps area + level context across separate push batches", () => {
    const t = createCampaignTracker();
    t.push([LEVEL_8]); // level first
    const state = t.push([ZONE_G1_TOWN]); // zone in a later batch
    expect(state.level).toBe(8);
    expect(state.area).toBe("g1_town");
    // Both lvl-4 and lvl-8 reminders are unlocked at level 8.
    expect(state.selection.unlockedGems).toHaveLength(2);
  });

  it("advances unlocked reminders as the player levels up in place", () => {
    const t = createCampaignTracker();
    t.push([ZONE_G1_TOWN]);
    const before = t.push([LEVEL_8]).selection;
    expect(before.unlockedGems).toHaveLength(2);

    // Earlier in the zone at a lower level, fewer are unlocked.
    const t2 = createCampaignTracker();
    t2.push([ZONE_G1_TOWN]);
    const atFive = t2.push([
      "2025/09/11 18:24:03 167830843 3ef232c2 [INFO Client 438888] : Hero (Mercenary) is now level 5",
    ]).selection;
    expect(atFive.unlockedGems).toHaveLength(1);
    expect(atFive.nextGem?.level).toBe(8);
  });

  it("tracks the most recent zone across multiple loads", () => {
    const t = createCampaignTracker();
    const state = t.push([ZONE_G1_1, ZONE_G1_TOWN, ZONE_G2_TOWN]);
    expect(state.area).toBe("g2_town");
    expect(state.selection.note.zone).toBe("The Ardura Caravan");
  });

  it("falls back for an unknown zone id from the stream", () => {
    const t = createCampaignTracker();
    const state = t.push([LEVEL_16, ZONE_UNKNOWN]);
    expect(state.area).toBe("g9_5");
    expect(state.selection.known).toBe(false);
    expect(state.selection.note.act).toBe(9);
  });

  it("accepts a single newline-joined string", () => {
    const t = createCampaignTracker();
    const state = t.push([LEVEL_8, ZONE_G1_TOWN].join("\n"));
    expect(state.area).toBe("g1_town");
    expect(state.level).toBe(8);
  });

  it("ignores blank and non-event lines", () => {
    const t = createCampaignTracker();
    const state = t.push(["", "   ", NOISE, ZONE_G1_1]);
    expect(state.area).toBe("g1_1");
    expect(state.level).toBe(1);
  });

  it("current() reports state without feeding new lines", () => {
    const t = createCampaignTracker();
    t.push([ZONE_G1_1, LEVEL_8]);
    const snap = t.current();
    expect(snap.area).toBe("g1_1");
    expect(snap.level).toBe(8);
  });

  it("reset() forgets area and level", () => {
    const t = createCampaignTracker();
    t.push([ZONE_G2_TOWN, LEVEL_16]);
    t.reset();
    const state = t.current();
    expect(state.area).toBeUndefined();
    expect(state.level).toBe(1);
    expect(state.selection.known).toBe(false);
  });

  it("defaults level to 1 before any level-up line", () => {
    const t = createCampaignTracker();
    expect(t.push([ZONE_G1_1]).level).toBe(1);
  });
});

describe("createCampaignTracker — locales", () => {
  it("reads the zone line regardless of client language (it is English everywhere)", () => {
    const t = createCampaignTracker();
    expect(t.push([ZONE_G1_1]).area).toBe("g1_1");
  });

  it("correlates level from a localised level-up pattern passed via options", () => {
    const deLevelUpRe =
      /^(?<char_name>.*) \((?<char_class>.*)\) ist jetzt Stufe (?<level>\d+)$/;
    const deLevelUp =
      "2025/09/11 18:24:03 167830843 3ef232c2 [INFO Client 438888] : Hero (Söldner) ist jetzt Stufe 8";
    const t = createCampaignTracker({ levelUpRe: deLevelUpRe });
    const state = t.push([deLevelUp, ZONE_G1_TOWN]);
    expect(state.level).toBe(8);
  });

  it("does not pick up a localised level-up with the default English matcher", () => {
    const deLevelUp =
      "2025/09/11 18:24:03 167830843 3ef232c2 [INFO Client 438888] : Hero (Söldner) ist jetzt Stufe 8";
    const t = createCampaignTracker();
    expect(t.push([deLevelUp]).level).toBe(1);
  });
});
