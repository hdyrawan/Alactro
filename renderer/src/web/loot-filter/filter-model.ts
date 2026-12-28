/**
 * Pure parser / serialiser for Path of Exile 2 item filters. No I/O.
 *
 * Keywords modelled richly (typed keyword + operator + value list, editable in
 * the UI):
 *   Conditions: BaseType, Class, Rarity, ItemLevel, DropLevel, Quality,
 *     Sockets, StackSize, AreaLevel, WaystoneTier, GemLevel, Width, Height,
 *     Corrupted, Mirrored, Identified.
 *   Actions:    SetTextColor, SetBorderColor, SetBackgroundColor, SetFontSize,
 *     PlayAlertSound, PlayAlertSoundPositional, MinimapIcon, PlayEffect,
 *     DisableDropSound, CustomAlertSound.
 *
 * Everything else is PASS-THROUGH: any other keyword becomes a `FilterUnknown`
 * ({ keyword, rawArgs, raw }) and is re-emitted verbatim, so unknown or
 * game-version-specific keywords round-trip losslessly rather than being
 * dropped or fabricated. Classification only drives UI grouping; because every
 * untouched line is serialised from its stored `raw`, a misclassified keyword
 * still round-trips exactly.
 */

import type {
  BlockKind,
  ComparisonOperator,
  FilterAction,
  FilterBlock,
  FilterColor,
  FilterCondition,
  FilterLine,
  FilterModel,
  FilterValue,
} from "./types";

export const CONDITION_KEYWORDS: ReadonlySet<string> = new Set([
  "BaseType",
  "Class",
  "Rarity",
  "ItemLevel",
  "DropLevel",
  "Quality",
  "Sockets",
  "StackSize",
  "AreaLevel",
  "WaystoneTier",
  "GemLevel",
  "Width",
  "Height",
  "Corrupted",
  "Mirrored",
  "Identified",
]);

export const ACTION_KEYWORDS: ReadonlySet<string> = new Set([
  "SetTextColor",
  "SetBorderColor",
  "SetBackgroundColor",
  "SetFontSize",
  "PlayAlertSound",
  "PlayAlertSoundPositional",
  "MinimapIcon",
  "PlayEffect",
  "DisableDropSound",
  "CustomAlertSound",
]);

export const COLOR_ACTION_KEYWORDS: readonly string[] = [
  "SetTextColor",
  "SetBorderColor",
  "SetBackgroundColor",
];

const BLOCK_KINDS: Record<string, BlockKind> = {
  Show: "Show",
  Hide: "Hide",
  Minimal: "Minimal",
};

const HEADER_RE = /^(\s*)(Show|Hide|Minimal)\b(.*)$/;
const INDENT_RE = /^(\s*)/;
const KEYWORD_RE = /^(\S+)(.*)$/;
const OPERATOR_RE = /^\s*(==|>=|<=|=|<|>)/;
const NUMBER_RE = /^-?\d+(?:\.\d+)?$/;
const VALUE_RE = /"([^"]*)"|(\S+)/g;

function isNumeric(token: string): boolean {
  return NUMBER_RE.test(token);
}

function splitTrailingComment(s: string): { args: string; comment?: string } {
  let inQuote = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"') inQuote = !inQuote;
    else if (c === "#" && !inQuote) {
      return { args: s.slice(0, i), comment: s.slice(i) };
    }
  }
  return { args: s };
}

function tokenizeArgs(s: string): {
  operator?: ComparisonOperator;
  values: FilterValue[];
} {
  let rest = s;
  let operator: ComparisonOperator | undefined;

  const opMatch = OPERATOR_RE.exec(rest);
  if (opMatch) {
    operator = opMatch[1] as ComparisonOperator;
    rest = rest.slice(opMatch[0].length);
  }

  const values: FilterValue[] = [];
  VALUE_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = VALUE_RE.exec(rest)) !== null) {
    if (m[1] !== undefined) {
      values.push({ kind: "string", value: m[1], quoted: true });
    } else {
      const token = m[2];
      if (isNumeric(token))
        values.push({ kind: "number", value: Number(token) });
      else values.push({ kind: "string", value: token, quoted: false });
    }
  }
  return { operator, values };
}

function parseLine(raw: string): FilterLine {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return { type: "blank", raw };
  if (trimmed.startsWith("#")) return { type: "comment", text: trimmed, raw };

  const indent = INDENT_RE.exec(raw)![1];
  const afterIndent = raw.slice(indent.length);
  const kw = KEYWORD_RE.exec(afterIndent)!;
  const keyword = kw[1];
  const remainder = kw[2];

  if (CONDITION_KEYWORDS.has(keyword) || ACTION_KEYWORDS.has(keyword)) {
    const { args, comment } = splitTrailingComment(remainder);
    const { operator, values } = tokenizeArgs(args);
    const type = CONDITION_KEYWORDS.has(keyword) ? "condition" : "action";
    return { type, keyword, operator, values, comment, indent, raw };
  }

  return {
    type: "unknown",
    keyword,
    rawArgs: remainder.replace(/^\s+/, ""),
    indent,
    raw,
  };
}

/**
 * Parse a single body line (condition / action / comment / blank / unknown).
 * The returned line keeps the given text as its `raw`, so serialising it
 * re-emits the text verbatim. Used by the editor for free-form line edits.
 */
export function parseBodyLine(text: string): FilterLine {
  return parseLine(text);
}

export function parseFilter(text: string): FilterModel {
  const newline = text.includes("\r\n") ? "\r\n" : "\n";
  const trailingNewline = text.endsWith("\n");

  let rawLines: string[];
  if (text.length === 0) {
    rawLines = [];
  } else {
    rawLines = text.split(newline);
    if (trailingNewline && rawLines[rawLines.length - 1] === "") rawLines.pop();
  }

  const preamble: FilterLine[] = [];
  const blocks: FilterBlock[] = [];
  let current: FilterBlock | null = null;

  for (const raw of rawLines) {
    const header = HEADER_RE.exec(raw);
    if (header) {
      current = {
        kind: BLOCK_KINDS[header[2]],
        indent: header[1],
        headerRest: header[3],
        lines: [],
      };
      blocks.push(current);
      continue;
    }
    const line = parseLine(raw);
    if (current) current.lines.push(line);
    else preamble.push(line);
  }

  return { preamble, blocks, newline, trailingNewline };
}

function serializeValue(v: FilterValue): string {
  if (v.kind === "number") return String(v.value);
  const needsQuote = v.quoted || v.value.length === 0 || /\s/.test(v.value);
  return needsQuote ? `"${v.value}"` : v.value;
}

function serializeStatement(line: FilterCondition | FilterAction): string {
  const parts: string[] = [line.keyword];
  if (line.operator) parts.push(line.operator);
  for (const v of line.values) parts.push(serializeValue(v));
  let s = line.indent + parts.join(" ");
  if (line.comment) s += " " + line.comment;
  return s;
}

function serializeLine(line: FilterLine): string {
  switch (line.type) {
    case "blank":
    case "comment":
    case "unknown":
      return line.raw;
    case "condition":
    case "action":
      return line.dirty ? serializeStatement(line) : line.raw;
  }
}

export function serializeFilter(model: FilterModel): string {
  const out: string[] = [];
  for (const line of model.preamble) out.push(serializeLine(line));
  for (const block of model.blocks) {
    out.push(block.indent + block.kind + block.headerRest);
    for (const line of block.lines) out.push(serializeLine(line));
  }
  if (out.length === 0) return "";
  const text = out.join(model.newline);
  return model.trailingNewline ? text + model.newline : text;
}

/* ------------------------------------------------------------------ *
 * Typed views (pure, derived — do not mutate)                        *
 * ------------------------------------------------------------------ */

export function conditionsOf(block: FilterBlock): FilterCondition[] {
  return block.lines.filter(
    (l): l is FilterCondition => l.type === "condition",
  );
}

export function actionsOf(block: FilterBlock): FilterAction[] {
  return block.lines.filter((l): l is FilterAction => l.type === "action");
}

export function colorOf(
  block: FilterBlock,
  keyword: string,
): FilterColor | undefined {
  const action = block.lines.find(
    (l): l is FilterAction => l.type === "action" && l.keyword === keyword,
  );
  if (!action) return undefined;
  const nums = action.values
    .filter((v): v is { kind: "number"; value: number } => v.kind === "number")
    .map((v) => v.value);
  if (nums.length < 3) return undefined;
  const color: FilterColor = { r: nums[0], g: nums[1], b: nums[2] };
  if (nums.length >= 4) color.a = nums[3];
  return color;
}

/* ------------------------------------------------------------------ *
 * Constructors                                                        *
 * ------------------------------------------------------------------ */

const DEFAULT_INDENT = "    ";

function num(value: number): FilterValue {
  return { kind: "number", value };
}

export function createEmptyModel(): FilterModel {
  return { preamble: [], blocks: [], newline: "\n", trailingNewline: true };
}

export function makeBlock(kind: BlockKind = "Show"): FilterBlock {
  return { kind, indent: "", headerRest: "", lines: [] };
}

export function makeCondition(
  keyword: string,
  values: FilterValue[],
  operator?: ComparisonOperator,
): FilterCondition {
  const line: FilterCondition = {
    type: "condition",
    keyword,
    operator,
    values,
    indent: DEFAULT_INDENT,
    raw: "",
    dirty: true,
  };
  line.raw = serializeStatement(line);
  return line;
}

export function makeAction(
  keyword: string,
  values: FilterValue[],
  operator?: ComparisonOperator,
): FilterAction {
  const line: FilterAction = {
    type: "action",
    keyword,
    operator,
    values,
    indent: DEFAULT_INDENT,
    raw: "",
    dirty: true,
  };
  line.raw = serializeStatement(line);
  return line;
}

/* ------------------------------------------------------------------ *
 * Mutation helpers (pure — return a new model, never mutate input)    *
 * ------------------------------------------------------------------ */

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function touch(line: FilterCondition | FilterAction): void {
  line.dirty = true;
  line.raw = serializeStatement(line);
}

export function addBlock(
  model: FilterModel,
  kind: BlockKind = "Show",
  at?: number,
): FilterModel {
  const next = clone(model);
  const index = at ?? next.blocks.length;
  next.blocks.splice(index, 0, makeBlock(kind));
  return next;
}

export function removeBlock(model: FilterModel, index: number): FilterModel {
  const next = clone(model);
  next.blocks.splice(index, 1);
  return next;
}

export function duplicateBlock(model: FilterModel, index: number): FilterModel {
  const next = clone(model);
  const block = next.blocks[index];
  if (!block) return next;
  next.blocks.splice(index + 1, 0, clone(block));
  return next;
}

export function moveBlock(
  model: FilterModel,
  from: number,
  to: number,
): FilterModel {
  const next = clone(model);
  if (
    from < 0 ||
    to < 0 ||
    from >= next.blocks.length ||
    to >= next.blocks.length
  ) {
    return next;
  }
  const [block] = next.blocks.splice(from, 1);
  next.blocks.splice(to, 0, block);
  return next;
}

export function setBlockKind(
  model: FilterModel,
  index: number,
  kind: BlockKind,
): FilterModel {
  const next = clone(model);
  const block = next.blocks[index];
  if (block) block.kind = kind;
  return next;
}

export function addLine(
  model: FilterModel,
  blockIndex: number,
  line: FilterLine,
  at?: number,
): FilterModel {
  const next = clone(model);
  const block = next.blocks[blockIndex];
  if (!block) return next;
  const index = at ?? block.lines.length;
  block.lines.splice(index, 0, clone(line));
  return next;
}

export function removeLine(
  model: FilterModel,
  blockIndex: number,
  lineIndex: number,
): FilterModel {
  const next = clone(model);
  const block = next.blocks[blockIndex];
  if (block) block.lines.splice(lineIndex, 1);
  return next;
}

export function replaceLine(
  model: FilterModel,
  blockIndex: number,
  lineIndex: number,
  line: FilterLine,
): FilterModel {
  const next = clone(model);
  const block = next.blocks[blockIndex];
  if (block && block.lines[lineIndex]) block.lines[lineIndex] = clone(line);
  return next;
}

export interface StatementPatch {
  keyword?: string;
  operator?: ComparisonOperator;
  values?: FilterValue[];
  comment?: string;
}

function patchStatement(
  model: FilterModel,
  blockIndex: number,
  lineIndex: number,
  patch: StatementPatch,
  type: "condition" | "action",
): FilterModel {
  const next = clone(model);
  const block = next.blocks[blockIndex];
  const line = block?.lines[lineIndex];
  if (!line || line.type !== type) return next;

  if (patch.keyword !== undefined) line.keyword = patch.keyword;
  if ("operator" in patch) line.operator = patch.operator;
  if (patch.values !== undefined) line.values = patch.values;
  if ("comment" in patch) line.comment = patch.comment;
  touch(line);
  return next;
}

export function setCondition(
  model: FilterModel,
  blockIndex: number,
  lineIndex: number,
  patch: StatementPatch,
): FilterModel {
  return patchStatement(model, blockIndex, lineIndex, patch, "condition");
}

export function setAction(
  model: FilterModel,
  blockIndex: number,
  lineIndex: number,
  patch: StatementPatch,
): FilterModel {
  return patchStatement(model, blockIndex, lineIndex, patch, "action");
}

/** Set (find-or-add) a `Set*Color` action on a block. */
export function setColorAction(
  model: FilterModel,
  blockIndex: number,
  keyword: string,
  color: FilterColor,
): FilterModel {
  const next = clone(model);
  const block = next.blocks[blockIndex];
  if (!block) return next;

  const values: FilterValue[] = [num(color.r), num(color.g), num(color.b)];
  if (color.a !== undefined) values.push(num(color.a));

  const existing = block.lines.find(
    (l): l is FilterAction => l.type === "action" && l.keyword === keyword,
  );
  if (existing) {
    existing.operator = undefined;
    existing.values = values;
    touch(existing);
  } else {
    block.lines.push(makeAction(keyword, values));
  }
  return next;
}

/** Remove every action line with the given keyword from a block. */
export function removeActionByKeyword(
  model: FilterModel,
  blockIndex: number,
  keyword: string,
): FilterModel {
  const next = clone(model);
  const block = next.blocks[blockIndex];
  if (!block) return next;
  block.lines = block.lines.filter(
    (l) => !(l.type === "action" && l.keyword === keyword),
  );
  return next;
}

/** Set (find-or-add) the `SetFontSize` action on a block. */
export function setFontSize(
  model: FilterModel,
  blockIndex: number,
  size: number,
): FilterModel {
  const next = clone(model);
  const block = next.blocks[blockIndex];
  if (!block) return next;

  const existing = block.lines.find(
    (l): l is FilterAction =>
      l.type === "action" && l.keyword === "SetFontSize",
  );
  if (existing) {
    existing.operator = undefined;
    existing.values = [num(size)];
    touch(existing);
  } else {
    block.lines.push(makeAction("SetFontSize", [num(size)]));
  }
  return next;
}
