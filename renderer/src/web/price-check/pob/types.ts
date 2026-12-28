import type { StatCalculated } from "@/parser/modifiers";

// Re-export so UI/consumers see the linkage to the real parsed-stat pipeline
// without reaching into `@/parser/modifiers` directly.
export type { StatCalculated };

/** Raw equipment-slot name as it appears in the PoB XML, e.g. `"Body Armour"`. */
export type SlotName = string;

/**
 * The broad slot family an item belongs to. Used for slot matching so we never
 * compare, say, a helmet against gloves. Weapon and off-hand sub-slots are
 * deliberately collapsed into a single `"weapon"` family: PoB keeps shields in
 * a weapon slot ("Weapon 2") and the exact PoB2 slot strings are not verified,
 * so collapsing avoids a brittle weapon-vs-offhand guess. A nonsensical pairing
 * (e.g. sword vs shield) simply yields no shared comparable stats and so
 * resolves to the `"unknown"` verdict, which the UI hides.
 */
export type SlotKind =
  | "weapon"
  | "helmet"
  | "body"
  | "gloves"
  | "boots"
  | "amulet"
  | "ring"
  | "belt"
  | "quiver"
  | "jewel"
  | "flask"
  | "other";

/**
 * One piece of equipment decoded from a PoB build. The in-game item text is
 * kept verbatim in `raw`; `mods` holds the lines we treated as modifiers. We do
 * NOT re-derive the item's category from its base type (PoB does not tag it),
 * so slot matching relies on `slot` only.
 */
export interface PobItem {
  /** Raw slot name from the `<Slot>` element. */
  slot: SlotName;
  /** Rarity token as printed, upper-cased, e.g. `"RARE"`. Best-effort. */
  rarity?: string;
  /** First non-metadata line, usually the item's display name. Best-effort. */
  name?: string;
  /** Base-type line, when a distinct one is present. Best-effort. */
  baseType?: string;
  /** Lines treated as modifiers (anything number-bearing). Verbatim. */
  mods: string[];
  /** The whole item text block, verbatim. */
  raw: string;
}

/** The runtime build model: equipped items indexed by raw slot name. */
export interface PobBuild {
  slots: Map<SlotName, PobItem>;
}

/**
 * The serialisable form persisted to localStorage (a `Map` is not JSON-safe).
 * Guard with {@link isPobBuildData} before trusting a stored value.
 */
export interface PobBuildData {
  /** Epoch millis of the import. */
  importedAt: number;
  /** Equipped items, in slot-discovery order. */
  slots: PobItem[];
}

/** One numerically-compared stat in an {@link UpgradeVerdict}. */
export interface StatDelta {
  /** Human stat label (the checked item's stat ref, placeholder stripped). */
  stat: string;
  /** Checked item's summed value for this stat. */
  checked: number;
  /** Equipped item's representative value for this stat. */
  equipped: number;
  /**
   * `checked - equipped`, oriented so a positive number always means the
   * checked item is better (sign flipped for lower-is-better stats).
   */
  delta: number;
  /** `1` = higher is better, `-1` = lower is better. */
  better: 1 | -1;
}

export type Verdict =
  "upgrade" | "sidegrade" | "downgrade" | "different-slot" | "unknown";

/**
 * The outcome of comparing a checked item against one equipped item.
 *
 * This is a conservative, like-for-like heuristic over the stats BOTH items
 * expose, not an authoritative DPS/EHP calculation. `deltas` covers only the
 * shared comparable stats; `checkedOnly`/`equippedOnly` count the comparable
 * stats present on just one side so the asymmetry is visible rather than hidden.
 */
export interface UpgradeVerdict {
  slot: SlotName;
  verdict: Verdict;
  deltas: StatDelta[];
  /** Count of comparable stats the checked item has that the equipped lacks. */
  checkedOnly: number;
  /** Count of equipped mod lines with no matching checked stat. */
  equippedOnly: number;
}
