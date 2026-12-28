// Rate-meter: pure core.
//
// Given a read-only snapshot of the trade client's RateLimiter windows, report
// how much request budget is left before the next request would be queued (and
// risk a 429). No Vue, no clock, no I/O: callers pass `now` in so the result is
// deterministic and testable. This never mutates limiter state.

import type {
  LimiterGroup,
  LimiterWindowSnapshot,
  RateMeterState,
  RateMeterStatus,
  RateMeterThresholds,
  RateMeterWindow,
} from "./types";

export const DEFAULT_THRESHOLDS: RateMeterThresholds = {
  lowRemaining: 1,
  lowRatio: 0.34,
};

/**
 * Project live limiter groups into clock-free window snapshots at `now`. Only
 * still-pending release times are carried over (released slots are dropped), so
 * the result is a plain, deterministic value the core can reduce.
 */
export function toWindowSnapshots(
  groups: Iterable<LimiterGroup>,
  now: number,
): LimiterWindowSnapshot[] {
  const out: LimiterWindowSnapshot[] = [];
  for (const { group, limiters } of groups) {
    for (const limiter of limiters) {
      out.push({
        group,
        max: limiter.max,
        window: limiter.window,
        releaseTimes: limiter.stack
          .map((h) => h.releasedAt)
          .filter((t) => t > now),
      });
    }
  }
  return out;
}

/** Compute the per-window view: used, remaining, and reset countdown. */
export function computeWindow(
  w: LimiterWindowSnapshot,
  now: number,
): RateMeterWindow {
  const active = w.releaseTimes.filter((t) => t > now);
  const remaining = Math.max(w.max - active.length, 0);
  const used = w.max - remaining;

  let resetInSec = 0;
  if (remaining <= 0 && active.length > 0) {
    const soonest = Math.min(...active);
    resetInSec = Math.max(0, Math.ceil((soonest - now) / 1000));
  }

  return {
    group: w.group,
    max: w.max,
    window: w.window,
    used,
    remaining,
    resetInSec,
  };
}

/**
 * Is `a` a worse (more binding) constraint than `best`?
 * Blocked windows always win. Among blocked ones the longest wait wins; among
 * open ones the fewest remaining slots win (then the lowest ratio, then the
 * longest window, which is slowest to recover).
 */
function isWorse(a: RateMeterWindow, best: RateMeterWindow): boolean {
  const aBlocked = a.remaining <= 0;
  const bBlocked = best.remaining <= 0;
  if (aBlocked !== bBlocked) return aBlocked;

  if (aBlocked && bBlocked) {
    if (a.resetInSec !== best.resetInSec) return a.resetInSec > best.resetInSec;
    return a.window > best.window;
  }

  if (a.remaining !== best.remaining) return a.remaining < best.remaining;
  const aRatio = a.max > 0 ? a.remaining / a.max : 0;
  const bRatio = best.max > 0 ? best.remaining / best.max : 0;
  if (aRatio !== bRatio) return aRatio < bRatio;
  return a.window > best.window;
}

/** Colour state for the binding window. */
function statusFor(
  w: RateMeterWindow,
  thresholds: RateMeterThresholds,
): RateMeterStatus {
  if (w.remaining <= 0) return "blocked";
  if (
    w.remaining < w.max &&
    (w.remaining <= thresholds.lowRemaining ||
      w.remaining / w.max <= thresholds.lowRatio)
  ) {
    return "low";
  }
  return "ok";
}

/**
 * Reduce every window to a single meter reading. `remaining` is the minimum
 * across windows (a request needs headroom in all of them), `resetInSec` and
 * `state` come from the binding window.
 */
export function computeRateMeter(
  windows: Iterable<LimiterWindowSnapshot>,
  now: number,
  thresholds: RateMeterThresholds = DEFAULT_THRESHOLDS,
): RateMeterState {
  const computed = Array.from(windows, (w) => computeWindow(w, now));

  if (computed.length === 0) {
    return { remaining: 0, resetInSec: 0, worstWindow: null, state: "ok" };
  }

  let worst = computed[0];
  for (let i = 1; i < computed.length; i++) {
    if (isWorse(computed[i], worst)) worst = computed[i];
  }

  return {
    remaining: worst.remaining,
    resetInSec: worst.resetInSec,
    worstWindow: worst,
    state: statusFor(worst, thresholds),
  };
}
