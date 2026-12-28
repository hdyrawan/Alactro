// Net-worth: pure valuation core. No I/O, no Vue, no network — unit-testable.
// Given the items on a character and a price lookup backed by poe.ninja economy
// data, it sums the divine value of the items it can price and reports the rest
// honestly as unpriced (rares and magic items have no single economy price).

import type {
  CharacterItem,
  ItemCategory,
  NetWorthResult,
  PricedLine,
  PriceLookup,
} from "./types";

const FRAME_NORMAL = 0;
const FRAME_MAGIC = 1;
const FRAME_RARE = 2;
const FRAME_UNIQUE = 3;
const FRAME_GEM = 4;
const FRAME_CURRENCY = 5;

export function classifyItem(item: CharacterItem): ItemCategory {
  switch (item.frameType) {
    case FRAME_UNIQUE:
      return "unique";
    case FRAME_GEM:
      return "gem";
    case FRAME_CURRENCY:
      return "currency";
    case FRAME_RARE:
      return "rare";
    case FRAME_MAGIC:
      return "magic";
    case FRAME_NORMAL:
      return "normal";
    default:
      return "other";
  }
}

function labelFor(item: CharacterItem, category: ItemCategory): string {
  const base = item.typeLine || item.baseType || "";
  if (category === "unique" && item.name) {
    return base ? `${item.name}, ${base}` : item.name;
  }
  return item.name || base || "Unknown item";
}

/**
 * Price a single character item. Only uniques and gems map to a single
 * economy price; everything else is returned with valueDivine null.
 */
export function priceItem(
  item: CharacterItem,
  lookup: PriceLookup,
): PricedLine {
  const category = classifyItem(item);
  const stackSize = Math.max(1, item.stackSize ?? 1);
  const label = labelFor(item, category);
  let unit: number | null = null;

  if (category === "unique" && item.name) {
    unit = lookup("UNIQUE", item.name);
  } else if (category === "gem") {
    const gemName = item.typeLine || item.baseType;
    if (gemName) unit = lookup("GEM", gemName);
  }

  return {
    label,
    category,
    stackSize,
    valueDivine: unit === null ? null : unit * stackSize,
    icon: item.icon,
  };
}

/**
 * Expand each item with the gems (and anything else) socketed inside it, so
 * socketed skill gems are valued in their own right. The character-window JSON
 * nests gems under `socketedItems` rather than at the top level.
 */
export function flattenItems(
  items: CharacterItem[],
  depth = 0,
): CharacterItem[] {
  // Real gear nests at most a couple of levels; cap recursion so a malformed
  // or hostile response cannot blow the stack.
  if (depth > 8) return [];
  const out: CharacterItem[] = [];
  for (const item of items) {
    out.push(item);
    if (Array.isArray(item.socketedItems)) {
      out.push(...flattenItems(item.socketedItems, depth + 1));
    }
  }
  return out;
}

/** Value lines first, then unpriced; within each, highest value first. */
function sortLines(a: PricedLine, b: PricedLine): number {
  if ((a.valueDivine === null) !== (b.valueDivine === null)) {
    return a.valueDivine === null ? 1 : -1;
  }
  return (b.valueDivine ?? 0) - (a.valueDivine ?? 0);
}

export function computeNetWorth(
  items: CharacterItem[],
  lookup: PriceLookup,
): NetWorthResult {
  const lines = flattenItems(items).map((item) => priceItem(item, lookup));
  lines.sort(sortLines);

  let totalDivine = 0;
  let pricedCount = 0;
  let unpricedCount = 0;
  for (const line of lines) {
    if (line.valueDivine === null) {
      unpricedCount += 1;
    } else {
      totalDivine += line.valueDivine;
      pricedCount += 1;
    }
  }

  return { totalDivine, lines, pricedCount, unpricedCount };
}
