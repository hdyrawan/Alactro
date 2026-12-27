import { describe, it, expect } from "vitest";
import {
  parseCurrencyExpression,
  CURRENCY_ALIASES,
  type CalcResult,
} from "./calc";

// Fixed sample rates: each canonical currency's value expressed in exalted.
const RATES: Record<string, number> = {
  exalted: 1,
  divine: 200,
  chaos: 0.5,
  alchemy: 0.2,
  regal: 0.4,
  vaal: 0.3,
  augmentation: 0.05,
  mirror: 180000,
};

describe("parseCurrencyExpression", () => {
  it("evaluates a single term", () => {
    const r = parseCurrencyExpression("3 div", RATES);
    expect(r.total).toBeCloseTo(600);
    expect(r.baseCurrency).toBe("exalted");
    expect(r.errors).toEqual([]);
    expect(r.terms).toEqual([{ amount: 3, currency: "divine", value: 600 }]);
  });

  it("adds terms separated by +", () => {
    const r = parseCurrencyExpression("3 div + 20ex", RATES);
    expect(r.total).toBeCloseTo(620);
    expect(r.terms).toHaveLength(2);
    expect(r.errors).toEqual([]);
  });

  it("subtracts terms with a leading -", () => {
    const r = parseCurrencyExpression("3 div - 250 c", RATES);
    // 600 - 125 = 475
    expect(r.total).toBeCloseTo(475);
    expect(r.terms[1]).toEqual({ amount: -250, currency: "chaos", value: -125 });
  });

  it("handles decimals and tight whitespace", () => {
    const r = parseCurrencyExpression("1.5div+0.5 ex", RATES);
    // 1.5*200 + 0.5*1 = 300.5
    expect(r.total).toBeCloseTo(300.5);
    expect(r.errors).toEqual([]);
  });

  it("resolves aliases to canonical ids", () => {
    const r = parseCurrencyExpression("10 c + 2 exalt + 1 mir", RATES);
    expect(r.terms.map((t) => t.currency)).toEqual([
      "chaos",
      "exalted",
      "mirror",
    ]);
    // 10*0.5 + 2*1 + 1*180000 = 180007
    expect(r.total).toBeCloseTo(180007);
  });

  it("records an error and skips an unknown currency", () => {
    const r = parseCurrencyExpression("3 div + 5 wat", RATES);
    expect(r.total).toBeCloseTo(600);
    expect(r.terms).toHaveLength(1);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toMatch(/unknown currency/i);
  });

  it("records an error for a malformed token", () => {
    const r = parseCurrencyExpression("3 div + abc", RATES);
    expect(r.terms).toHaveLength(1);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toMatch(/could not parse/i);
  });

  it("returns a clean empty result for empty input", () => {
    const r: CalcResult = parseCurrencyExpression("   ", RATES);
    expect(r.total).toBe(0);
    expect(r.terms).toEqual([]);
    expect(r.errors).toEqual([]);
  });

  it("exposes inDivine when rates has divine", () => {
    const r = parseCurrencyExpression("400 ex", RATES);
    expect(r.total).toBeCloseTo(400);
    expect(r.inDivine).toBeCloseTo(2);
  });

  it("omits inDivine when rates lacks divine", () => {
    const r = parseCurrencyExpression("10 ex", { exalted: 1, chaos: 0.5 });
    expect(r.inDivine).toBeUndefined();
  });

  it("respects a custom baseCurrency label", () => {
    const r = parseCurrencyExpression("4 c", { chaos: 1 }, "chaos");
    expect(r.baseCurrency).toBe("chaos");
    expect(r.total).toBeCloseTo(4);
  });

  it("exposes a lowercase alias table", () => {
    expect(CURRENCY_ALIASES.div).toBe("divine");
    expect(CURRENCY_ALIASES.ex).toBe("exalted");
    expect(CURRENCY_ALIASES.mir).toBe("mirror");
  });
});
