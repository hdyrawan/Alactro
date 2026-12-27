// Merchant Tab Pricing Helper — pure computation only (no I/O, no network).
// Floor-price estimation from trade listing prices plus undercut protection.

export interface FloorEstimate {
  /** Lower-bound sell estimate (the 25th percentile of listed prices). */
  floor: number;
  /** 25th percentile of the cleaned, sorted prices. */
  p25: number;
  /** Median (50th percentile) of the cleaned, sorted prices. */
  median: number;
  /** Count of valid prices that fed the estimate. */
  sampleSize: number;
}

export interface UndercutResult {
  /** True when the input price is below `threshold` of the market floor. */
  belowThreshold: boolean;
  /** inputPrice / floor (0 when there is no usable floor). */
  ratio: number;
  /** A safe reprice suggestion (the market floor). */
  suggested: number;
}

/**
 * Linear-interpolation percentile over an ascending-sorted array.
 * `p` is in [0, 1]. Uses rank = p * (n - 1) interpolated between neighbours.
 */
function percentile(sortedAsc: number[], p: number): number {
  const n = sortedAsc.length;
  if (n === 0) return 0;
  if (n === 1) return sortedAsc[0];

  const rank = p * (n - 1);
  const lo = Math.floor(rank);
  const hi = Math.ceil(rank);
  if (lo === hi) return sortedAsc[lo];

  const frac = rank - lo;
  return sortedAsc[lo] + (sortedAsc[hi] - sortedAsc[lo]) * frac;
}

/**
 * Estimate a floor sell price from raw trade listing prices.
 * Non-finite values and values <= 0 are discarded. The remaining prices are
 * sorted ascending; the floor is their 25th percentile (a conservative,
 * lower-bound sell estimate). An empty sample yields all zeros.
 */
export function estimateFloorPrice(listingPrices: number[]): FloorEstimate {
  const cleaned = listingPrices
    .filter((v) => Number.isFinite(v) && v > 0)
    .sort((a, b) => a - b);

  const sampleSize = cleaned.length;
  if (sampleSize === 0) {
    return { floor: 0, p25: 0, median: 0, sampleSize: 0 };
  }

  const p25 = percentile(cleaned, 0.25);
  const median = percentile(cleaned, 0.5);

  return { floor: p25, p25, median, sampleSize };
}

/**
 * Warn when a proposed price undercuts the market floor too aggressively.
 * `ratio = inputPrice / floor`; `belowThreshold` is true when that ratio is
 * under `threshold` (default 0.75, i.e. priced below 75% of the floor).
 * Division by zero is guarded: with no usable floor there is nothing to
 * undercut, so `belowThreshold` is false.
 */
export function undercutWarning(
  inputPrice: number,
  estimate: FloorEstimate,
  threshold = 0.75,
): UndercutResult {
  const floor = estimate.floor;

  if (!Number.isFinite(floor) || floor <= 0) {
    return { belowThreshold: false, ratio: 0, suggested: floor > 0 ? floor : 0 };
  }

  const ratio = inputPrice / floor;
  const belowThreshold = Number.isFinite(ratio) && ratio < threshold;

  return { belowThreshold, ratio, suggested: floor };
}
