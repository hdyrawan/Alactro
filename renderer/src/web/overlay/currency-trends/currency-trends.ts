// Currency-trends: pure core.
//
// Given a snapshot of the app's currency exchange rates and the per-currency
// poe.ninja sparkline (both already loaded by usePoeninja), build the display
// model: for each chosen currency its current rate vs Divine/Exalted and, when
// sparkline points exist, a trend direction and percent. No Vue, no clock, no
// I/O; the result is a plain value the widget renders. Missing sparkline data is
// reported as a row with `hasTrend: false`, never filled with invented numbers.

import type {
  CurrencyDescriptor,
  CurrencyTrendsModel,
  CurrencyTrendsOptions,
  CurrencyTrendRow,
  SparklineInput,
  TrendDirection,
} from "./types";

/** The rates-map key for the exalted rate, used to derive per-Exalted rates. */
const EXALTED_KEY = "exalted";

function numberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Drop nulls and non-finite entries, keeping order (oldest -> newest). */
export function normalizePoints(data?: Array<number | null>): number[] {
  if (!Array.isArray(data)) return [];
  return data.filter(
    (p): p is number => typeof p === "number" && Number.isFinite(p),
  );
}

function roundPercent(value: number): number {
  return Math.round(value * 10) / 10;
}

function directionOf(
  changePercent: number | null,
  flatThreshold: number,
): TrendDirection {
  if (changePercent === null) return "flat";
  if (changePercent > flatThreshold) return "up";
  if (changePercent < -flatThreshold) return "down";
  return "flat";
}

/**
 * Reduce one sparkline to drawable points, a rounded percent change and a
 * direction. Prefers poe.ninja's own `totalChange`; falls back to the span of
 * the available points. Returns `hasTrend: false` when there is nothing to draw.
 */
export function trendFromSparkline(
  sparkline: SparklineInput | undefined,
  flatThreshold = 0,
): Pick<
  CurrencyTrendRow,
  "points" | "hasTrend" | "direction" | "changePercent"
> {
  const points = normalizePoints(sparkline?.data);

  let changePercent: number | null = null;
  const totalChange = numberOrNull(sparkline?.totalChange);
  if (totalChange !== null) {
    changePercent = totalChange;
  } else if (points.length >= 2) {
    changePercent = points[points.length - 1] - points[0];
  } else if (points.length === 1) {
    changePercent = points[0];
  }

  const rounded = changePercent === null ? null : roundPercent(changePercent);

  return {
    points,
    hasTrend: points.length >= 2,
    direction: directionOf(rounded, flatThreshold),
    changePercent: rounded,
  };
}

/**
 * Build a single row for one currency descriptor from the rates map and that
 * currency's sparkline.
 */
export function buildRow(
  descriptor: CurrencyDescriptor,
  rates: Record<string, number>,
  sparkline: SparklineInput | undefined,
  options: CurrencyTrendsOptions = {},
): CurrencyTrendRow {
  const flatThreshold = options.flatThreshold ?? 0;
  const ratePerDivine = numberOrNull(rates[descriptor.id]);
  const exaltedRate = numberOrNull(rates[EXALTED_KEY]);
  const ratePerExalted =
    exaltedRate !== null && exaltedRate > 0 && ratePerDivine !== null
      ? ratePerDivine / exaltedRate
      : null;

  return {
    id: descriptor.id,
    label: descriptor.label,
    icon: descriptor.icon,
    ratePerDivine,
    ratePerExalted,
    ...trendFromSparkline(sparkline, flatThreshold),
  };
}

/**
 * Build the full widget model from the chosen currencies, the rates snapshot and
 * a map of sparklines keyed by currency id. Rows preserve descriptor order.
 */
export function buildCurrencyTrends(
  descriptors: readonly CurrencyDescriptor[],
  rates: Record<string, number>,
  sparklines: Record<string, SparklineInput | undefined> = {},
  options: CurrencyTrendsOptions = {},
): CurrencyTrendsModel {
  const rows = descriptors.map((descriptor) =>
    buildRow(descriptor, rates, sparklines[descriptor.id], options),
  );

  return {
    rows,
    anyTrend: rows.some((row) => row.hasTrend),
  };
}
