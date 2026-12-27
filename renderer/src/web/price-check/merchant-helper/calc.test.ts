import { describe, it, expect } from "vitest";
import { estimateFloorPrice, undercutWarning } from "./calc";

describe("estimateFloorPrice", () => {
  it("computes median and p25 on a known array", () => {
    const est = estimateFloorPrice([1, 2, 3, 4, 5]);
    expect(est.median).toBe(3);
    expect(est.p25).toBe(2);
    expect(est.floor).toBe(2); // floor == p25
    expect(est.sampleSize).toBe(5);
  });

  it("interpolates p25 and median linearly for even counts", () => {
    // sorted [2,4,6,8]: rank(median)=1.5 -> 5 ; rank(p25)=0.75 -> 3.5
    const est = estimateFloorPrice([8, 2, 6, 4]);
    expect(est.median).toBe(5);
    expect(est.p25).toBe(3.5);
    expect(est.sampleSize).toBe(4);
  });

  it("sorts unordered input before estimating", () => {
    const est = estimateFloorPrice([5, 1, 4, 2, 3]);
    expect(est.median).toBe(3);
    expect(est.p25).toBe(2);
  });

  it("filters out invalid values (<=0, NaN, Infinity)", () => {
    const est = estimateFloorPrice([
      1,
      2,
      3,
      4,
      5,
      0,
      -10,
      NaN,
      Infinity,
      -Infinity,
    ]);
    expect(est.sampleSize).toBe(5);
    expect(est.median).toBe(3);
    expect(est.p25).toBe(2);
  });

  it("returns zeros for an empty array", () => {
    expect(estimateFloorPrice([])).toEqual({
      floor: 0,
      p25: 0,
      median: 0,
      sampleSize: 0,
    });
  });

  it("returns zeros when every value is invalid", () => {
    expect(estimateFloorPrice([0, -1, NaN, Infinity])).toEqual({
      floor: 0,
      p25: 0,
      median: 0,
      sampleSize: 0,
    });
  });

  it("handles a single valid element", () => {
    const est = estimateFloorPrice([42]);
    expect(est).toEqual({ floor: 42, p25: 42, median: 42, sampleSize: 1 });
  });
});

describe("undercutWarning", () => {
  const estimate = estimateFloorPrice([1, 2, 3, 4, 5]); // floor == 2

  it("flags a price below 75% of the floor", () => {
    const res = undercutWarning(1, estimate); // 1 / 2 = 0.5 < 0.75
    expect(res.belowThreshold).toBe(true);
    expect(res.ratio).toBeCloseTo(0.5);
    expect(res.suggested).toBe(2);
  });

  it("does not flag a price at the threshold", () => {
    const res = undercutWarning(1.5, estimate); // 1.5 / 2 = 0.75, not < 0.75
    expect(res.belowThreshold).toBe(false);
    expect(res.ratio).toBeCloseTo(0.75);
  });

  it("does not flag a price above the floor", () => {
    const res = undercutWarning(3, estimate); // 3 / 2 = 1.5
    expect(res.belowThreshold).toBe(false);
    expect(res.ratio).toBeCloseTo(1.5);
  });

  it("honours a custom threshold", () => {
    const res = undercutWarning(1.8, estimate, 0.95); // 0.9 < 0.95
    expect(res.belowThreshold).toBe(true);
  });

  it("guards against a zero/absent floor", () => {
    const empty = estimateFloorPrice([]);
    const res = undercutWarning(10, empty);
    expect(res.belowThreshold).toBe(false);
    expect(res.ratio).toBe(0);
    expect(res.suggested).toBe(0);
  });
});
