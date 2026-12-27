import { describe, it, expect } from "vitest";
import {
  escapeRegexToken,
  buildOrRegex,
  shortestUniquePrefixes,
} from "./generator";
import snippets from "./snippets.json";

describe("escapeRegexToken", () => {
  it("escapes regex metacharacters so a name matches literally", () => {
    const escaped = escapeRegexToken("Ring (Tier 1).");
    expect(escaped).toBe("Ring \\(Tier 1\\)\\.");
    // The escaped form matches the literal source string.
    expect(new RegExp(escaped).test("Ring (Tier 1).")).toBe(true);
  });

  it("leaves plain text untouched", () => {
    expect(escapeRegexToken("Exalted Orb")).toBe("Exalted Orb");
  });
});

describe("buildOrRegex", () => {
  it("joins terms with a pipe", () => {
    const r = buildOrRegex(["xalted", "ivine"]);
    expect(r.regex).toBe("xalted|ivine");
    expect(r.length).toBe("xalted|ivine".length);
    expect(r.overLimit).toBe(false);
    expect(r.omitted).toEqual([]);
  });

  it("trims whitespace and drops empty terms", () => {
    const r = buildOrRegex(["  fire  ", "", "   ", "cold"]);
    expect(r.regex).toBe("fire|cold");
  });

  it("dedupes while preserving first-seen order", () => {
    const r = buildOrRegex(["fire", "cold", "fire", "fire"]);
    expect(r.regex).toBe("fire|cold");
  });

  it("escapes each term when escape option is set", () => {
    const r = buildOrRegex(["(T1)", "+10%"], { escape: true });
    expect(r.regex).toBe("\\(T1\\)|\\+10%");
  });

  it("greedily fits whole terms within maxLength and lists the rest", () => {
    // "aaaa|bbbb|cccc" = 14 chars; cap at 9 keeps "aaaa|bbbb" (9).
    const r = buildOrRegex(["aaaa", "bbbb", "cccc"], { maxLength: 9 });
    expect(r.regex).toBe("aaaa|bbbb");
    expect(r.length).toBe(9);
    expect(r.overLimit).toBe(true);
    expect(r.omitted).toEqual(["cccc"]);
  });

  it("never cuts a term mid-way; a too-long first term yields empty regex", () => {
    const r = buildOrRegex(["supercalifragilistic", "ok"], { maxLength: 5 });
    expect(r.regex).toBe("");
    expect(r.overLimit).toBe(true);
    expect(r.omitted).toEqual(["supercalifragilistic", "ok"]);
  });

  it("defaults maxLength to 50", () => {
    const long = Array.from({ length: 20 }, (_, i) => `term${i}`);
    const r = buildOrRegex(long);
    expect(r.length).toBeLessThanOrEqual(50);
    expect(r.overLimit).toBe(true);
  });
});

describe("shortestUniquePrefixes", () => {
  it("returns a minimal distinguishing prefix per term", () => {
    expect(shortestUniquePrefixes(["fire", "cold", "chaos"])).toEqual([
      "f",
      "co",
      "ch",
    ]);
  });

  it("falls back to the full term when a prefix would collide", () => {
    // "fir" is a prefix of "fire", so neither can shorten safely.
    expect(shortestUniquePrefixes(["fir", "fire"])).toEqual(["fir", "fire"]);
  });

  it("handles duplicates by returning the full term", () => {
    expect(shortestUniquePrefixes(["div", "div"])).toEqual(["div", "div"]);
  });
});

describe("snippets.json", () => {
  it("has entries with the required shape", () => {
    expect(Array.isArray(snippets)).toBe(true);
    expect(snippets.length).toBeGreaterThan(0);
    for (const snip of snippets) {
      expect(typeof snip.category).toBe("string");
      expect(typeof snip.label).toBe("string");
      expect(typeof snip.pattern).toBe("string");
      expect(snip.pattern.length).toBeGreaterThan(0);
    }
  });

  it("every pattern compiles as a RegExp", () => {
    for (const snip of snippets) {
      expect(() => new RegExp(snip.pattern)).not.toThrow();
    }
  });
});
