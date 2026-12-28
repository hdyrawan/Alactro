// Currency-trends: types shared by the pure core, the local history store and
// the overlay widget.
//
// Everything the widget shows is a read-only projection of economy data the app
// already loads (see web/background/Prices.ts -> usePoeninja): the currency
// exchange rates map and the per-currency poe.ninja sparkline. Nothing here
// fetches, writes to the game, or invents data; missing trend data is reported
// as missing, never faked.

import type { Widget, Anchor } from "@/web/overlay/interfaces";

/**
 * A currency the widget can display. `id` is the rates-map key (e.g. "exalted",
 * "divine"); `ref` is the poe.ninja item name used to look up its sparkline
 * (e.g. "Exalted Orb"). `label`/`icon` are display metadata the app already owns.
 */
export interface CurrencyDescriptor {
  id: string;
  label: string;
  icon?: string;
  ref?: string;
}

/**
 * Raw sparkline shape as exposed by
 * usePoeninja().findPriceByQuery(...).sparkline. `data` holds cumulative percent
 * change points (oldest -> newest), any of which poe.ninja may leave null.
 */
export interface SparklineInput {
  totalChange?: number;
  data?: Array<number | null>;
}

export type TrendDirection = "up" | "down" | "flat";

/** One display row: a currency, its current rates, and its trend. */
export interface CurrencyTrendRow {
  id: string;
  label: string;
  icon?: string;
  /** Units of this currency per 1 Divine (the app's rate convention), or null. */
  ratePerDivine: number | null;
  /** Units of this currency per 1 Exalted, when an exalted rate is known. */
  ratePerExalted: number | null;
  /** Non-null sparkline points (cumulative % change), oldest -> newest. */
  points: number[];
  /** True when a drawable multi-day sparkline was available for this row. */
  hasTrend: boolean;
  direction: TrendDirection;
  /** Signed percent change over the sparkline window, rounded; null if unknown. */
  changePercent: number | null;
}

/** The whole widget model. */
export interface CurrencyTrendsModel {
  rows: CurrencyTrendRow[];
  /** True when at least one row carries a drawable multi-day sparkline. */
  anyTrend: boolean;
}

export interface CurrencyTrendsOptions {
  /** |changePercent| at or below this reads as "flat". Default 0. */
  flatThreshold?: number;
}

/** A completed price check the user performed, kept in a local history list. */
export interface PriceCheckRecord {
  id: string;
  /** Item name / base shown to the user. */
  name: string;
  /** Value amount, in `currency` units. */
  value: number;
  /** Currency unit, e.g. "div", "exalted", "chaos". */
  currency: string;
  /** Epoch-ms time the check completed. */
  checkedAt: number;
}

/** Config entry for the currency-trends overlay widget. */
export interface CurrencyTrendsWidget extends Widget {
  anchor: Anchor;
}
