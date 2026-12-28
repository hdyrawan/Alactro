// Net-worth: types shared by the character API, the pure valuation core and the UI.
// All data here is read from the player's own account via the official character
// endpoint. Nothing is written back to the game or the account.

/** Minimal subset of the official character-window item JSON we rely on. */
export interface CharacterItem {
  /** Unique name for uniques; otherwise usually empty. */
  name?: string;
  /** Base type line, e.g. "Exalted Orb" or "Siege Axe". */
  typeLine?: string;
  baseType?: string;
  /** 0 normal, 1 magic, 2 rare, 3 unique, 4 gem, 5 currency. */
  frameType?: number;
  stackSize?: number;
  ilvl?: number;
  inventoryId?: string;
  icon?: string;
  /** Skill/support gems and other items socketed inside this one. */
  socketedItems?: CharacterItem[];
}

export interface CharacterSummary {
  name: string;
  league?: string;
  class?: string;
  level?: number;
}

export type ItemCategory =
  | "unique"
  | "gem"
  | "currency"
  | "rare"
  | "magic"
  | "normal"
  | "other";

export interface PricedLine {
  label: string;
  category: ItemCategory;
  stackSize: number;
  /** Total divine value for this line (unit value * stackSize), or null if unpriced. */
  valueDivine: number | null;
  icon?: string;
}

export interface NetWorthResult {
  totalDivine: number;
  lines: PricedLine[];
  /** Lines we found a price for. */
  pricedCount: number;
  /** Lines we could not price (rares, magic, currency, unknown uniques). */
  unpricedCount: number;
}

/**
 * Price lookup injected by the UI, backed by poe.ninja data already loaded in
 * the app (usePoeninja().findPriceByQuery). Returns the unit value in divines,
 * or null when the item is not in the economy data.
 */
export type PriceLookup = (
  ns: "UNIQUE" | "GEM" | "ITEM",
  name: string,
  variant?: string,
) => number | null;
