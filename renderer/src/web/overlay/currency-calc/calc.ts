// Pure PoE2 currency expression calculator.
//
// No I/O, no `eval`, no `new Function`. Parses simple additive expressions
// like `3 div + 20ex - 250 c` against a rates map (canonical currency id ->
// its value in a common base, e.g. exalted) and returns a structured result.

/** Alias (lowercase) -> canonical currency id. */
export const CURRENCY_ALIASES: Record<string, string> = {
  div: "divine",
  divine: "divine",
  ex: "exalted",
  exalt: "exalted",
  exalted: "exalted",
  c: "chaos",
  chaos: "chaos",
  a: "alchemy",
  alch: "alchemy",
  alchemy: "alchemy",
  aug: "augmentation",
  augment: "augmentation",
  augmentation: "augmentation",
  regal: "regal",
  vaal: "vaal",
  mirror: "mirror",
  mir: "mirror",
};

export interface CalcResult {
  /** Running total expressed in `baseCurrency`. */
  total: number;
  /** Label for the unit `total` is expressed in (and the unit of `rates`). */
  baseCurrency: string;
  /** One entry per successfully parsed term; amount/value carry the sign. */
  terms: Array<{ amount: number; currency: string; value: number }>;
  /** Human-readable messages for skipped (unparseable / unknown) terms. */
  errors: string[];
  /** Convenience: `total` expressed in divine, present only if rates has it. */
  inDivine?: number;
}

/** Resolve a raw alias token to its canonical id (falls back to the token). */
function resolveCurrency(alias: string): string {
  return CURRENCY_ALIASES[alias] ?? alias;
}

// Unambiguous number form (no overlapping `[0-9]*\.?[0-9]+`) so a long digit
// run cannot cause quadratic backtracking.
const TERM_RE = /^(\d+(?:\.\d+)?|\.\d+)\s*([a-zA-Z]+)$/;

// A sane upper bound; real expressions are a handful of terms. Anything longer
// is rejected outright rather than parsed, so paste-bombing cannot stall the UI.
const MAX_EXPR_LENGTH = 256;

/**
 * Parse an additive currency expression.
 *
 * Terms are `number + currency alias` (whitespace optional), separated by `+`
 * or `-`; a leading `-` subtracts. Unknown currencies or malformed tokens are
 * collected in `errors` and skipped rather than thrown.
 */
export function parseCurrencyExpression(
  expr: string,
  rates: Record<string, number>,
  baseCurrency = "exalted",
): CalcResult {
  const result: CalcResult = {
    total: 0,
    baseCurrency,
    terms: [],
    errors: [],
  };

  const trimmed = (expr ?? "").trim();
  if (trimmed.length > MAX_EXPR_LENGTH) {
    result.errors.push("Expression too long");
    return result;
  }
  if (trimmed !== "") {
    // Split before every + / - so each raw term keeps its own sign.
    const rawTerms = trimmed.split(/(?=[+-])/);

    for (const raw of rawTerms) {
      const term = raw.trim();
      if (term === "") continue;

      let sign = 1;
      let body = term;
      if (body.startsWith("-")) {
        sign = -1;
        body = body.slice(1).trim();
      } else if (body.startsWith("+")) {
        body = body.slice(1).trim();
      }

      const match = TERM_RE.exec(body);
      if (match === null) {
        result.errors.push(`could not parse term: "${term}"`);
        continue;
      }

      const amount = sign * parseFloat(match[1]);
      const alias = match[2].toLowerCase();
      const currency = resolveCurrency(alias);
      const rate = rates[currency];

      if (typeof rate !== "number" || !Number.isFinite(rate)) {
        result.errors.push(`unknown currency: "${alias}"`);
        continue;
      }

      const value = amount * rate;
      result.terms.push({ amount, currency, value });
      result.total += value;
    }
  }

  const divineRate = rates.divine;
  if (typeof divineRate === "number" && Number.isFinite(divineRate) && divineRate !== 0) {
    result.inDivine = result.total / divineRate;
  }

  return result;
}
