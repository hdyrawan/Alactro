import { describe, it, expect } from "vitest";
import { createSavedSearchStore, type SavedSearch } from "./store";

describe("createSavedSearchStore", () => {
  it("add generates id + createdAt when absent", () => {
    const store = createSavedSearchStore();
    const before = Date.now();
    const entry = store.add({ name: "Chaos boots" });
    const after = Date.now();

    expect(entry.id).toBeTruthy();
    expect(typeof entry.id).toBe("string");
    expect(entry.createdAt).toBeGreaterThanOrEqual(before);
    expect(entry.createdAt).toBeLessThanOrEqual(after);
    expect(store.list.value).toHaveLength(1);
  });

  it("add respects provided id + createdAt and preserves optional fields", () => {
    const store = createSavedSearchStore();
    const entry = store.add({
      id: "fixed",
      createdAt: 42,
      name: "ES chest",
      league: "Standard",
      url: "https://example.test/search/abc",
      query: { foo: "bar" },
    });

    expect(entry).toEqual({
      id: "fixed",
      createdAt: 42,
      name: "ES chest",
      league: "Standard",
      url: "https://example.test/search/abc",
      query: { foo: "bar" },
    });
  });

  it("add prepends newest entries first", () => {
    const store = createSavedSearchStore();
    store.add({ id: "a", name: "First" });
    store.add({ id: "b", name: "Second" });
    store.add({ id: "c", name: "Third" });

    expect(store.list.value.map((e) => e.id)).toEqual(["c", "b", "a"]);
  });

  it("add trims the name and rejects an empty one", () => {
    const store = createSavedSearchStore();
    const entry = store.add({ name: "  trimmed  " });
    expect(entry.name).toBe("trimmed");
    expect(() => store.add({ name: "   " })).toThrow();
    expect(store.list.value).toHaveLength(1);
  });

  it("add guards against duplicate ids", () => {
    const store = createSavedSearchStore();
    store.add({ id: "dup", name: "One" });
    expect(() => store.add({ id: "dup", name: "Two" })).toThrow(/dup/);
    expect(store.list.value).toHaveLength(1);
  });

  it("remove deletes by id and ignores unknown ids", () => {
    const store = createSavedSearchStore();
    store.add({ id: "a", name: "Keep" });
    store.add({ id: "b", name: "Drop" });

    store.remove("b");
    expect(store.list.value.map((e) => e.id)).toEqual(["a"]);

    store.remove("missing");
    expect(store.list.value).toHaveLength(1);
  });

  it("rename updates the name and rejects empty names", () => {
    const store = createSavedSearchStore();
    store.add({ id: "a", name: "Old name" });

    store.rename("a", "  New name  ");
    expect(store.get("a")?.name).toBe("New name");

    expect(() => store.rename("a", "   ")).toThrow();
    expect(store.get("a")?.name).toBe("New name");
  });

  it("get returns the entry or undefined", () => {
    const store = createSavedSearchStore();
    store.add({ id: "a", name: "Here" });

    expect(store.get("a")?.name).toBe("Here");
    expect(store.get("nope")).toBeUndefined();
  });

  it("clear empties the list", () => {
    const store = createSavedSearchStore();
    store.add({ name: "One" });
    store.add({ name: "Two" });

    store.clear();
    expect(store.list.value).toHaveLength(0);
  });

  it("toJSON / load round-trip preserves entries without aliasing", () => {
    const store = createSavedSearchStore();
    store.add({ id: "a", createdAt: 1, name: "A", league: "Hardcore" });
    store.add({ id: "b", createdAt: 2, name: "B" });

    const snapshot = store.toJSON();
    expect(snapshot.map((e) => e.id)).toEqual(["b", "a"]);

    const other = createSavedSearchStore();
    other.load(snapshot);
    expect(other.toJSON()).toEqual(snapshot);

    // mutating the snapshot must not mutate the store
    snapshot[0].name = "mutated";
    expect(other.get("b")?.name).toBe("B");
  });

  it("load dedupes and drops malformed entries", () => {
    const store = createSavedSearchStore();
    const entries = [
      { id: "a", createdAt: 1, name: "A" },
      { id: "a", createdAt: 9, name: "A duplicate" },
      { createdAt: 3, name: "no id" } as unknown as SavedSearch,
      { id: "c", createdAt: 4, name: "C" },
    ];
    store.load(entries);

    expect(store.list.value.map((e) => e.id)).toEqual(["a", "c"]);
    expect(store.get("a")?.name).toBe("A");
  });

  it("initial entries seed the store via the constructor", () => {
    const store = createSavedSearchStore([
      { id: "a", createdAt: 1, name: "Seed A" },
      { id: "b", createdAt: 2, name: "Seed B" },
    ]);
    expect(store.list.value.map((e) => e.id)).toEqual(["a", "b"]);
  });
});
