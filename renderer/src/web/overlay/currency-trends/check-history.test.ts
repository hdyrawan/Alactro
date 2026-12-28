import { describe, it, expect } from "vitest";
import {
  createCheckHistoryStore,
  DEFAULT_MAX_ENTRIES,
} from "./check-history";
import type { PriceCheckRecord } from "./types";

function entry(
  name: string,
  value: number,
  currency = "div",
  checkedAt = 1000,
) {
  return { name, value, currency, checkedAt };
}

describe("createCheckHistoryStore", () => {
  it("records newest first", () => {
    const store = createCheckHistoryStore();
    store.record(entry("Headhunter", 120, "div", 1));
    store.record(entry("Mageblood", 80, "div", 2));
    expect(store.list.value.map((r) => r.name)).toEqual([
      "Mageblood",
      "Headhunter",
    ]);
  });

  it("assigns an id and keeps the provided fields", () => {
    const store = createCheckHistoryStore();
    const rec = store.record(entry("Divine Orb", 1, "div", 5));
    expect(typeof rec.id).toBe("string");
    expect(rec.id.length).toBeGreaterThan(0);
    expect(rec).toMatchObject({
      name: "Divine Orb",
      value: 1,
      currency: "div",
      checkedAt: 5,
    });
  });

  it("trims the name and rejects an empty one", () => {
    const store = createCheckHistoryStore();
    const rec = store.record(entry("  Chaos Orb  ", 20));
    expect(rec.name).toBe("Chaos Orb");
    expect(() => store.record(entry("   ", 1))).toThrow();
  });

  it("rejects a non-finite value", () => {
    const store = createCheckHistoryStore();
    expect(() => store.record(entry("X", Number.NaN))).toThrow();
    expect(() => store.record(entry("X", Infinity))).toThrow();
  });

  it("collapses an immediately repeated identical check", () => {
    const store = createCheckHistoryStore();
    store.record(entry("Mageblood", 80, "div", 1));
    store.record(entry("Mageblood", 80, "div", 9));
    expect(store.list.value).toHaveLength(1);
    expect(store.list.value[0].checkedAt).toBe(9);
  });

  it("keeps distinct consecutive checks", () => {
    const store = createCheckHistoryStore();
    store.record(entry("Mageblood", 80, "div", 1));
    store.record(entry("Mageblood", 81, "div", 2));
    expect(store.list.value).toHaveLength(2);
  });

  it("caps the list to maxEntries", () => {
    const store = createCheckHistoryStore({ maxEntries: 3 });
    for (let i = 0; i < 10; i++) {
      store.record(entry(`item-${i}`, i, "div", i));
    }
    expect(store.list.value).toHaveLength(3);
    expect(store.list.value[0].name).toBe("item-9");
    expect(store.list.value[2].name).toBe("item-7");
  });

  it("removes and clears", () => {
    const store = createCheckHistoryStore();
    const a = store.record(entry("A", 1, "div", 1));
    store.record(entry("B", 2, "div", 2));
    store.remove(a.id);
    expect(store.list.value.map((r) => r.name)).toEqual(["B"]);
    store.clear();
    expect(store.list.value).toEqual([]);
  });

  it("exposes default max entries", () => {
    expect(DEFAULT_MAX_ENTRIES).toBeGreaterThan(0);
  });

  it("toJSON returns detached copies", () => {
    const store = createCheckHistoryStore();
    store.record(entry("A", 1, "div", 1));
    const json = store.toJSON();
    json[0].name = "mutated";
    expect(store.list.value[0].name).toBe("A");
  });

  it("loads from initial, dropping malformed entries and duplicate ids", () => {
    const initial = [
      { id: "1", name: "A", value: 1, currency: "div", checkedAt: 1 },
      { id: "1", name: "dup", value: 2, currency: "div", checkedAt: 2 },
      { id: "2", name: "B", value: Number.NaN, currency: "div", checkedAt: 3 },
      { id: "3", name: "C", value: 3, currency: "div", checkedAt: 4 },
    ] as PriceCheckRecord[];
    const store = createCheckHistoryStore({ initial });
    expect(store.list.value.map((r) => r.id)).toEqual(["1", "3"]);
  });

  it("caps initial entries to maxEntries", () => {
    const initial: PriceCheckRecord[] = Array.from({ length: 5 }, (_, i) => ({
      id: String(i),
      name: `n-${i}`,
      value: i,
      currency: "div",
      checkedAt: i,
    }));
    const store = createCheckHistoryStore({ maxEntries: 2, initial });
    expect(store.list.value).toHaveLength(2);
  });
});
