import { PSEUDO_DEFS } from "./pseudo-defs";
import type {
  PseudoContribution,
  PseudoDef,
  PseudoInputStat,
  PseudoResult,
  PseudoRoll,
  StatCalculated,
  StatRoll,
  StatSource,
} from "./types";

// --- pure roll arithmetic --------------------------------------------------

export function zeroRoll(): PseudoRoll {
  return { value: 0, min: 0, max: 0 };
}

export function addRoll(a: PseudoRoll, b: PseudoRoll): PseudoRoll {
  return {
    value: a.value + b.value,
    min: a.min + b.min,
    max: a.max + b.max,
  };
}

export function scaleRoll(roll: PseudoRoll, weight: number): PseudoRoll {
  return {
    value: roll.value * weight,
    min: roll.min * weight,
    max: roll.max * weight,
  };
}

// --- core -----------------------------------------------------------------

/**
 * Index a normalised input list by stat ref. Defensive against duplicate refs
 * (their rolls are summed) so the core never depends on the caller de-duping.
 */
export function indexByRef(
  input: readonly PseudoInputStat[],
): Map<string, PseudoRoll> {
  const map = new Map<string, PseudoRoll>();
  for (const entry of input) {
    const existing = map.get(entry.ref);
    map.set(entry.ref, existing ? addRoll(existing, entry.roll) : entry.roll);
  }
  return map;
}

/**
 * Compute a single pseudo total from pre-indexed input.
 *
 * Returns `undefined` when the definition contributes nothing to this item:
 * either no contributor ref is present, or a `required` contributor is missing.
 * Partial coverage (some contributors present) yields a result from the subset.
 */
export function computePseudoStat(
  byRef: Map<string, PseudoRoll>,
  def: PseudoDef,
): PseudoResult | undefined {
  // A required contributor that is absent voids the whole definition.
  for (const contributor of def.contributors) {
    if (contributor.required && !byRef.has(contributor.statRef)) {
      return undefined;
    }
  }

  const contributions: PseudoContribution[] = [];
  let total = zeroRoll();

  for (const contributor of def.contributors) {
    const roll = byRef.get(contributor.statRef);
    if (!roll) continue;
    const weighted = scaleRoll(roll, contributor.weight);
    contributions.push({
      statRef: contributor.statRef,
      weight: contributor.weight,
      roll,
      weighted,
    });
    total = addRoll(total, weighted);
  }

  if (!contributions.length) return undefined;

  return {
    id: def.id,
    label: def.label,
    ns: def.ns,
    total,
    contributions,
  };
}

/**
 * Compute every pseudo total from a normalised input list.
 *
 * `input` is one summed roll per real stat ref (see {@link fromStatsByType} to
 * build it from the filter pipeline's `StatCalculated[]`). Definitions default
 * to the bundled {@link PSEUDO_DEFS}. Pure: no side effects, I/O, or globals.
 */
export function computePseudoStats(
  input: readonly PseudoInputStat[],
  defs: readonly PseudoDef[] = PSEUDO_DEFS,
): PseudoResult[] {
  const byRef = indexByRef(input);
  const out: PseudoResult[] = [];
  for (const def of defs) {
    const result = computePseudoStat(byRef, def);
    if (result) out.push(result);
  }
  return out;
}

// --- adapter to the real parsed-stat pipeline ------------------------------

/** Sum a `StatSource[]`'s `contributes` rolls (absent rolls count as zero). */
export function sumSources(sources: readonly StatSource[]): PseudoRoll {
  let roll = zeroRoll();
  for (const source of sources) {
    const contributes: StatRoll | undefined = source.contributes;
    if (!contributes) continue;
    roll = addRoll(roll, {
      value: contributes.value,
      min: contributes.min,
      max: contributes.max,
    });
  }
  return roll;
}

/**
 * Bridge the real filter pipeline's aggregated stats (`ctx.statsByType`) into
 * the normalised input this core consumes. The orchestrator calls this with
 * `StatCalculated[]`; refs that repeat are summed by {@link indexByRef}.
 */
export function fromStatsByType(
  stats: readonly StatCalculated[],
): PseudoInputStat[] {
  return stats.map((calc) => ({
    ref: calc.stat.ref,
    roll: sumSources(calc.sources),
  }));
}

/** Convenience: compute pseudo totals straight from `StatCalculated[]`. */
export function computePseudoStatsFromStats(
  stats: readonly StatCalculated[],
  defs: readonly PseudoDef[] = PSEUDO_DEFS,
): PseudoResult[] {
  return computePseudoStats(fromStatsByType(stats), defs);
}
