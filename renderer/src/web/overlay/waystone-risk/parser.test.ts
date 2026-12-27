import { describe, it, expect } from "vitest";
import {
  parseWaystoneRisks,
  waystoneRiskLevel,
  defaultRules,
  type RiskHit,
} from "./parser";

// --- Realistic PoE2 T15 Waystone clipboard samples (copied-item format) ---

const PHYS_REFLECT_MAP = `Item Class: Waystones
Rarity: Rare
Twisted Vector
Waystone (Tier 15)
--------
Monster Level: 79
Item Rarity: +45% (augmented)
Pack Size: +18% (augmented)
Waystone Drop Chance: +95% (augmented)
--------
Item Level: 81
--------
{ Prefix Modifier "Reflective" (Tier: 1) }
Monsters reflect 18% of Physical Damage
{ Prefix Modifier "Painful" (Tier: 1) }
30(26-30)% increased Monster Damage
{ Suffix Modifier "of the Prism" (Tier: 1) }
+31(30-34)% Monster Elemental Resistances
--------
Can be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.
`;

const NO_RECOVERY_MAP = `Item Class: Waystones
Rarity: Rare
Blasted Control
Waystone (Tier 15)
--------
Monster Level: 79
Pack Size: +22% (augmented)
Monster Rarity: +30% (augmented)
Waystone Drop Chance: +100% (augmented)
--------
Item Level: 80
--------
{ Suffix Modifier "of Drought" (Tier: 1) }
Players have 30(28-33)% reduced Recovery Rate of Life and Energy Shield
{ Prefix Modifier "Profane" (Tier: 1) }
Monsters deal 17(15-19)% of Damage as Extra Chaos
{ Suffix Modifier "of the Unwavering" (Tier: 1) }
Monsters have 71(70-79)% increased Ailment Threshold
--------
Can be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.
`;

const CAUTION_ONLY_MAP = `Item Class: Waystones
Rarity: Rare
Tranquil Progression
Waystone (Tier 15)
--------
Monster Level: 79
Pack Size: +29% (augmented)
Monster Rarity: +19% (augmented)
Waystone Drop Chance: +90% (augmented)
--------
Item Level: 81
--------
{ Prefix Modifier "Painful" (Tier: 1) }
28(26-30)% increased Monster Damage
{ Suffix Modifier "of the Ghost" (Tier: 1) }
Players' Minions deal 30(28-33)% reduced Damage
{ Suffix Modifier "of Evasion" (Tier: 1) }
Monsters are Evasive
--------
Can be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.
`;

const MULTI_HIGH_MAP = `Item Class: Waystones
Rarity: Rare
Searing Collapse
Waystone (Tier 15)
--------
Monster Level: 79
Pack Size: +15% (augmented)
Waystone Drop Chance: +100% (augmented)
--------
Item Level: 82
--------
{ Prefix Modifier "Reflective" (Tier: 1) }
Monsters reflect 18% of Elemental Damage
{ Suffix Modifier "of Frailty" (Tier: 1) }
Players have 25(20-25)% less Maximum Energy Shield
{ Suffix Modifier "of Desolation" (Tier: 1) }
Players cannot Regenerate Life, Mana or Energy Shield
--------
Can be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.
--------
Corrupted
`;

const SAFE_MAP = `Item Class: Waystones
Rarity: Rare
Calm Expanse
Waystone (Tier 15)
--------
Monster Level: 79
Item Rarity: +52% (augmented)
Pack Size: +20% (augmented)
Monster Rarity: +23% (augmented)
Waystone Drop Chance: +95% (augmented)
--------
Item Level: 81
--------
{ Prefix Modifier "Fleeting" (Tier: 1) }
Monsters have 10(10-15)% increased Attack, Cast and Movement Speed
{ Prefix Modifier "Tough" (Tier: 1) }
20(20-25)% more Monster Life
{ Suffix Modifier "of the Prism" (Tier: 1) }
+31(30-34)% Monster Elemental Resistances
--------
Can be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.
`;

const ids = (hits: RiskHit[]) => hits.map((h) => h.id).sort();

describe("parseWaystoneRisks", () => {
  it("flags physical reflect as danger", () => {
    const hits = parseWaystoneRisks(PHYS_REFLECT_MAP);
    expect(ids(hits)).toEqual(["increased-monster-damage", "physical-reflect"]);
    expect(waystoneRiskLevel(hits)).toBe("danger");
    const reflect = hits.find((h) => h.id === "physical-reflect")!;
    expect(reflect.severity).toBe("high");
    expect(reflect.line).toBe("Monsters reflect 18% of Physical Damage");
  });

  it("flags reduced recovery rate and extra-damage-as", () => {
    const hits = parseWaystoneRisks(NO_RECOVERY_MAP);
    expect(ids(hits)).toEqual([
      "less-recovery-rate",
      "monsters-extra-damage-as",
    ]);
    expect(waystoneRiskLevel(hits)).toBe("danger");
    expect(hits.find((h) => h.id === "less-recovery-rate")!.severity).toBe(
      "high",
    );
  });

  it("returns caution when only medium mods are present", () => {
    const hits = parseWaystoneRisks(CAUTION_ONLY_MAP);
    expect(ids(hits)).toEqual(["increased-monster-damage", "minion-penalty"]);
    expect(hits.every((h) => h.severity === "medium")).toBe(true);
    expect(waystoneRiskLevel(hits)).toBe("caution");
  });

  it("detects multiple high-severity mods", () => {
    const hits = parseWaystoneRisks(MULTI_HIGH_MAP);
    expect(ids(hits)).toEqual([
      "elemental-reflect",
      "less-maximum-es",
      "no-regeneration",
    ]);
    expect(hits.every((h) => h.severity === "high")).toBe(true);
    expect(waystoneRiskLevel(hits)).toBe("danger");
  });

  it("returns no hits and safe for a benign waystone", () => {
    const hits = parseWaystoneRisks(SAFE_MAP);
    expect(hits).toEqual([]);
    expect(waystoneRiskLevel(hits)).toBe("safe");
  });

  it("does not double-count a repeated mod (dedupe by rule id)", () => {
    const repeated = `${PHYS_REFLECT_MAP}\nMonsters reflect 12% of Physical Damage`;
    const hits = parseWaystoneRisks(repeated);
    expect(hits.filter((h) => h.id === "physical-reflect")).toHaveLength(1);
  });

  it("honours a custom rule set", () => {
    const custom = [
      {
        id: "custom-speed",
        label: "Fast Monsters",
        pattern: "increased attack, cast and movement speed",
        severity: "medium" as const,
        note: "Monsters move and attack faster.",
      },
    ];
    const hits = parseWaystoneRisks(SAFE_MAP, custom);
    expect(ids(hits)).toEqual(["custom-speed"]);
    expect(waystoneRiskLevel(hits)).toBe("caution");
  });
});

describe("rules.json data integrity", () => {
  it("ships at least 8 rules with valid shape and compilable patterns", () => {
    expect(defaultRules.length).toBeGreaterThanOrEqual(8);
    const seen = new Set<string>();
    for (const rule of defaultRules) {
      expect(seen.has(rule.id)).toBe(false);
      seen.add(rule.id);
      expect(rule.label.length).toBeGreaterThan(0);
      expect(rule.note.length).toBeGreaterThan(0);
      expect(["high", "medium"]).toContain(rule.severity);
      expect(() => new RegExp(rule.pattern, "i")).not.toThrow();
    }
  });
});

describe("waystoneRiskLevel", () => {
  it("is safe for an empty hit list", () => {
    expect(waystoneRiskLevel([])).toBe("safe");
  });
});
