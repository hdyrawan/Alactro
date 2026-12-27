// Pure string tooling for building Path of Exile 2 stash/vendor search
// strings. Everything here is read-only and side-effect free: the player
// pastes the output into the in-game search box themselves.

/**
 * Escape regex metacharacters so a literal mod / base name matches as text.
 * e.g. "Ring (Tier 1)" -> "Ring \\(Tier 1\\)".
 */
export function escapeRegexToken(token: string): string {
  return token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface RegexBuildResult {
  /** The joined search string, ready to paste. */
  regex: string;
  /** Character length of `regex` (what the in-game box counts). */
  length: number;
  /** True when one or more terms did not fit within `maxLength`. */
  overLimit: boolean;
  /** Terms that were dropped because they would exceed `maxLength`. */
  omitted: string[];
}

export interface BuildOrRegexOptions {
  /** Max characters the search box accepts. PoE's box defaults to 50. */
  maxLength?: number;
  /** Escape each term so it matches literally. Default false. */
  escape?: boolean;
}

/**
 * Build an alternation (`a|b|c`) from a list of terms.
 *
 * Terms are trimmed, empties dropped, and duplicates removed (first wins,
 * order preserved). Each term is optionally escaped. Terms are then added in
 * order while the joined string stays within `maxLength`; the first term that
 * would overflow, and every term after it, is reported in `omitted`. A term is
 * never cut mid-way.
 */
export function buildOrRegex(
  terms: string[],
  opts: BuildOrRegexOptions = {},
): RegexBuildResult {
  const maxLength = opts.maxLength ?? 50;
  const escape = opts.escape ?? false;

  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of terms) {
    const trimmed = (raw ?? "").trim();
    if (trimmed === "") continue;
    const token = escape ? escapeRegexToken(trimmed) : trimmed;
    if (seen.has(token)) continue;
    seen.add(token);
    cleaned.push(token);
  }

  const omitted: string[] = [];
  let current = "";
  let stopped = false;
  for (const token of cleaned) {
    if (stopped) {
      omitted.push(token);
      continue;
    }
    const candidate = current === "" ? token : current + "|" + token;
    if (candidate.length <= maxLength) {
      current = candidate;
    } else {
      stopped = true;
      omitted.push(token);
    }
  }

  return {
    regex: current,
    length: current.length,
    overLimit: omitted.length > 0,
    omitted,
  };
}

/**
 * For a set of terms, return the shortest leading substring of each that still
 * uniquely identifies it among the others. Where no prefix shorter than the
 * full term is safe (another term shares every prefix, e.g. a duplicate or a
 * term that is itself a prefix of another), the full term is returned.
 *
 * Output is one entry per input, in the same order.
 */
export function shortestUniquePrefixes(terms: string[]): string[] {
  return terms.map((term, idx) => {
    for (let len = 1; len <= term.length; len++) {
      const prefix = term.slice(0, len);
      const collides = terms.some(
        (other, j) => j !== idx && other.startsWith(prefix),
      );
      if (!collides) return prefix;
    }
    // No distinguishing prefix exists: fall back to the full term.
    return term;
  });
}
