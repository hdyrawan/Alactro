import { describe, it, expect } from "vitest";
import {
  normalizePoints,
  trendFromSparkline,
  buildRow,
  buildCurrencyTrends,
} from "./currency-trends";
import type { CurrencyDescriptor, SparklineInput } from "./types";

const RATES: Record<string, number> = {
  divine: 1,
  exalted: 200,
  chaos: 20,
};

const DESCRIPTORS: CurrencyDescriptor[] = [
  { id: "divine", label: "Divine Orb", ref: "Divine Orb" },
  { id: "exalted", label: "Exalted Orb", ref: "Exalted Orb" },
  { id: "chaos", label: "Chaos Orb", ref: "Chaos Orb" },
];

describe("normalizePoints", () => {
  it("drops nulls and non-finite values, keeping order", () => {
    expect(normalizePoints([0, null, 2, NaN, -1])).toEqual([0, 2, -1]);
  });

  it("returns an empty array for missing or non-array input", () => {
    expect(normalizePoints(undefined)).toEqual([]);
    expect(normalizePoints([])).toEqual([]);
  });
});

describe("trendFromSparkline", () => {
  it("uses totalChange for percent and an up direction", () => {
    const t = trendFromSparkline({ totalChange: 5.2, data: [0, 2, 5.2] });
    expect(t.changePercent).toBe(5.2);
    expect(t.direction).toBe("up");
    expect(t.hasTrend).toBe(true);
    expect(t.points).toEqual([0, 2, 5.2]);
  });

  it("reports a down direction for a negative change", () => {
    const t = trendFromSparkline({ totalChange: -3, data: [0, -1, -3] });
    expect(t.direction).toBe("down");
    expect(t.changePercent).toBe(-3);
  });

  it("rounds the percent to one decimal", () => {
    const t = trendFromSparkline({ totalChange: 4.26, data: [0, 4.26] });
    expect(t.changePercent).toBe(4.3);
  });

  it("falls back to the point span when totalChange is absent", () => {
    const t = trendFromSparkline({ data: [1, 3, 7] });
    expect(t.changePercent).toBe(6);
    expect(t.direction).toBe("up");
  });

  it("uses the lone point when only one is present", () => {
    const t = trendFromSparkline({ data: [2] });
    expect(t.changePercent).toBe(2);
    // One point is not drawable as a line.
    expect(t.hasTrend).toBe(false);
  });

  it("reports no trend when there is no data", () => {
    const t = trendFromSparkline(undefined);
    expect(t.hasTrend).toBe(false);
    expect(t.direction).toBe("flat");
    expect(t.changePercent).toBeNull();
    expect(t.points).toEqual([]);
  });

  it("treats a change within the flat threshold as flat", () => {
    const t = trendFromSparkline({ totalChange: 0.3, data: [0, 0.3] }, 0.5);
    expect(t.direction).toBe("flat");
    expect(t.changePercent).toBe(0.3);
  });

  it("ignores a non-finite totalChange and falls back to points", () => {
    const t = trendFromSparkline({
      totalChange: Number.NaN,
      data: [0, 2, 4],
    } as SparklineInput);
    expect(t.changePercent).toBe(4);
  });
});

describe("buildRow", () => {
  it("reads the per-Divine rate and derives the per-Exalted rate", () => {
    const row = buildRow(DESCRIPTORS[2], RATES, undefined);
    expect(row.ratePerDivine).toBe(20);
    expect(row.ratePerExalted).toBe(20 / 200);
  });

  it("gives the exalted row a per-Exalted rate of 1", () => {
    const row = buildRow(DESCRIPTORS[1], RATES, undefined);
    expect(row.ratePerDivine).toBe(200);
    expect(row.ratePerExalted).toBe(1);
  });

  it("returns null rates for a currency absent from the rates map", () => {
    const row = buildRow(
      { id: "mirror", label: "Mirror of Kalandra" },
      RATES,
      undefined,
    );
    expect(row.ratePerDivine).toBeNull();
    expect(row.ratePerExalted).toBeNull();
  });

  it("leaves per-Exalted null when no exalted rate is known", () => {
    const row = buildRow(DESCRIPTORS[0], { divine: 1 }, undefined);
    expect(row.ratePerDivine).toBe(1);
    expect(row.ratePerExalted).toBeNull();
  });

  it("merges the sparkline trend into the row", () => {
    const row = buildRow(DESCRIPTORS[2], RATES, {
      totalChange: 2.5,
      data: [0, 1, 2.5],
    });
    expect(row.direction).toBe("up");
    expect(row.changePercent).toBe(2.5);
    expect(row.hasTrend).toBe(true);
  });
});

describe("buildCurrencyTrends", () => {
  it("builds one row per descriptor, preserving order", () => {
    const model = buildCurrencyTrends(DESCRIPTORS, RATES);
    expect(model.rows.map((r) => r.id)).toEqual(["divine", "exalted", "chaos"]);
  });

  it("keys sparklines by currency id", () => {
    const sparklines: Record<string, SparklineInput | undefined> = {
      chaos: { totalChange: -4, data: [0, -2, -4] },
    };
    const model = buildCurrencyTrends(DESCRIPTORS, RATES, sparklines);
    const chaos = model.rows.find((r) => r.id === "chaos")!;
    const exalted = model.rows.find((r) => r.id === "exalted")!;
    expect(chaos.direction).toBe("down");
    expect(chaos.hasTrend).toBe(true);
    expect(exalted.hasTrend).toBe(false);
  });

  it("reports anyTrend true when at least one row has a sparkline", () => {
    const model = buildCurrencyTrends(DESCRIPTORS, RATES, {
      exalted: { totalChange: 1, data: [0, 1] },
    });
    expect(model.anyTrend).toBe(true);
  });

  it("reports anyTrend false when no sparkline data is available", () => {
    const model = buildCurrencyTrends(DESCRIPTORS, RATES, {});
    expect(model.anyTrend).toBe(false);
  });

  it("handles an empty descriptor list", () => {
    const model = buildCurrencyTrends([], RATES);
    expect(model.rows).toEqual([]);
    expect(model.anyTrend).toBe(false);
  });
});
