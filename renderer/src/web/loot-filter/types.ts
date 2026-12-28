/**
 * Data model for a Path of Exile 2 item filter (`.filter`) file.
 *
 * A filter is an ordered list of blocks. Each block starts with a `Show`,
 * `Hide` (or `Minimal`) header and is followed by indented body lines that are
 * either CONDITIONS (match items), ACTIONS (style matched items), comments or
 * blanks. See `filter-model.ts` for which keywords are modelled richly versus
 * passed through verbatim.
 *
 * Fidelity design: every parsed line keeps its original `raw` text. Serialising
 * an untouched line re-emits that `raw`, so `serializeFilter(parseFilter(x))`
 * reproduces `x` exactly for well-formed input. Only lines a mutation helper
 * has touched (`dirty: true`) are regenerated from their typed fields.
 */

export type BlockKind = "Show" | "Hide" | "Minimal";

export type ComparisonOperator = "=" | "==" | "<" | "<=" | ">" | ">=";

/** A single argument on a condition/action line. */
export type FilterValue =
  | { kind: "number"; value: number }
  | { kind: "string"; value: string; quoted: boolean };

interface StatementBase {
  /** Leading whitespace of the source line (preserved for round-trip). */
  indent: string;
  /** The keyword, e.g. `BaseType`, `ItemLevel`, `SetTextColor`. */
  keyword: string;
  /** Comparison operator, when the line uses one (`ItemLevel >= 82`). */
  operator?: ComparisonOperator;
  /** Parsed argument list (quoted strings and/or numbers). */
  values: FilterValue[];
  /** Trailing comment including the leading `#`, when present. */
  comment?: string;
  /** Verbatim source line; the serialisation source while `dirty` is false. */
  raw: string;
  /** Set once a helper edits the typed fields; serialisation regenerates then. */
  dirty?: boolean;
}

export interface FilterCondition extends StatementBase {
  type: "condition";
}

export interface FilterAction extends StatementBase {
  type: "action";
}

/** A whole-line or trailing-on-its-own comment line. */
export interface FilterComment {
  type: "comment";
  /** Comment text including the leading `#`. */
  text: string;
  raw: string;
}

/** A blank (empty / whitespace-only) line. */
export interface FilterBlank {
  type: "blank";
  raw: string;
}

/**
 * A recognised-looking but unmodelled line: kept verbatim so nothing is lost on
 * round-trip. This is the permissive fallback for any keyword we do not model.
 */
export interface FilterUnknown {
  type: "unknown";
  keyword: string;
  rawArgs: string;
  indent: string;
  raw: string;
}

export type FilterLine =
  FilterCondition | FilterAction | FilterComment | FilterBlank | FilterUnknown;

export interface FilterBlock {
  kind: BlockKind;
  /** Indent of the `Show`/`Hide` header line (normally empty). */
  indent: string;
  /** Text after the keyword on the header line (e.g. a trailing comment). */
  headerRest: string;
  /** Ordered body: conditions, actions, comments, blanks and unknowns. */
  lines: FilterLine[];
}

export interface FilterModel {
  /** Lines before the first block (file header comments, blanks). */
  preamble: FilterLine[];
  blocks: FilterBlock[];
  /** Line terminator used by the source (`"\n"` or `"\r\n"`). */
  newline: string;
  /** Whether the source ended with a trailing newline. */
  trailingNewline: boolean;
}

/** An RGBA colour as used by the `Set*Color` actions. */
export interface FilterColor {
  r: number;
  g: number;
  b: number;
  a?: number;
}
