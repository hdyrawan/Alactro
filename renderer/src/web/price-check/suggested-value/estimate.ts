// Suggested Value estimator.
//
// Pure, read-only computation over the listing prices a price-check already
// fetched. No I/O, no network, no device access — ToS-safe by construction.
//
// Pipeline:
//   1. Drop non-finite and non-positive prices (bad/placeholder listings).
//   2. Sort ascending.
//   3. Drop statistical outliers with the Tukey IQR rule: keep values inside
//      [Q1 - 1.5*IQR, Q3 + 1.5*IQR]. This removes both absurdly high
//      fat-finger listings and extreme lowballs.
//   4. Drop residual lowball price-fixing: listers who post a few units at a
//      tiny fraction of the going rate to bait/manipulate. We drop anything
//      below LOWBALL_FRACTION of the IQR-kept median. The IQR step alone can
//      miss these when several colluding lowballs sit together and widen Q1.
//   5. Report median (suggested) and p25/p75 (low/high) of the survivors.

export interface SuggestedPrice {
  suggested: number;
  low: number;
  high: number;
  confidence: "low" | "medium" | "high";
  sampleSize: number;
  used: number;
  dropped: number;
}

// --- Tunable thresholds -----------------------------------------------------

// Tukey fence multiplier. 1.5 is the textbook "mild outlier" fence.
const IQR_FENCE = 1.5;

// Listings below this fraction of the kept median are treated as price-fixing
// lowballs and discarded. 0.35 => anything under 35% of the median goes. Loose
// enough to keep genuine good deals, tight enough to catch bait listings that
// sit at a tenth of the real price.
const LOWBALL_FRACTION = 0.35;

// Confidence gates on the relative spread (high-low)/suggested of survivors.
// <= TIGHT_SPREAD with a healthy sample => prices agree => "high".
// >= WIDE_SPREAD => the market disagrees badly => never better than "low".
const TIGHT_SPREAD = 0.3;
const WIDE_SPREAD = 1.0;

// Sample-size gates.
const HIGH_MIN_USED = 12;
const LOW_MAX_USED = 5; // used < this => "low"

// --- Helpers ----------------------------------------------------------------

/**
 * Percentile with linear interpolation on an already-sorted, non-empty array.
 * Uses the (n-1) rank convention (numpy "linear" / Excel PERCENTILE.INC), so
 * p=0.5 is the median and p=0/1 return the extremes.
 */
function percentile(sorted: number[], p: number): number {
  const n = sorted.length;
  if (n === 1) return sorted[0];
  const rank = p * (n - 1);
  const lo = Math.floor(rank);
  const hi = Math.ceil(rank);
  if (lo === hi) return sorted[lo];
  const frac = rank - lo;
  return sorted[lo] + (sorted[hi] - sorted[lo]) * frac;
}

function emptyResult(): SuggestedPrice {
  return {
    suggested: 0,
    low: 0,
    high: 0,
    confidence: "low",
    sampleSize: 0,
    used: 0,
    dropped: 0,
  };
}

// --- Main -------------------------------------------------------------------

export function estimateSuggestedPrice(
  listingPrices: number[],
): SuggestedPrice {
  // 1. Clean: finite, strictly positive.
  const cleaned = listingPrices
    .filter((v) => Number.isFinite(v) && v > 0)
    .sort((a, b) => a - b);

  const sampleSize = cleaned.length;
  if (sampleSize === 0) return emptyResult();

  if (sampleSize === 1) {
    const v = cleaned[0];
    return {
      suggested: v,
      low: v,
      high: v,
      confidence: "low",
      sampleSize: 1,
      used: 1,
      dropped: 0,
    };
  }

  // 2. IQR fences on the cleaned sample.
  const q1 = percentile(cleaned, 0.25);
  const q3 = percentile(cleaned, 0.75);
  const iqr = q3 - q1;
  const lowFence = q1 - IQR_FENCE * iqr;
  const highFence = q3 + IQR_FENCE * iqr;
  const iqrKept = cleaned.filter((v) => v >= lowFence && v <= highFence);

  // 3. Lowball drop relative to the IQR-kept median. iqrKept always contains at
  //    least the median, so this stays non-empty.
  const iqrMedian = percentile(iqrKept, 0.5);
  const lowballFloor = iqrMedian * LOWBALL_FRACTION;
  const kept = iqrKept.filter((v) => v >= lowballFloor);

  const used = kept.length;
  const dropped = sampleSize - used;

  // 4. Final stats on survivors.
  const suggested = percentile(kept, 0.5);
  const low = percentile(kept, 0.25);
  const high = percentile(kept, 0.75);

  // 5. Confidence.
  const spread = suggested > 0 ? (high - low) / suggested : Infinity;
  let confidence: SuggestedPrice["confidence"];
  if (used < LOW_MAX_USED || spread >= WIDE_SPREAD) {
    confidence = "low";
  } else if (used >= HIGH_MIN_USED && spread <= TIGHT_SPREAD) {
    confidence = "high";
  } else {
    confidence = "medium";
  }

  return { suggested, low, high, confidence, sampleSize, used, dropped };
}
