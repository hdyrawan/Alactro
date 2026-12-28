import { describe, it, expect } from "vitest";
import {
  classifyItem,
  priceItem,
  computeNetWorth,
  flattenItems,
} from "./valuation";
import type { CharacterItem, PriceLookup } from "./types";

const PRICES: Record<string, number> = {
  "UNIQUE::Headhunter": 120,
  "UNIQUE::Mageblood": 80,
  "GEM::Awakened Spell Echo": 4,
};

const lookup: PriceLookup = (ns, name) => {
  const key = `${ns}::${name}`;
  return key in PRICES ? PRICES[key] : null;
};

function item(partial: Partial<CharacterItem>): CharacterItem {
  return partial;
}

describe("classifyItem", () => {
  it("maps frame types to categories", () => {
    expect(classifyItem(item({ frameType: 0 }))).toBe("normal");
    expect(classifyItem(item({ frameType: 1 }))).toBe("magic");
    expect(classifyItem(item({ frameType: 2 }))).toBe("rare");
    expect(classifyItem(item({ frameType: 3 }))).toBe("unique");
    expect(classifyItem(item({ frameType: 4 }))).toBe("gem");
    expect(classifyItem(item({ frameType: 5 }))).toBe("currency");
  });

  it("falls back to other for unknown frames", () => {
    expect(classifyItem(item({ frameType: 9 }))).toBe("other");
    expect(classifyItem(item({}))).toBe("other");
  });
});

describe("priceItem", () => {
  it("prices a known unique by name", () => {
    const line = priceItem(
      item({ frameType: 3, name: "Headhunter", typeLine: "Leather Belt" }),
      lookup,
    );
    expect(line.category).toBe("unique");
    expect(line.valueDivine).toBe(120);
    expect(line.label).toContain("Headhunter");
    expect(line.label).toContain("Leather Belt");
  });

  it("prices a known gem by type line", () => {
    const line = priceItem(
      item({ frameType: 4, typeLine: "Awakened Spell Echo" }),
      lookup,
    );
    expect(line.valueDivine).toBe(4);
  });

  it("leaves rares unpriced", () => {
    const line = priceItem(
      item({ frameType: 2, name: "Rage Grip", typeLine: "Siege Axe" }),
      lookup,
    );
    expect(line.category).toBe("rare");
    expect(line.valueDivine).toBeNull();
  });

  it("leaves an unknown unique unpriced", () => {
    const line = priceItem(
      item({ frameType: 3, name: "Some Future Unique" }),
      lookup,
    );
    expect(line.valueDivine).toBeNull();
  });

  it("multiplies by stack size", () => {
    // Treat a hypothetical stacked unique: unit 80 * 3.
    const line = priceItem(
      item({ frameType: 3, name: "Mageblood", stackSize: 3 }),
      lookup,
    );
    expect(line.valueDivine).toBe(240);
  });

  it("defaults missing stack size to one", () => {
    const line = priceItem(item({ frameType: 3, name: "Mageblood" }), lookup);
    expect(line.stackSize).toBe(1);
    expect(line.valueDivine).toBe(80);
  });
});

describe("computeNetWorth", () => {
  const items: CharacterItem[] = [
    { frameType: 3, name: "Headhunter", typeLine: "Leather Belt" },
    { frameType: 3, name: "Mageblood", typeLine: "Heavy Belt" },
    { frameType: 4, typeLine: "Awakened Spell Echo" },
    { frameType: 2, name: "Rare Ring", typeLine: "Sapphire Ring" },
    { frameType: 3, name: "Unknown Unique" },
  ];

  it("sums only priced items", () => {
    const r = computeNetWorth(items, lookup);
    expect(r.totalDivine).toBe(120 + 80 + 4);
    expect(r.pricedCount).toBe(3);
    expect(r.unpricedCount).toBe(2);
  });

  it("sorts priced items by value descending, unpriced last", () => {
    const r = computeNetWorth(items, lookup);
    expect(r.lines[0].label).toContain("Headhunter");
    expect(r.lines[1].label).toContain("Mageblood");
    expect(r.lines[2].label).toContain("Awakened Spell Echo");
    expect(r.lines[r.lines.length - 1].valueDivine).toBeNull();
  });

  it("values gems socketed inside gear", () => {
    const geared: CharacterItem[] = [
      {
        frameType: 3,
        name: "Headhunter",
        typeLine: "Leather Belt",
        socketedItems: [
          { frameType: 4, typeLine: "Awakened Spell Echo" },
          { frameType: 4, typeLine: "Unknown Gem" },
        ],
      },
    ];
    const r = computeNetWorth(geared, lookup);
    // 120 (unique) + 4 (known gem); unknown gem counted but unpriced.
    expect(r.totalDivine).toBe(124);
    expect(r.pricedCount).toBe(2);
    expect(r.unpricedCount).toBe(1);
  });

  it("flattens nested socketed items", () => {
    const flat = flattenItems([
      { frameType: 3, name: "A", socketedItems: [{ frameType: 4, typeLine: "G" }] },
    ]);
    expect(flat).toHaveLength(2);
    expect(flat[1].typeLine).toBe("G");
  });

  it("caps recursion depth on pathological nesting", () => {
    // Build a chain deeper than the cap; must not throw / blow the stack.
    let node: CharacterItem = { frameType: 3, name: "Mageblood" };
    for (let i = 0; i < 1000; i++) {
      node = { frameType: 2, name: "x", socketedItems: [node] };
    }
    expect(() => computeNetWorth([node], lookup)).not.toThrow();
  });

  it("returns zeros for an empty character", () => {
    const r = computeNetWorth([], lookup);
    expect(r.totalDivine).toBe(0);
    expect(r.lines).toHaveLength(0);
    expect(r.pricedCount).toBe(0);
    expect(r.unpricedCount).toBe(0);
  });
});
