import { describe, it, expect } from "vitest";
import {
  parseFilter,
  serializeFilter,
  conditionsOf,
  actionsOf,
  colorOf,
  createEmptyModel,
  makeCondition,
  makeAction,
  addBlock,
  removeBlock,
  duplicateBlock,
  moveBlock,
  setBlockKind,
  addLine,
  removeLine,
  replaceLine,
  parseBodyLine,
  removeActionByKeyword,
  setCondition,
  setAction,
  setColorAction,
  setFontSize,
} from "./filter-model";
import type { FilterAction, FilterCondition } from "./types";

const SAMPLE = `# My PoE2 filter
# Section: currency

Show # top-tier currency
    Class "Currency"
    BaseType == "Mirror of Kalandra" "Divine Orb"
    SetTextColor 255 0 0 255
    SetBorderColor 255 0 0
    SetFontSize 45
    PlayAlertSound 6 300
    MinimapIcon 0 Red Star

Hide
    Rarity Normal
    ItemLevel < 70
    # noise

Show
    StackSize >= 10
    AreaLevel >= 68
    WaystoneTier >= 10
    Corrupted True
    CustomScuffedKeyword 1 2 3
    DisableDropSound
`;

function cond(
  block: ReturnType<typeof parseFilter>["blocks"][number],
  i: number,
) {
  return conditionsOf(block)[i];
}

describe("parseFilter / serializeFilter round-trip", () => {
  it("reproduces a realistic multi-block filter exactly", () => {
    expect(serializeFilter(parseFilter(SAMPLE))).toBe(SAMPLE);
  });

  it("round-trips empty input to empty string", () => {
    expect(serializeFilter(parseFilter(""))).toBe("");
  });

  it("round-trips a file with no trailing newline", () => {
    const text = `Show\n    BaseType "Exalted Orb"`;
    expect(serializeFilter(parseFilter(text))).toBe(text);
  });

  it("round-trips CRLF line endings", () => {
    const text = "Show\r\n    Rarity Rare\r\n    SetFontSize 40\r\n";
    const model = parseFilter(text);
    expect(model.newline).toBe("\r\n");
    expect(serializeFilter(model)).toBe(text);
  });

  it("round-trips preamble comments and blank lines verbatim", () => {
    const text = "# header\n\n# more\nShow\n    Quality > 0\n";
    expect(serializeFilter(parseFilter(text))).toBe(text);
  });

  it("preserves trailing comments on condition/action lines", () => {
    const text =
      'Show\n    BaseType "Chaos Orb" # keep me\n    SetFontSize 40 # big\n';
    expect(serializeFilter(parseFilter(text))).toBe(text);
  });
});

describe("parseFilter structure", () => {
  it("separates preamble from blocks and records block kinds", () => {
    const model = parseFilter(SAMPLE);
    expect(model.preamble).toHaveLength(3); // 2 comments + 1 blank
    expect(model.blocks.map((b) => b.kind)).toEqual(["Show", "Hide", "Show"]);
  });

  it("keeps the header trailing comment on the block header", () => {
    const model = parseFilter(SAMPLE);
    expect(model.blocks[0].headerRest).toBe(" # top-tier currency");
  });

  it("parses a bare-value condition (Class)", () => {
    const block = parseFilter(SAMPLE).blocks[0];
    const c = cond(block, 0);
    expect(c.keyword).toBe("Class");
    expect(c.operator).toBeUndefined();
    expect(c.values).toEqual([
      { kind: "string", value: "Currency", quoted: true },
    ]);
  });

  it("parses an operator + multi quoted-value condition (BaseType ==)", () => {
    const block = parseFilter(SAMPLE).blocks[0];
    const c = cond(block, 1);
    expect(c.keyword).toBe("BaseType");
    expect(c.operator).toBe("==");
    expect(c.values).toEqual([
      { kind: "string", value: "Mirror of Kalandra", quoted: true },
      { kind: "string", value: "Divine Orb", quoted: true },
    ]);
  });

  it("parses numeric comparison conditions and operators", () => {
    const blocks = parseFilter(SAMPLE).blocks;
    const hide = conditionsOf(blocks[1]);
    expect(hide[0]).toMatchObject({ keyword: "Rarity", operator: undefined });
    expect(hide[1]).toMatchObject({
      keyword: "ItemLevel",
      operator: "<",
      values: [{ kind: "number", value: 70 }],
    });
    const third = conditionsOf(blocks[2]);
    expect(third.map((c) => [c.keyword, c.operator])).toEqual([
      ["StackSize", ">="],
      ["AreaLevel", ">="],
      ["WaystoneTier", ">="],
      ["Corrupted", undefined],
    ]);
  });

  it("parses boolean-style value (Corrupted True)", () => {
    const third = conditionsOf(parseFilter(SAMPLE).blocks[2]);
    const corrupted = third.find((c) => c.keyword === "Corrupted")!;
    expect(corrupted.values).toEqual([
      { kind: "string", value: "True", quoted: false },
    ]);
  });

  it("parses each modelled action type", () => {
    const actions = actionsOf(parseFilter(SAMPLE).blocks[0]);
    const byKeyword = Object.fromEntries(actions.map((a) => [a.keyword, a]));
    expect(byKeyword.SetTextColor.values).toEqual([
      { kind: "number", value: 255 },
      { kind: "number", value: 0 },
      { kind: "number", value: 0 },
      { kind: "number", value: 255 },
    ]);
    expect(byKeyword.SetBorderColor.values).toHaveLength(3);
    expect(byKeyword.SetFontSize.values).toEqual([
      { kind: "number", value: 45 },
    ]);
    expect(byKeyword.PlayAlertSound.values).toEqual([
      { kind: "number", value: 6 },
      { kind: "number", value: 300 },
    ]);
    expect(byKeyword.MinimapIcon.values).toEqual([
      { kind: "number", value: 0 },
      { kind: "string", value: "Red", quoted: false },
      { kind: "string", value: "Star", quoted: false },
    ]);
  });

  it("parses a no-argument action (DisableDropSound)", () => {
    const actions = actionsOf(parseFilter(SAMPLE).blocks[2]);
    const disable = actions.find((a) => a.keyword === "DisableDropSound")!;
    expect(disable.values).toEqual([]);
  });

  it("passes unknown keywords through as raw fallback", () => {
    const block = parseFilter(SAMPLE).blocks[2];
    const unknown = block.lines.find((l) => l.type === "unknown");
    expect(unknown).toMatchObject({
      type: "unknown",
      keyword: "CustomScuffedKeyword",
      rawArgs: "1 2 3",
    });
  });

  it("keeps mid-block comments and blank lines as their own entries", () => {
    const hide = parseFilter(SAMPLE).blocks[1];
    expect(hide.lines.some((l) => l.type === "comment")).toBe(true);
  });
});

describe("colorOf", () => {
  it("reads an RGBA colour from a color action", () => {
    const block = parseFilter(SAMPLE).blocks[0];
    expect(colorOf(block, "SetTextColor")).toEqual({
      r: 255,
      g: 0,
      b: 0,
      a: 255,
    });
  });

  it("reads an RGB colour with no alpha", () => {
    const block = parseFilter(SAMPLE).blocks[0];
    expect(colorOf(block, "SetBorderColor")).toEqual({ r: 255, g: 0, b: 0 });
  });

  it("returns undefined when the action is absent", () => {
    const block = parseFilter(SAMPLE).blocks[1];
    expect(colorOf(block, "SetTextColor")).toBeUndefined();
  });
});

describe("constructors", () => {
  it("makeCondition serialises operator + values", () => {
    const c = makeCondition("ItemLevel", [{ kind: "number", value: 82 }], ">=");
    expect(c.raw).toBe("    ItemLevel >= 82");
    expect(c.dirty).toBe(true);
  });

  it("makeAction quotes strings that contain spaces", () => {
    const a = makeAction("CustomAlertSound", [
      { kind: "string", value: "my sound.wav", quoted: false },
      { kind: "number", value: 300 },
    ]);
    expect(a.raw).toBe('    CustomAlertSound "my sound.wav" 300');
  });
});

describe("mutation helpers", () => {
  it("addBlock appends a block without mutating the input", () => {
    const base = parseFilter(SAMPLE);
    const next = addBlock(base, "Hide");
    expect(base.blocks).toHaveLength(3);
    expect(next.blocks).toHaveLength(4);
    expect(next.blocks[3].kind).toBe("Hide");
  });

  it("addBlock can insert at an index", () => {
    const next = addBlock(parseFilter(SAMPLE), "Show", 0);
    expect(next.blocks[0].lines).toHaveLength(0);
    expect(next.blocks).toHaveLength(4);
  });

  it("removeBlock deletes by index", () => {
    const next = removeBlock(parseFilter(SAMPLE), 1);
    expect(next.blocks.map((b) => b.kind)).toEqual(["Show", "Show"]);
  });

  it("duplicateBlock inserts a deep copy right after", () => {
    const next = duplicateBlock(parseFilter(SAMPLE), 0);
    expect(next.blocks).toHaveLength(4);
    expect(next.blocks[1]).toEqual(next.blocks[0]);
    expect(next.blocks[1]).not.toBe(next.blocks[0]);
  });

  it("moveBlock reorders blocks", () => {
    const next = moveBlock(parseFilter(SAMPLE), 0, 2);
    expect(next.blocks.map((b) => b.kind)).toEqual(["Hide", "Show", "Show"]);
  });

  it("setBlockKind flips Show to Hide and reserialises", () => {
    const next = setBlockKind(parseFilter(SAMPLE), 0, "Hide");
    expect(next.blocks[0].kind).toBe("Hide");
    expect(serializeFilter(next)).toContain("Hide # top-tier currency");
  });

  it("addLine / removeLine edit a block body", () => {
    const base = parseFilter("Show\n    Quality > 0\n");
    const added = addLine(base, 0, makeAction("DisableDropSound", []));
    expect(actionsOf(added.blocks[0])).toHaveLength(1);
    const removed = removeLine(added, 0, 0);
    expect(conditionsOf(removed.blocks[0])).toHaveLength(0);
  });

  it("setCondition updates fields and regenerates the line", () => {
    const base = parseFilter("Show\n    ItemLevel < 70\n");
    const next = setCondition(base, 0, 0, {
      operator: ">=",
      values: [{ kind: "number", value: 82 }],
    });
    const c = next.blocks[0].lines[0] as FilterCondition;
    expect(c.operator).toBe(">=");
    expect(serializeFilter(next)).toBe("Show\n    ItemLevel >= 82\n");
  });

  it("setAction updates an action line", () => {
    const base = parseFilter("Show\n    SetFontSize 30\n");
    const next = setAction(base, 0, 0, {
      values: [{ kind: "number", value: 45 }],
    });
    const a = next.blocks[0].lines[0] as FilterAction;
    expect(a.values).toEqual([{ kind: "number", value: 45 }]);
    expect(serializeFilter(next)).toBe("Show\n    SetFontSize 45\n");
  });

  it("setColorAction updates an existing color action", () => {
    const base = parseFilter("Show\n    SetTextColor 255 0 0 255\n");
    const next = setColorAction(base, 0, "SetTextColor", {
      r: 10,
      g: 20,
      b: 30,
      a: 40,
    });
    expect(serializeFilter(next)).toBe("Show\n    SetTextColor 10 20 30 40\n");
  });

  it("setColorAction appends a color action when absent", () => {
    const base = parseFilter("Show\n    Rarity Rare\n");
    const next = setColorAction(base, 0, "SetBorderColor", {
      r: 1,
      g: 2,
      b: 3,
    });
    expect(serializeFilter(next)).toBe(
      "Show\n    Rarity Rare\n    SetBorderColor 1 2 3\n",
    );
  });

  it("setFontSize updates or appends SetFontSize", () => {
    const appended = setFontSize(parseFilter("Show\n    Rarity Rare\n"), 0, 50);
    expect(serializeFilter(appended)).toBe(
      "Show\n    Rarity Rare\n    SetFontSize 50\n",
    );
    const updated = setFontSize(
      parseFilter("Show\n    SetFontSize 20\n"),
      0,
      50,
    );
    expect(serializeFilter(updated)).toBe("Show\n    SetFontSize 50\n");
  });

  it("replaceLine swaps a body line via parseBodyLine", () => {
    const base = parseFilter("Show\n    ItemLevel < 70\n");
    const next = replaceLine(
      base,
      0,
      0,
      parseBodyLine('    BaseType "Exalted Orb"'),
    );
    expect(serializeFilter(next)).toBe('Show\n    BaseType "Exalted Orb"\n');
  });

  it("parseBodyLine keeps unknown keywords as pass-through", () => {
    const line = parseBodyLine("    SomeFutureKeyword 1 2");
    expect(line).toMatchObject({
      type: "unknown",
      keyword: "SomeFutureKeyword",
    });
  });

  it("removeActionByKeyword strips matching action lines", () => {
    const base = parseFilter("Show\n    SetFontSize 40\n    Rarity Rare\n");
    const next = removeActionByKeyword(base, 0, "SetFontSize");
    expect(serializeFilter(next)).toBe("Show\n    Rarity Rare\n");
  });

  it("createEmptyModel serialises to an empty document", () => {
    expect(serializeFilter(createEmptyModel())).toBe("");
  });
});
