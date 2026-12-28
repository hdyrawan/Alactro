import { computed, toValue, type MaybeRefOrGetter } from "vue";
import { computePseudoStatsFromStats } from "../pseudo";
import type { PseudoResult, StatCalculated } from "../types";

/** A single pseudo total prepared for display: clean name + formatted value. */
export interface PseudoStatRow {
  id: string;
  /** Grouping namespace (falls back to {@link OTHER_NS} when a def has none). */
  ns: string;
  /** Raw definition label, e.g. `"#% total Elemental Resistance"`. */
  label: string;
  /** The label minus its numeric placeholder, e.g. `"total Elemental Resistance"`. */
  name: string;
  /** Summed total value. */
  value: number;
  min: number;
  max: number;
  /** `min !== max`: the roll carries a hypothetical range, not a fixed value. */
  isRange: boolean;
  /** `value` with the label's sign/percent affix, e.g. `"+185"`, `"100%"`. */
  display: string;
}

/** Rows that share one namespace, kept in first-seen order. */
export interface PseudoStatGroup {
  ns: string;
  title: string;
  rows: PseudoStatRow[];
}

/** Namespace used for definitions that declare no `ns`. */
export const OTHER_NS = "other";

const GROUP_TITLES: Record<string, string> = {
  "resistance": "Resistances",
  "attribute": "Attributes",
  "life": "Life",
  "mana": "Mana",
  "energy-shield": "Energy Shield",
  "spirit": "Spirit",
  "skill-level": "Skill Levels",
  "damage": "Increased Damage",
  [OTHER_NS]: "Other",
};

/** Title-case a namespace key as a fallback group heading. */
function fallbackTitle(ns: string): string {
  return ns
    .split("-")
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : word))
    .join(" ");
}

/** Human heading for a namespace; title-cases the key when unmapped. */
export function groupTitle(ns: string): string {
  return GROUP_TITLES[ns] ?? fallbackTitle(ns);
}

/** The clean name: a label minus its leading `#` / `+#` / `#%` placeholder. */
export function pseudoName(label: string): string {
  return label.replace(/^\s*\+?#%?\s*/, "").trim();
}

/** Format a value with the affix the label implies (`+` prefix and/or `%`). */
export function formatPseudoValue(label: string, value: number): string {
  const percent = /#%/.test(label);
  const signed = /^\s*\+/.test(label);
  const sign = signed && value > 0 ? "+" : "";
  return `${sign}${value}${percent ? "%" : ""}`;
}

function toRow(result: PseudoResult): PseudoStatRow {
  const { value, min, max } = result.total;
  return {
    id: result.id,
    ns: result.ns ?? OTHER_NS,
    label: result.label,
    name: pseudoName(result.label),
    value,
    min,
    max,
    isRange: min !== max,
    display: formatPseudoValue(result.label, value),
  };
}

/**
 * Compute an item's non-zero pseudo-stat rows, grouped by namespace.
 *
 * `stats` is the parsed item's `statsByType` — the same `StatCalculated[]` the
 * price-check panel already holds on `item.statsByType`. A plain array, a ref,
 * or a getter all work, so the result stays reactive when the item changes.
 *
 * Read-only: wraps {@link computePseudoStatsFromStats} and drops any pseudo
 * whose total value is zero. Definition order (and thus row order) comes from
 * the framework's bundled ruleset.
 */
export function usePseudoStats(
  stats: MaybeRefOrGetter<readonly StatCalculated[] | undefined>,
) {
  const results = computed<PseudoResult[]>(() => {
    const input = toValue(stats);
    if (!input || !input.length) return [];
    return computePseudoStatsFromStats(input);
  });

  const rows = computed<PseudoStatRow[]>(() =>
    results.value.filter((result) => result.total.value !== 0).map(toRow),
  );

  const groups = computed<PseudoStatGroup[]>(() => {
    const order: string[] = [];
    const byNs = new Map<string, PseudoStatRow[]>();
    for (const row of rows.value) {
      let bucket = byNs.get(row.ns);
      if (!bucket) {
        bucket = [];
        byNs.set(row.ns, bucket);
        order.push(row.ns);
      }
      bucket.push(row);
    }
    return order.map((ns) => ({
      ns,
      title: groupTitle(ns),
      rows: byNs.get(ns)!,
    }));
  });

  const hasAny = computed(() => rows.value.length > 0);

  return { results, rows, groups, hasAny };
}
