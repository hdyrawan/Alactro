import type { StatCalculated, StatRoll, StatSource } from "@/parser/modifiers";

// Re-exported so consumers of this module see the linkage to the real
// parsed-stat pipeline without reaching into `@/parser/modifiers` directly.
export type { StatCalculated, StatRoll, StatSource };

/**
 * A real stat identifier. This is exactly the string that `stat("...")` from
 * `@/assets/data` returns and that `StatCalculated.stat.ref` carries, e.g.
 * `"#% to Fire Resistance"`. Modelling `statRef` on the real ref means a
 * definition's contributors line up with the identifiers the filter pipeline
 * already produces, so this core can later be fed `ctx.statsByType` unchanged.
 */
export type StatRef = string;

/** Minimal roll triple. A structural subset of the real {@link StatRoll}. */
export interface PseudoRoll {
  value: number;
  min: number;
  max: number;
}

/**
 * One contributor inside a pseudo definition: a reference to a real stat plus
 * the weight its roll is multiplied by before being summed into the total.
 */
export interface PseudoContributor {
  statRef: StatRef;
  /** Multiplier applied to the contributor's roll (e.g. 3 for "all elemental"). */
  weight: number;
  /**
   * When any contributor in a definition is `required`, the definition only
   * yields a result if every required ref is present on the item. Mirrors the
   * `required` flag on the real `filterPseudo` rules (e.g. maximum Life).
   */
  required?: boolean;
}

/** A declarative pseudo-stat definition. Pure data, trivially extensible. */
export interface PseudoDef {
  id: string;
  label: string;
  /** Optional grouping namespace, e.g. "resistance", "attribute", "damage". */
  ns?: string;
  contributors: PseudoContributor[];
}

/** The normalised input the pure core consumes: one summed roll per stat ref. */
export interface PseudoInputStat {
  ref: StatRef;
  roll: PseudoRoll;
}

/** Records which real stat contributed to a pseudo total, and how. */
export interface PseudoContribution {
  statRef: StatRef;
  weight: number;
  /** The raw, unweighted roll found on the item for this ref. */
  roll: PseudoRoll;
  /** `roll` scaled by `weight`; this is what was added to the total. */
  weighted: PseudoRoll;
}

/** The computed total for a single pseudo definition. */
export interface PseudoResult {
  id: string;
  label: string;
  ns?: string;
  /** Sum of every contributor's roll × weight. */
  total: PseudoRoll;
  /** The real stats that fed this total (present contributors only). */
  contributions: PseudoContribution[];
}
