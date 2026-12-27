import rawRules from "./rules.json";

/** A single data-driven risk rule, loaded from rules.json. */
export interface Rule {
  id: string;
  label: string;
  /** JS regex source, matched case-insensitively against each clipboard line. */
  pattern: string;
  severity: "high" | "medium";
  note: string;
}

/** A rule that matched a specific line of the item's clipboard text. */
export interface RiskHit {
  id: string;
  label: string;
  severity: "high" | "medium";
  note: string;
  line: string;
}

/** Overall risk verdict derived from the detected hits. */
export type WaystoneRiskLevel = "safe" | "caution" | "danger";

/** Default rule set, shipped as data in rules.json. */
export const defaultRules: Rule[] = rawRules as unknown as Rule[];

interface CompiledRule extends Rule {
  regex: RegExp;
}

function compileRules(rules: Rule[]): CompiledRule[] {
  return rules.map((rule) => ({
    ...rule,
    regex: new RegExp(rule.pattern, "i"),
  }));
}

/**
 * Scan a PoE2 item clipboard string line by line and return every risk rule
 * that matches. Pure: no I/O, no mutation of inputs. At most one hit per rule
 * id (the first matching line wins), so a repeated mod does not double-count.
 */
export function parseWaystoneRisks(
  clipboard: string,
  rules: Rule[] = defaultRules,
): RiskHit[] {
  const compiled = compileRules(rules);
  const lines = clipboard.split(/\r?\n/);
  const seen = new Set<string>();
  const hits: RiskHit[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.length === 0) continue;
    // Skip modifier metadata headers like { Prefix Modifier "Name" (Tier: 1) }.
    if (line.startsWith("{") || line.startsWith("--------")) continue;

    for (const rule of compiled) {
      if (seen.has(rule.id)) continue;
      if (rule.regex.test(line)) {
        seen.add(rule.id);
        hits.push({
          id: rule.id,
          label: rule.label,
          severity: rule.severity,
          note: rule.note,
          line,
        });
      }
    }
  }

  return hits;
}

/**
 * Collapse a set of hits into one verdict: danger if any high-severity hit,
 * caution if any medium-severity hit, otherwise safe.
 */
export function waystoneRiskLevel(hits: RiskHit[]): WaystoneRiskLevel {
  if (hits.some((hit) => hit.severity === "high")) return "danger";
  if (hits.some((hit) => hit.severity === "medium")) return "caution";
  return "safe";
}
