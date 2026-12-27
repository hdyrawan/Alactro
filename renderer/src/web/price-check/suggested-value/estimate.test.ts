import { describe, it, expect } from "vitest";
import { estimateSuggestedPrice } from "./estimate";

describe("estimateSuggestedPrice", () => {
  it("computes median and p25/p75 on a tight known cluster", () => {
    const r = estimateSuggestedPrice([8, 9, 10, 11, 12]);
    expect(r.suggested).toBe(10); // median
    expect(r.low).toBe(9); // p25
    expect(r.high).toBe(11); // p75
    expect(r.sampleSize).toBe(5);
    expect(r.used).toBe(5);
    expect(r.dropped).toBe(0);
  });

  it("sorts unordered input and interpolates p25/p75 linearly", () => {
    // sorted [2,4,6,8]: median 5, p25 3.5, p75 6.5
    const r = estimateSuggestedPrice([8, 2, 6, 4]);
    expect(r.suggested).toBe(5);
    expect(r.low).toBe(3.5);
    expect(r.high).toBe(6.5);
    expect(r.used).toBe(4);
    expect(r.dropped).toBe(0);
  });

  it("drops a high IQR outlier (fat-finger listing)", () => {
    const r = estimateSuggestedPrice([
      10, 10, 11, 11, 12, 12, 13, 13, 500,
    ]);
    expect(r.sampleSize).toBe(9);
    expect(r.used).toBe(8);
    expect(r.dropped).toBe(1);
    expect(r.suggested).toBe(11.5); // 500 excluded
    expect(r.suggested).toBeLessThan(20);
  });

  it("drops colluding lowballs the IQR fence misses", () => {
    // three 5s sit low enough to widen Q1 so IQR keeps them; the lowball
    // fraction (35% of the ~100 median) removes them.
    const r = estimateSuggestedPrice([
      5, 5, 5, 100, 100, 100, 100, 101, 102, 103,
    ]);
    expect(r.sampleSize).toBe(10);
    expect(r.used).toBe(7);
    expect(r.dropped).toBe(3);
    expect(r.suggested).toBe(100);
  });

  it("filters non-finite and non-positive values", () => {
    const r = estimateSuggestedPrice([
      100,
      NaN,
      Infinity,
      -Infinity,
      -5,
      0,
      100,
      100,
    ]);
    expect(r.sampleSize).toBe(3); // only the three 100s are valid
    expect(r.used).toBe(3);
    expect(r.suggested).toBe(100);
    expect(r.low).toBe(100);
    expect(r.high).toBe(100);
  });

  it("returns zeros and low confidence for an empty array", () => {
    const r = estimateSuggestedPrice([]);
    expect(r).toEqual({
      suggested: 0,
      low: 0,
      high: 0,
      confidence: "low",
      sampleSize: 0,
      used: 0,
      dropped: 0,
    });
  });

  it("handles a single-element array", () => {
    const r = estimateSuggestedPrice([42]);
    expect(r.suggested).toBe(42);
    expect(r.low).toBe(42);
    expect(r.high).toBe(42);
    expect(r.sampleSize).toBe(1);
    expect(r.used).toBe(1);
    expect(r.dropped).toBe(0);
    expect(r.confidence).toBe("low");
  });

  it("confidence is low for a tiny sample", () => {
    const r = estimateSuggestedPrice([10, 10, 11]);
    expect(r.used).toBeLessThan(5);
    expect(r.confidence).toBe("low");
  });

  it("confidence is high for a large tight sample", () => {
    const r = estimateSuggestedPrice([
      98, 99, 99, 100, 100, 100, 100, 100, 100, 101, 101, 101, 102, 102,
    ]);
    expect(r.used).toBeGreaterThanOrEqual(12);
    expect(r.confidence).toBe("high");
  });

  it("confidence is medium for a mid-sized, moderately spread sample", () => {
    const r = estimateSuggestedPrice([50, 60, 70, 80, 90, 100, 110, 120]);
    expect(r.used).toBe(8);
    expect(r.suggested).toBe(85);
    expect(r.confidence).toBe("medium");
  });

  it("confidence is low when the kept spread is very wide", () => {
    const r = estimateSuggestedPrice([45, 55, 75, 100, 150, 185, 230]);
    expect(r.used).toBe(7); // not a small-sample case
    expect(r.suggested).toBe(100);
    expect(r.confidence).toBe("low");
  });
});
