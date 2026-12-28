import { describe, it, expect } from "vitest";
import { ItemCategory } from "@/parser/meta";
import type { ParsedItem } from "@/parser/ParsedItem";
import type { StatCalculated } from "./types";
import {
  bestVerdictForItem,
  checkedStatValue,
  compareToEquipped,
  extractNumbers,
  isPobBuildData,
  normalizeStatKey,
  parseItemText,
  parsePobXml,
  serializePobBuild,
  slotKindOfCategory,
  slotKindOfName,
} from "./pob-model";

// --- fixtures --------------------------------------------------------------

/** A fake `StatCalculated`; `better`: 1 higher-better, -1 lower-better, 0 n/a. */
function stat(
  ref: string,
  better: number,
  value: number | null,
): StatCalculated {
  return {
    stat: { ref, better },
    type: "explicit",
    sources:
      value === null
        ? [{}]
        : [{ contributes: { value, min: value, max: value } }],
  } as unknown as StatCalculated;
}

function checked(category: ItemCategory, stats: StatCalculated[]): ParsedItem {
  return { category, statsByType: stats } as unknown as ParsedItem;
}

const BUILD_XML = `<?xml version="1.0"?>
<PathOfBuilding>
  <Build level="90" className="Witch"/>
  <Items activeItemSet="1">
    <ItemSet id="1">
      <Slot name="Helmet" itemId="10"/>
      <Slot name="Body Armour" itemId="11"/>
      <Slot name="Ring 1" itemId="12"/>
      <Slot name="Ring 2" itemId="13"/>
    </ItemSet>
    <Item id="10">
Rarity: RARE
Dread Veil
Hubris Circlet
Item Level: 85
Quality: 20
+60 to maximum Life
+30% to Fire Resistance
    </Item>
    <Item id="11">
Rarity: RARE
Hypnotic Hide
Astral Plate
+100 to maximum Life
    </Item>
    <Item id="12">
Rarity: RARE
Loop
Sapphire Ring
+20 to maximum Life
+25% to Cold Resistance
    </Item>
    <Item id="13">
Rarity: RARE
Band
Gold Ring
+40 to maximum Life
    </Item>
  </Items>
</PathOfBuilding>`;

// --- parsing ---------------------------------------------------------------

describe("parsePobXml", () => {
  const build = parsePobXml(BUILD_XML);

  it("extracts the active set's slots", () => {
    expect([...build.slots.keys()].sort()).toEqual([
      "Body Armour",
      "Helmet",
      "Ring 1",
      "Ring 2",
    ]);
  });

  it("parses rarity, name and mods of an item", () => {
    const helmet = build.slots.get("Helmet")!;
    expect(helmet.rarity).toBe("RARE");
    expect(helmet.name).toBe("Dread Veil");
    expect(helmet.baseType).toBe("Hubris Circlet");
    expect(helmet.mods).toEqual([
      "+60 to maximum Life",
      "+30% to Fire Resistance",
    ]);
  });

  it("degrades gracefully when a slot references a missing item", () => {
    const build2 = parsePobXml(
      '<Items><Slot name="Helmet" itemId="99"/></Items>',
    );
    expect(build2.slots.size).toBe(0);
  });
});

describe("parseItemText", () => {
  it("skips Key: Value metadata lines", () => {
    const item = parseItemText(
      "Boots",
      "Rarity: MAGIC\nSwift Boots\nItem Level: 70\n+15% increased Movement Speed",
    );
    expect(item.rarity).toBe("MAGIC");
    expect(item.mods).toEqual(["+15% increased Movement Speed"]);
  });
});

// --- normalisation ---------------------------------------------------------

describe("normalizeStatKey", () => {
  it("maps a printed mod and its stat ref to the same key", () => {
    expect(normalizeStatKey("+85 to maximum Life")).toBe(
      normalizeStatKey("# to maximum Life"),
    );
    expect(normalizeStatKey("+30% to Fire Resistance")).toBe(
      normalizeStatKey("+#% to Fire Resistance"),
    );
  });

  it("strips parenthetical annotations", () => {
    expect(normalizeStatKey("+21 to Strength (implicit)")).toBe(
      normalizeStatKey("# to Strength"),
    );
  });
});

describe("extractNumbers", () => {
  it("pulls every signed number", () => {
    expect(extractNumbers("Adds 5 to 12 Fire Damage")).toEqual([5, 12]);
    expect(extractNumbers("+30% increased")).toEqual([30]);
    expect(extractNumbers("no numbers here")).toEqual([]);
  });
});

describe("checkedStatValue", () => {
  it("sums source rolls, or returns null without roll data", () => {
    expect(checkedStatValue(stat("# to maximum Life", 1, 50))).toBe(50);
    expect(checkedStatValue(stat("# to maximum Life", 1, null))).toBeNull();
  });
});

// --- slot matching ---------------------------------------------------------

describe("slot matching", () => {
  it("maps categories to slot kinds", () => {
    expect(slotKindOfCategory(ItemCategory.Helmet)).toBe("helmet");
    expect(slotKindOfCategory(ItemCategory.Ring)).toBe("ring");
    expect(slotKindOfCategory(ItemCategory.OneHandedSword)).toBe("weapon");
    expect(slotKindOfCategory(ItemCategory.Currency)).toBe("other");
  });

  it("maps raw slot names to slot kinds by keyword", () => {
    expect(slotKindOfName("Body Armour")).toBe("body");
    expect(slotKindOfName("Ring 2")).toBe("ring");
    expect(slotKindOfName("Weapon 1")).toBe("weapon");
    expect(slotKindOfName("Weapon 2")).toBe("weapon");
  });
});

// --- comparison verdicts ---------------------------------------------------

describe("compareToEquipped", () => {
  const helmet = parsePobXml(BUILD_XML).slots.get("Helmet")!; // Life 60, Fire 30

  it("returns upgrade when every shared stat is better", () => {
    const item = checked(ItemCategory.Helmet, [
      stat("# to maximum Life", 1, 100),
    ]);
    const res = compareToEquipped(item, helmet);
    expect(res.verdict).toBe("upgrade");
    expect(res.deltas).toHaveLength(1);
    expect(res.deltas[0].delta).toBeCloseTo(40);
  });

  it("returns downgrade when every shared stat is worse", () => {
    const item = checked(ItemCategory.Helmet, [
      stat("# to maximum Life", 1, 40),
    ]);
    expect(compareToEquipped(item, helmet).verdict).toBe("downgrade");
  });

  it("returns sidegrade on mixed deltas", () => {
    const item = checked(ItemCategory.Helmet, [
      stat("# to maximum Life", 1, 100), // better
      stat("+#% to Fire Resistance", 1, 10), // worse
    ]);
    const res = compareToEquipped(item, helmet);
    expect(res.verdict).toBe("sidegrade");
    expect(res.deltas).toHaveLength(2);
  });

  it("returns sidegrade when shared stats are equal", () => {
    const item = checked(ItemCategory.Helmet, [
      stat("# to maximum Life", 1, 60),
    ]);
    expect(compareToEquipped(item, helmet).verdict).toBe("sidegrade");
  });

  it("returns different-slot when the slot family differs", () => {
    const item = checked(ItemCategory.Gloves, [
      stat("# to maximum Life", 1, 100),
    ]);
    expect(compareToEquipped(item, helmet).verdict).toBe("different-slot");
  });

  it("returns unknown when there is no shared comparable stat", () => {
    const item = checked(ItemCategory.Helmet, [
      stat("#% increased Rarity of Items found", 1, 20),
    ]);
    const res = compareToEquipped(item, helmet);
    expect(res.verdict).toBe("unknown");
    expect(res.checkedOnly).toBe(1);
    expect(res.equippedOnly).toBe(2);
  });

  it("returns unknown when the checked stat has no roll data", () => {
    const item = checked(ItemCategory.Helmet, [
      stat("# to maximum Life", 1, null),
    ]);
    expect(compareToEquipped(item, helmet).verdict).toBe("unknown");
  });

  it("orients lower-is-better stats so a smaller value wins", () => {
    const boots = parseItemText(
      "Boots",
      "Rarity: RARE\nBase\nType\n+30% to Fire Resistance\nRequires Level 68",
    );
    const better = checked(ItemCategory.Boots, [
      stat("+#% to Fire Resistance", 1, 45),
    ]);
    expect(compareToEquipped(better, boots).verdict).toBe("upgrade");
  });
});

// --- best-of-build ---------------------------------------------------------

describe("bestVerdictForItem", () => {
  const data = serializePobBuild(parsePobXml(BUILD_XML));

  it("compares a ring against the best-overlapping ring slot", () => {
    const ring = checked(ItemCategory.Ring, [
      stat("# to maximum Life", 1, 30),
      stat("+#% to Cold Resistance", 1, 40),
    ]);
    const res = bestVerdictForItem(ring, data)!;
    // Ring 1 shares Life + Cold Res (2 deltas); Ring 2 shares only Life (1).
    expect(res.slot).toBe("Ring 1");
    expect(res.deltas).toHaveLength(2);
  });

  it("returns null when no slot family matches", () => {
    const flask = checked(ItemCategory.Currency, []);
    expect(bestVerdictForItem(flask, data)).toBeNull();
  });

  it("returns null for a missing/invalid build", () => {
    const ring = checked(ItemCategory.Ring, []);
    expect(bestVerdictForItem(ring, null)).toBeNull();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(bestVerdictForItem(ring, { slots: "nope" } as any)).toBeNull();
  });
});

// --- persistence guard -----------------------------------------------------

describe("isPobBuildData", () => {
  it("accepts a serialised build", () => {
    const data = serializePobBuild(parsePobXml(BUILD_XML));
    expect(isPobBuildData(data)).toBe(true);
  });

  it("rejects corrupt or foreign values", () => {
    expect(isPobBuildData(null)).toBe(false);
    expect(isPobBuildData([])).toBe(false);
    expect(isPobBuildData({ importedAt: "x", slots: [] })).toBe(false);
    expect(isPobBuildData({ importedAt: 1, slots: {} })).toBe(false);
    expect(isPobBuildData({ importedAt: 1, slots: [{ slot: 1 }] })).toBe(false);
    expect(isPobBuildData({ importedAt: 1, slots: [{ slot: "Helmet" }] })).toBe(
      false,
    );
  });
});
