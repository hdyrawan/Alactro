import { describe, it, expect } from "vitest";
import {
  listPresets,
  matchPresetStats,
  scoreStat,
  type Preset,
} from "./logic";

function presetById(id: string): Preset {
  const preset = listPresets().find((p) => p.id === id);
  if (!preset) throw new Error(`missing preset: ${id}`);
  return preset;
}

const minionPreset = presetById("minion-spirit-es");
const ciPreset = presetById("ci-hybrid");

const STATS = [
  "+45 to maximum Energy Shield",
  "18% increased Minion Damage",
  "+30% to Cold Resistance",
  "12% increased Attack Speed",
  "15% increased Cast Speed",
  "+25% to Chaos Resistance",
  "+40 to Intelligence",
  "+30 to Spirit",
];

describe("listPresets", () => {
  it("exposes both default build presets", () => {
    const ids = listPresets().map((p) => p.id);
    expect(ids).toContain("minion-spirit-es");
    expect(ids).toContain("ci-hybrid");
  });

  it("keeps all keywords lowercase", () => {
    for (const preset of listPresets()) {
      for (const matcher of preset.matchers) {
        for (const keyword of matcher.keywords) {
          expect(keyword).toBe(keyword.toLowerCase());
        }
      }
    }
  });
});

describe("matchPresetStats — Minion / Spirit / ES", () => {
  it("flags minion, spirit, ES and cast speed; ignores the rest", () => {
    expect(matchPresetStats(STATS, minionPreset)).toEqual([
      true, //  maximum Energy Shield
      true, //  Minion Damage
      false, // Cold Resistance
      false, // Attack Speed (not Cast Speed)
      true, //  Cast Speed
      false, // Chaos Resistance
      false, // Intelligence
      true, //  Spirit
    ]);
  });
});

describe("matchPresetStats — CI Hybrid", () => {
  it("flags ES, chaos res and intelligence; ignores the rest", () => {
    expect(matchPresetStats(STATS, ciPreset)).toEqual([
      true, //  maximum Energy Shield
      false, // Minion Damage
      false, // Cold Resistance
      false, // Attack Speed
      false, // Cast Speed
      true, //  Chaos Resistance
      true, //  Intelligence
      false, // Spirit
    ]);
  });
});

describe("matchPresetStats — case insensitivity", () => {
  it("matches regardless of input casing", () => {
    expect(
      matchPresetStats(["MAXIMUM ENERGY SHIELD boost"], ciPreset),
    ).toEqual([true]);
  });
});

describe("scoreStat — Minion / Spirit / ES", () => {
  it("sums every matched keyword group", () => {
    // "minion damage" (5) + "minion" (3)
    expect(scoreStat("18% increased Minion Damage", minionPreset)).toBe(8);
    // "maximum energy shield" (4) + "energy shield" (2)
    expect(scoreStat("+45 to maximum Energy Shield", minionPreset)).toBe(6);
    // "spirit" (4)
    expect(scoreStat("+30 to Spirit", minionPreset)).toBe(4);
    // "cast speed" (2)
    expect(scoreStat("15% increased Cast Speed", minionPreset)).toBe(2);
    // non-match
    expect(scoreStat("+30% to Cold Resistance", minionPreset)).toBe(0);
  });

  it("ranks the strongest priority stat highest", () => {
    const ranked = [...STATS].sort(
      (a, b) => scoreStat(b, minionPreset) - scoreStat(a, minionPreset),
    );
    expect(ranked[0]).toBe("18% increased Minion Damage");
  });
});

describe("scoreStat — CI Hybrid", () => {
  it("sums every matched keyword group", () => {
    // "maximum energy shield" (5) + "energy shield" (3)
    expect(scoreStat("+45 to maximum Energy Shield", ciPreset)).toBe(8);
    // "chaos resistance" (4)
    expect(scoreStat("+25% to Chaos Resistance", ciPreset)).toBe(4);
    // "intelligence" (3)
    expect(scoreStat("+40 to Intelligence", ciPreset)).toBe(3);
    // non-match for this build
    expect(scoreStat("18% increased Minion Damage", ciPreset)).toBe(0);
    expect(scoreStat("12% increased Attack Speed", ciPreset)).toBe(0);
  });
});
