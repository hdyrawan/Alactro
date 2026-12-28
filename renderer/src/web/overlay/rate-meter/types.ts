// Rate-meter: types shared by the pure meter core and the overlay widget.
//
// Everything here is a read-only projection of the trade client's existing
// RateLimiter state (see web/price-check/trade/RateLimiter.ts and
// web/price-check/trade/common.ts -> RATE_LIMIT_RULES). The meter never mutates
// a limiter or changes rate-limit behaviour; it only reports headroom so the
// user can see how much budget is left before a request would be queued (429).

import type { Widget, Anchor } from "@/web/overlay/interfaces";

/** Colour state of the meter. */
export type RateMeterStatus = "ok" | "low" | "blocked";

/**
 * Minimal read-only view of a live RateLimiter that the meter consumes.
 * Mirrors the public surface of RateLimiter without importing it, so the pure
 * core stays dependency-free. `stack` holds the in-flight slots; each entry's
 * `releasedAt` is the epoch-ms time that slot frees up again.
 */
export interface LimiterLike {
  max: number;
  /** Window length in seconds. */
  window: number;
  stack: ReadonlyArray<{ releasedAt: number }>;
}

/** A named set of limiters, mirroring one RATE_LIMIT_RULES entry. */
export interface LimiterGroup {
  group: string;
  limiters: Iterable<LimiterLike>;
}

/**
 * A plain, clock-free snapshot of one rate-limit window (one RateLimiter).
 * Produced from a LimiterLike at a fixed `now`, then fed to the pure core.
 */
export interface LimiterWindowSnapshot {
  /** Policy group the window belongs to, e.g. "SEARCH". */
  group: string;
  /** Max requests allowed inside the window. */
  max: number;
  /** Window length in seconds. */
  window: number;
  /** Epoch-ms times at which each in-flight slot frees up. */
  releaseTimes: number[];
}

/** Per-window computed view used for display and worst-window selection. */
export interface RateMeterWindow {
  group: string;
  max: number;
  window: number;
  /** Slots currently consumed (max - remaining). */
  used: number;
  /** Slots still free in this window. */
  remaining: number;
  /** Whole seconds until a slot frees; 0 when the window has headroom. */
  resetInSec: number;
}

/** Aggregate meter state: the binding window plus its headline figures. */
export interface RateMeterState {
  /** Requests that can be fired right now across all windows (the minimum). */
  remaining: number;
  /** Whole seconds until the next request is free; 0 when not blocked. */
  resetInSec: number;
  /** The window that constrains the user most, or null when none are known. */
  worstWindow: RateMeterWindow | null;
  state: RateMeterStatus;
}

/** Thresholds for the 'low' colour state. */
export interface RateMeterThresholds {
  /** 'low' when remaining is at or below this absolute count (and < max). */
  lowRemaining: number;
  /** 'low' when remaining/max is at or below this ratio (and < max). */
  lowRatio: number;
}

/** Config entry for the rate-meter overlay widget. */
export interface RateMeterWidget extends Widget {
  anchor: Anchor;
}
