import type { PseudoContributor, PseudoDef, StatRef } from "./types";

/**
 * Declarative pseudo-stat ruleset.
 *
 * Every `statRef` below is a real identifier from `stats.ndjson` — the exact
 * string that `stat("...")` in `@/assets/data` returns and that
 * `StatCalculated.stat.ref` carries. They are written as plain string literals
 * (rather than wrapped in `stat(...)`) deliberately: this keeps the core a pure
 * data transform with no runtime dependency on the data layer, so it is testable
 * in isolation. When the orchestrator wires this in, the refs match
 * `ctx.statsByType[].stat.ref` directly; if delayed-validation registration is
 * wanted, each ref can be passed through `stat()` at the wiring boundary.
 *
 * Extend coverage by adding entries to PSEUDO_DEFS or new rows to the tables.
 */

function c(statRef: StatRef, weight = 1, required = false): PseudoContributor {
  return required ? { statRef, weight, required } : { statRef, weight };
}

// --- Resistances -----------------------------------------------------------
// weight = number of distinct resistances a mod grants, so summing yields the
// total number of resistance points on the item (matches the real filterPseudo
// multiplier scheme for "total Elemental Resistance").
interface ResInfo {
  ref: StatRef;
  ele: Array<"fire" | "cold" | "lightning">;
  chaos: boolean;
}
const RESISTANCES: ResInfo[] = [
  { ref: "#% to All Resistances", ele: ["fire", "cold", "lightning"], chaos: true },
  { ref: "#% to all Elemental Resistances", ele: ["fire", "cold", "lightning"], chaos: false },
  { ref: "#% to Fire Resistance", ele: ["fire"], chaos: false },
  { ref: "#% to Cold Resistance", ele: ["cold"], chaos: false },
  { ref: "#% to Lightning Resistance", ele: ["lightning"], chaos: false },
  { ref: "#% to Fire and Lightning Resistances", ele: ["fire", "lightning"], chaos: false },
  { ref: "#% to Fire and Cold Resistances", ele: ["fire", "cold"], chaos: false },
  { ref: "#% to Cold and Lightning Resistances", ele: ["cold", "lightning"], chaos: false },
  { ref: "#% to Chaos Resistance", ele: [], chaos: true },
  { ref: "#% to Fire and Chaos Resistances", ele: ["fire"], chaos: true },
  { ref: "#% to Cold and Chaos Resistances", ele: ["cold"], chaos: true },
  { ref: "#% to Lightning and Chaos Resistances", ele: ["lightning"], chaos: true },
];

const eleResContributors = (): PseudoContributor[] =>
  RESISTANCES.filter((r) => r.ele.length).map((r) => c(r.ref, r.ele.length));

const perEleContributors = (
  element: "fire" | "cold" | "lightning",
): PseudoContributor[] =>
  RESISTANCES.filter((r) => r.ele.includes(element)).map((r) => c(r.ref, 1));

const totalResContributors = (): PseudoContributor[] =>
  RESISTANCES.map((r) => c(r.ref, r.ele.length + (r.chaos ? 1 : 0)));

const chaosResContributors = (): PseudoContributor[] =>
  RESISTANCES.filter((r) => r.chaos).map((r) => c(r.ref, 1));

// --- Attributes ------------------------------------------------------------
interface AttrInfo {
  ref: StatRef;
  attrs: Array<"str" | "dex" | "int">;
}
const ATTRIBUTES: AttrInfo[] = [
  { ref: "# to all Attributes", attrs: ["str", "dex", "int"] },
  { ref: "# to Strength", attrs: ["str"] },
  { ref: "# to Dexterity", attrs: ["dex"] },
  { ref: "# to Intelligence", attrs: ["int"] },
  { ref: "# to Strength and Intelligence", attrs: ["str", "int"] },
  { ref: "# to Strength and Dexterity", attrs: ["str", "dex"] },
  { ref: "# to Dexterity and Intelligence", attrs: ["dex", "int"] },
];

const perAttrContributors = (
  attr: "str" | "dex" | "int",
): PseudoContributor[] =>
  ATTRIBUTES.filter((a) => a.attrs.includes(attr)).map((a) => c(a.ref, 1));

const totalAttrContributors = (): PseudoContributor[] =>
  ATTRIBUTES.map((a) => c(a.ref, a.attrs.length));

// --- % increased damage buckets --------------------------------------------
const DAMAGE_BUCKETS: Array<{ id: string; label: string; ref: StatRef }> = [
  { id: "total-increased-damage", label: "#% total increased Damage", ref: "#% increased Damage" },
  { id: "total-increased-elemental-damage", label: "#% total increased Elemental Damage", ref: "#% increased Elemental Damage" },
  { id: "total-increased-fire-damage", label: "#% total increased Fire Damage", ref: "#% increased Fire Damage" },
  { id: "total-increased-cold-damage", label: "#% total increased Cold Damage", ref: "#% increased Cold Damage" },
  { id: "total-increased-lightning-damage", label: "#% total increased Lightning Damage", ref: "#% increased Lightning Damage" },
  { id: "total-increased-physical-damage", label: "#% total increased Physical Damage", ref: "#% increased Physical Damage" },
  { id: "total-increased-chaos-damage", label: "#% total increased Chaos Damage", ref: "#% increased Chaos Damage" },
  { id: "total-increased-spell-damage", label: "#% total increased Spell Damage", ref: "#% increased Spell Damage" },
  { id: "total-increased-attack-damage", label: "#% total increased Attack Damage", ref: "#% increased Attack Damage" },
];

export const PSEUDO_DEFS: PseudoDef[] = [
  // Resistances
  {
    id: "total-elemental-resistance",
    label: "#% total Elemental Resistance",
    ns: "resistance",
    contributors: eleResContributors(),
  },
  {
    id: "total-resistance",
    label: "#% total Resistance",
    ns: "resistance",
    contributors: totalResContributors(),
  },
  {
    id: "total-fire-resistance",
    label: "#% total to Fire Resistance",
    ns: "resistance",
    contributors: perEleContributors("fire"),
  },
  {
    id: "total-cold-resistance",
    label: "#% total to Cold Resistance",
    ns: "resistance",
    contributors: perEleContributors("cold"),
  },
  {
    id: "total-lightning-resistance",
    label: "#% total to Lightning Resistance",
    ns: "resistance",
    contributors: perEleContributors("lightning"),
  },
  {
    id: "total-chaos-resistance",
    label: "#% total to Chaos Resistance",
    ns: "resistance",
    contributors: chaosResContributors(),
  },
  // Attributes
  {
    id: "total-attributes",
    label: "+# total to all Attributes",
    ns: "attribute",
    contributors: totalAttrContributors(),
  },
  {
    id: "total-strength",
    label: "+# total to Strength",
    ns: "attribute",
    contributors: perAttrContributors("str"),
  },
  {
    id: "total-dexterity",
    label: "+# total to Dexterity",
    ns: "attribute",
    contributors: perAttrContributors("dex"),
  },
  {
    id: "total-intelligence",
    label: "+# total to Intelligence",
    ns: "attribute",
    contributors: perAttrContributors("int"),
  },
  // Pools. Strength grants Life and Intelligence grants Mana (×2), mirroring
  // the real filterPseudo weighting; the flat pool mod is `required`.
  {
    id: "total-life",
    label: "+# total maximum Life",
    ns: "life",
    contributors: [
      c("# to maximum Life", 1, true),
      ...perAttrContributors("str").map((x) => ({ ...x, weight: 2 })),
    ],
  },
  {
    id: "total-mana",
    label: "+# total maximum Mana",
    ns: "mana",
    contributors: [
      c("# to maximum Mana", 1, true),
      ...perAttrContributors("int").map((x) => ({ ...x, weight: 2 })),
    ],
  },
  {
    id: "total-energy-shield",
    label: "+# total maximum Energy Shield",
    ns: "energy-shield",
    contributors: [c("# to maximum Energy Shield", 1)],
  },
  {
    id: "total-increased-energy-shield",
    label: "#% total increased maximum Energy Shield",
    ns: "energy-shield",
    contributors: [c("#% increased maximum Energy Shield", 1)],
  },
  {
    id: "total-spirit",
    label: "+# total Spirit",
    ns: "spirit",
    contributors: [c("# to Spirit", 1)],
  },
  // Gem / skill levels
  {
    id: "total-gem-levels",
    label: "+# total to Level of all Skills",
    ns: "skill-level",
    contributors: [c("# to Level of all Skills", 1)],
  },
  {
    id: "total-spell-skill-levels",
    label: "+# total to Level of all Spell Skills",
    ns: "skill-level",
    // "all Skills" also raises spell skills, so it feeds this bucket too.
    contributors: [
      c("# to Level of all Spell Skills", 1),
      c("# to Level of all Skills", 1),
    ],
  },
  {
    id: "total-minion-skill-levels",
    label: "+# total to Level of all Minion Skills",
    ns: "skill-level",
    contributors: [
      c("# to Level of all Minion Skills", 1),
      c("# to Level of all Skills", 1),
    ],
  },
  // % increased damage buckets
  ...DAMAGE_BUCKETS.map((b) => ({
    id: b.id,
    label: b.label,
    ns: "damage",
    contributors: [c(b.ref, 1)],
  })),
];
