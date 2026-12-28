import { describe, it, expect } from "vitest";
import { createMapNotesStore } from "./store";
import type { MapNote } from "./types";

describe("createMapNotesStore", () => {
  it("sets and gets a note case-insensitively", () => {
    const s = createMapNotesStore();
    s.set("MapWorlds_Augury", "MapWorlds_Augury", "watch the boss", 10);
    expect(s.get("mapworlds_augury")?.note).toBe("watch the boss");
    expect(s.list.value).toHaveLength(1);
    expect(s.list.value[0].area).toBe("mapworlds_augury");
    expect(s.list.value[0].label).toBe("MapWorlds_Augury");
  });

  it("replaces an existing note rather than duplicating it", () => {
    const s = createMapNotesStore();
    s.set("a", "A", "first", 1);
    s.set("A", "A", "second", 2);
    expect(s.list.value).toHaveLength(1);
    expect(s.get("a")?.note).toBe("second");
    expect(s.get("a")?.updatedAt).toBe(2);
  });

  it("a blank note deletes the entry", () => {
    const s = createMapNotesStore();
    s.set("a", "A", "something", 1);
    s.set("a", "A", "   ", 2);
    expect(s.get("a")).toBeUndefined();
    expect(s.list.value).toHaveLength(0);
  });

  it("remove deletes by area id", () => {
    const s = createMapNotesStore();
    s.set("a", "A", "note", 1);
    s.remove("A");
    expect(s.list.value).toHaveLength(0);
  });

  it("sanitises malformed persisted input", () => {
    const bad = [
      { area: "x", label: "X", note: "ok", updatedAt: 5 },
      { area: "y", note: "" }, // blank note dropped
      { note: "no area" }, // missing area dropped
      { area: "x", label: "X2", note: "dup wins", updatedAt: 9 }, // de-duped, last wins
      null,
    ] as unknown as MapNote[];
    const s = createMapNotesStore(bad);
    expect(s.list.value).toHaveLength(1);
    expect(s.get("x")?.note).toBe("dup wins");
  });

  it("caps stored notes, evicting the oldest-edited first", () => {
    const s = createMapNotesStore();
    // 1000 is the cap; add 1001 distinct areas, oldest updatedAt should go.
    for (let i = 0; i < 1001; i++) {
      s.set(`area${i}`, `area${i}`, "note", i); // updatedAt ascending
    }
    expect(s.list.value).toHaveLength(1000);
    expect(s.get("area0")).toBeUndefined(); // oldest evicted
    expect(s.get("area1000")?.note).toBe("note"); // newest kept
  });
});
