import { describe, it, expect } from "vitest";
import {
  computeRateMeter,
  computeWindow,
  toWindowSnapshots,
  DEFAULT_THRESHOLDS,
} from "./rate-meter";
import type {
  LimiterGroup,
  LimiterWindowSnapshot,
  RateMeterThresholds,
} from "./types";

const NOW = 1_000_000;

/** Build a window whose `n` used slots free `secs` seconds from NOW. */
function win(
  group: string,
  max: number,
  window: number,
  used: number,
  freeInSec: number[] = [],
): LimiterWindowSnapshot {
  const releaseTimes: number[] = [];
  for (let i = 0; i < used; i++) {
    const sec = freeInSec[i] ?? window;
    releaseTimes.push(NOW + sec * 1000);
  }
  return { group, max, window, releaseTimes };
}

describe("computeWindow", () => {
  it("reports headroom when nothing is in flight", () => {
    const r = computeWindow(win("SEARCH", 5, 10, 0), NOW);
    expect(r.remaining).toBe(5);
    expect(r.used).toBe(0);
    expect(r.resetInSec).toBe(0);
  });

  it("keeps used + remaining equal to max", () => {
    const r = computeWindow(win("SEARCH", 8, 10, 3), NOW);
    expect(r.used).toBe(3);
    expect(r.remaining).toBe(5);
    expect(r.used + r.remaining).toBe(r.max);
  });

  it("drops slots that have already been released", () => {
    // Three slots: two already freed (<= now), one still pending.
    const w: LimiterWindowSnapshot = {
      group: "FETCH",
      max: 4,
      window: 10,
      releaseTimes: [NOW - 500, NOW, NOW + 3000],
    };
    const r = computeWindow(w, NOW);
    expect(r.used).toBe(1);
    expect(r.remaining).toBe(3);
  });

  it("counts reset from the soonest pending slot and rounds up", () => {
    // Fully used; slots free in 2.2s and 4s -> next free in ceil(2.2) = 3s.
    const r = computeWindow(win("SEARCH", 2, 5, 2, [2.2, 4]), NOW);
    expect(r.remaining).toBe(0);
    expect(r.resetInSec).toBe(3);
  });

  it("has no reset countdown while headroom remains", () => {
    const r = computeWindow(win("SEARCH", 2, 5, 1, [4]), NOW);
    expect(r.remaining).toBe(1);
    expect(r.resetInSec).toBe(0);
  });
});

describe("computeRateMeter state thresholds", () => {
  it("is 'ok' with comfortable headroom", () => {
    const r = computeRateMeter([win("SEARCH", 10, 10, 2)], NOW);
    expect(r.remaining).toBe(8);
    expect(r.state).toBe("ok");
  });

  it("is 'low' when the ratio drops to the threshold", () => {
    // 3/10 = 0.30 <= 0.34
    const r = computeRateMeter([win("SEARCH", 10, 10, 7)], NOW);
    expect(r.remaining).toBe(3);
    expect(r.state).toBe("low");
  });

  it("is 'low' on the last absolute slot even above the ratio", () => {
    // 1/4 = 0.25; also remaining <= lowRemaining(1)
    const r = computeRateMeter([win("SEARCH", 4, 10, 3)], NOW);
    expect(r.remaining).toBe(1);
    expect(r.state).toBe("low");
  });

  it("is 'blocked' at zero remaining", () => {
    const r = computeRateMeter([win("SEARCH", 2, 5, 2, [3, 4])], NOW);
    expect(r.remaining).toBe(0);
    expect(r.state).toBe("blocked");
    expect(r.resetInSec).toBe(3);
  });

  it("treats a max=1 window as binary ok/blocked, never low", () => {
    const open = computeRateMeter([win("SEARCH", 1, 5, 0)], NOW);
    expect(open.remaining).toBe(1);
    expect(open.state).toBe("ok");

    const full = computeRateMeter([win("SEARCH", 1, 5, 1, [5])], NOW);
    expect(full.remaining).toBe(0);
    expect(full.state).toBe("blocked");
  });

  it("respects custom thresholds", () => {
    const strict: RateMeterThresholds = { lowRemaining: 3, lowRatio: 0.9 };
    const r = computeRateMeter([win("SEARCH", 10, 10, 1)], NOW, strict);
    // remaining 9, 9/10 = 0.9 <= 0.9 -> low under strict thresholds
    expect(r.remaining).toBe(9);
    expect(r.state).toBe("low");
  });
});

describe("computeRateMeter worst-window selection", () => {
  it("picks the window with the fewest remaining slots", () => {
    const r = computeRateMeter(
      [win("SEARCH", 10, 10, 3), win("FETCH", 4, 60, 3)],
      NOW,
    );
    // SEARCH remaining 7, FETCH remaining 1 -> FETCH binds
    expect(r.remaining).toBe(1);
    expect(r.worstWindow?.group).toBe("FETCH");
    expect(r.state).toBe("low");
  });

  it("remaining is the minimum across windows", () => {
    const r = computeRateMeter(
      [win("A", 5, 10, 1), win("B", 5, 10, 4), win("C", 5, 10, 2)],
      NOW,
    );
    expect(r.remaining).toBe(1); // min(4,1,3)
    expect(r.worstWindow?.group).toBe("B");
  });

  it("a blocked window outranks any open window", () => {
    const r = computeRateMeter(
      [win("SEARCH", 10, 10, 2), win("EXCHANGE", 1, 5, 1, [4])],
      NOW,
    );
    expect(r.state).toBe("blocked");
    expect(r.worstWindow?.group).toBe("EXCHANGE");
    expect(r.resetInSec).toBe(4);
  });

  it("among blocked windows, picks the longest wait", () => {
    const r = computeRateMeter(
      [win("SHORT", 1, 5, 1, [2]), win("LONG", 2, 60, 2, [8, 30])],
      NOW,
    );
    expect(r.state).toBe("blocked");
    expect(r.worstWindow?.group).toBe("LONG");
    expect(r.resetInSec).toBe(8);
  });

  it("ties on remaining break toward the lower ratio", () => {
    // Both remaining 1: BURST 1/2 = 0.5, SUSTAIN 1/10 = 0.1 -> SUSTAIN worse
    const r = computeRateMeter(
      [win("BURST", 2, 5, 1, [4]), win("SUSTAIN", 10, 60, 9)],
      NOW,
    );
    expect(r.remaining).toBe(1);
    expect(r.worstWindow?.group).toBe("SUSTAIN");
  });

  it("returns a neutral reading when no windows are known", () => {
    const r = computeRateMeter([], NOW);
    expect(r).toEqual({
      remaining: 0,
      resetInSec: 0,
      worstWindow: null,
      state: "ok",
    });
  });
});

describe("toWindowSnapshots", () => {
  it("flattens groups and reads each limiter's release times", () => {
    const groups: LimiterGroup[] = [
      {
        group: "SEARCH",
        limiters: [
          { max: 1, window: 5, stack: [{ releasedAt: NOW + 5000 }] },
        ],
      },
      {
        group: "FETCH",
        limiters: [
          { max: 4, window: 10, stack: [] },
          {
            max: 12,
            window: 60,
            stack: [{ releasedAt: NOW + 1000 }, { releasedAt: NOW + 2000 }],
          },
        ],
      },
    ];

    const snaps = toWindowSnapshots(groups, NOW);
    expect(snaps).toHaveLength(3);
    expect(snaps[0]).toEqual({
      group: "SEARCH",
      max: 1,
      window: 5,
      releaseTimes: [NOW + 5000],
    });
    expect(snaps[2].group).toBe("FETCH");
    expect(snaps[2].max).toBe(12);
    expect(snaps[2].releaseTimes).toEqual([NOW + 1000, NOW + 2000]);
  });

  it("feeds straight into computeRateMeter end to end", () => {
    const groups: LimiterGroup[] = [
      {
        group: "SEARCH",
        limiters: [
          { max: 1, window: 5, stack: [{ releasedAt: NOW + 4000 }] },
        ],
      },
    ];
    const r = computeRateMeter(toWindowSnapshots(groups, NOW), NOW);
    expect(r.state).toBe("blocked");
    expect(r.resetInSec).toBe(4);
    expect(r.worstWindow?.group).toBe("SEARCH");
  });
});

describe("DEFAULT_THRESHOLDS", () => {
  it("exposes the documented defaults", () => {
    expect(DEFAULT_THRESHOLDS).toEqual({ lowRemaining: 1, lowRatio: 0.34 });
  });
});
