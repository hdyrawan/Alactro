// PURE parser + comparison heuristic for a decoded Path of Building build.
//
// What this relies on in the PoB XML (tolerant, degrades gracefully — missing
// pieces just mean fewer comparisons):
//   * A `<Slot name="..." itemId="..."/>` element per equipped slot. We read
//     `name` and `itemId` and ignore every other attribute.
//   * An `<Item id="...">...text...</Item>` element per item, whose text is the
//     in-game item text (rarity / name / base / mod lines).
//   * Optionally `<Items activeItemSet="N">` with `<ItemSet id="N">` groups; the
//     active set's slots win when present, else all slots are used.
//
// What is GUESSED / not verified against a real PoB2 export (treat as best-
// effort, never as settled fact):
//   * The exact PoB2 slot strings. Matching is done by keyword on a lower-cased
//     slot name (e.g. contains "ring"), not by an exact string table.
//   * The item-text line layout (which line is the name vs base). We only need
//     the mod lines for the comparison, so name/base are extracted leniently
//     and never relied upon for correctness.
//   * Weapon vs off-hand sub-slots are collapsed (see SlotKind in types.ts).
//
// The comparison is a conservative like-for-like heuristic over the stats BOTH
// items expose. It is NOT a DPS/EHP calculation and never claims to be.

import { ItemCategory } from "@/parser/meta";
import type { ParsedItem } from "@/parser/ParsedItem";
import type {
  PobBuild,
  PobBuildData,
  PobItem,
  SlotKind,
  SlotName,
  StatCalculated,
  StatDelta,
  UpgradeVerdict,
  Verdict,
} from "./types";

const EPSILON = 1e-9;

// --- tiny tolerant XML reading --------------------------------------------

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
  "&#39;": "'",
  "&#34;": '"',
};

/** Decode the handful of entities PoB item text can carry. */
export function decodeEntities(text: string): string {
  return text
    .replace(/&(?:amp|lt|gt|quot|apos|#39|#34);/g, (m) => ENTITIES[m] ?? m)
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) =>
      String.fromCodePoint(parseInt(dec, 10)),
    );
}

/** Read one attribute's value from a raw tag attribute string. */
function readAttr(attrs: string, name: string): string | undefined {
  const match = attrs.match(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, "i"));
  return match ? decodeEntities(match[1]) : undefined;
}

interface RawSlot {
  name: string;
  itemId: string;
}

/**
 * Pull the `<Item>` texts and the active `<Slot>` list out of a PoB XML string.
 * Exported for testing; tolerant of unknown surrounding structure.
 */
export function readPobElements(xml: string): {
  items: Map<string, string>;
  slots: RawSlot[];
} {
  const items = new Map<string, string>();
  const itemRe = /<Item\b([^>]*)>([\s\S]*?)<\/Item>/g;
  for (let m = itemRe.exec(xml); m; m = itemRe.exec(xml)) {
    const id = readAttr(m[1], "id");
    if (id) items.set(id, decodeEntities(m[2]));
  }

  const slots = pickActiveSlots(xml);
  return { items, slots };
}

/** Parse every `<Slot .../>` inside a chunk of XML. */
function parseSlots(chunk: string): RawSlot[] {
  const out: RawSlot[] = [];
  const slotRe = /<Slot\b([^>]*?)\/?>/g;
  for (let m = slotRe.exec(chunk); m; m = slotRe.exec(chunk)) {
    const name = readAttr(m[1], "name");
    const itemId = readAttr(m[1], "itemId");
    if (name && itemId) out.push({ name, itemId });
  }
  return out;
}

/** Choose the active item set's slots when declared, else all slots. */
function pickActiveSlots(xml: string): RawSlot[] {
  const activeId = readAttr(
    xml.match(/<Items\b([^>]*)>/)?.[1] ?? "",
    "activeItemSet",
  );
  if (activeId) {
    const setRe = /<ItemSet\b([^>]*)>([\s\S]*?)<\/ItemSet>/g;
    for (let m = setRe.exec(xml); m; m = setRe.exec(xml)) {
      if (readAttr(m[1], "id") === activeId) {
        const slots = parseSlots(m[2]);
        if (slots.length) return slots;
      }
    }
  }
  return parseSlots(xml);
}

// --- item-text parsing -----------------------------------------------------

/** Lines of the form `Key: Value` are PoB/game metadata, not modifiers. */
const META_LINE = /^[A-Za-z][A-Za-z ]*:\s/;

/**
 * Turn one item's verbatim text into a {@link PobItem}. Best-effort: the only
 * field the comparison depends on is `mods`; the rest is informational.
 */
export function parseItemText(slot: SlotName, raw: string): PobItem {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  let rarity: string | undefined;
  let name: string | undefined;
  let baseType: string | undefined;
  const mods: string[] = [];
  const nonMeta: string[] = [];

  for (const line of lines) {
    const rarityMatch = line.match(/^Rarity:\s*(.+)$/i);
    if (rarityMatch) {
      rarity = rarityMatch[1].trim().toUpperCase();
      continue;
    }
    if (META_LINE.test(line)) continue; // Item Level:, Sockets:, LevelReq:, ...
    nonMeta.push(line);
    // A mod line carries at least one number; non-numeric lines are treated as
    // name/base/flavour. This is lenient on purpose and may misfile the rare
    // numberless mod — acceptable for a heuristic.
    if (/[0-9]/.test(line)) mods.push(line);
  }

  if (nonMeta.length >= 1) name = nonMeta[0];
  if (nonMeta.length >= 2 && !/[0-9]/.test(nonMeta[1])) baseType = nonMeta[1];

  return { slot, rarity, name, baseType, mods, raw };
}

/** Parse decoded PoB XML into the runtime build model. */
export function parsePobXml(xml: string): PobBuild {
  const { items, slots } = readPobElements(xml);
  const map = new Map<SlotName, PobItem>();
  for (const slot of slots) {
    const text = items.get(slot.itemId);
    if (text === undefined) continue;
    map.set(slot.name, parseItemText(slot.name, text));
  }
  return { slots: map };
}

// --- serialisation + guard -------------------------------------------------

export function serializePobBuild(build: PobBuild): PobBuildData {
  return {
    importedAt: Date.now(),
    slots: [...build.slots.values()],
  };
}

/** Structural guard for a value read back from localStorage. */
export function isPobBuildData(value: unknown): value is PobBuildData {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  if (typeof v.importedAt !== "number") return false;
  if (!Array.isArray(v.slots)) return false;
  return v.slots.every((item) => {
    if (typeof item !== "object" || item === null) return false;
    const it = item as Record<string, unknown>;
    return typeof it.slot === "string" && Array.isArray(it.mods);
  });
}

// --- stat normalisation ----------------------------------------------------

/**
 * Canonical key for matching an equipped mod line to a checked stat ref.
 * Strips `(implicit)`-style annotations, lower-cases, and replaces every signed
 * number with `#` — which is exactly how a stat ref is already written, e.g.
 * `"+85 to maximum Life"` and ref `"# to maximum Life"` both become
 * `"# to maximum life"`.
 */
export function normalizeStatKey(text: string): string {
  return text
    .replace(/\([^)]*\)/g, " ") // drop (implicit)/(crafted)/(rune)/...
    .replace(/[+-]?\d+(?:\.\d+)?/g, "#")
    .replace(/[+-]#/g, "#") // collapse a leftover sign before a placeholder
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.\s]+$/, "")
    .trim();
}

/** Every signed number found in a line, in order. */
export function extractNumbers(text: string): number[] {
  const out: number[] = [];
  const re = /[+-]?\d+(?:\.\d+)?/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const n = Number(m[0]);
    if (!Number.isNaN(n)) out.push(n);
  }
  return out;
}

function mean(nums: number[]): number {
  if (!nums.length) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

/**
 * The checked item's numeric value for one stat: the sum of its sources'
 * `contributes.value`. Returns `null` when no source carries a roll, so a stat
 * with no numeric data is left out of scoring rather than compared as zero.
 */
export function checkedStatValue(calc: StatCalculated): number | null {
  let total = 0;
  let seen = false;
  for (const source of calc.sources) {
    const roll = source.contributes;
    if (!roll) continue;
    seen = true;
    total += roll.value;
  }
  return seen ? total : null;
}

// --- slot matching ---------------------------------------------------------

/** Broad slot family for a parsed (checked) item's category. */
export function slotKindOfCategory(category?: ItemCategory): SlotKind {
  switch (category) {
    case ItemCategory.Helmet:
      return "helmet";
    case ItemCategory.BodyArmour:
      return "body";
    case ItemCategory.Gloves:
      return "gloves";
    case ItemCategory.Boots:
      return "boots";
    case ItemCategory.Amulet:
      return "amulet";
    case ItemCategory.Ring:
      return "ring";
    case ItemCategory.Belt:
      return "belt";
    case ItemCategory.Quiver:
      return "quiver";
    case ItemCategory.Jewel:
    case ItemCategory.AbyssJewel:
    case ItemCategory.ClusterJewel:
      return "jewel";
    case ItemCategory.Flask:
      return "flask";
    default:
      break;
  }
  if (category && isWeaponOrOffhand(category)) return "weapon";
  return "other";
}

function isWeaponOrOffhand(category: ItemCategory): boolean {
  switch (category) {
    case ItemCategory.Claw:
    case ItemCategory.Bow:
    case ItemCategory.Sceptre:
    case ItemCategory.Wand:
    case ItemCategory.FishingRod:
    case ItemCategory.Staff:
    case ItemCategory.Warstaff:
    case ItemCategory.Dagger:
    case ItemCategory.RuneDagger:
    case ItemCategory.OneHandedAxe:
    case ItemCategory.TwoHandedAxe:
    case ItemCategory.OneHandedMace:
    case ItemCategory.TwoHandedMace:
    case ItemCategory.OneHandedSword:
    case ItemCategory.TwoHandedSword:
    case ItemCategory.Crossbow:
    case ItemCategory.Spear:
    case ItemCategory.Flail:
    case ItemCategory.Focus:
    case ItemCategory.Buckler:
    case ItemCategory.TowerShield:
    case ItemCategory.Targe:
    case ItemCategory.CrestShield:
      return true;
    default:
      return false;
  }
}

/** Broad slot family for a raw PoB slot name, by keyword. */
export function slotKindOfName(name: SlotName): SlotKind {
  const n = name.toLowerCase();
  if (n.includes("body")) return "body";
  if (n.includes("helmet")) return "helmet";
  if (n.includes("glove")) return "gloves";
  if (n.includes("boot")) return "boots";
  if (n.includes("amulet")) return "amulet";
  if (n.includes("ring")) return "ring";
  if (n.includes("belt")) return "belt";
  if (n.includes("quiver")) return "quiver";
  if (n.includes("flask")) return "flask";
  if (n.includes("jewel")) return "jewel";
  if (n.includes("weapon") || n.includes("shield") || n.includes("offhand")) {
    return "weapon";
  }
  return "other";
}

// --- comparison ------------------------------------------------------------

/** `label` with a leading `#`/`+#`/`#%` placeholder removed, for display. */
function cleanStatLabel(ref: string): string {
  return ref.replace(/^[+-]?#%?\s*/, "").trim() || ref;
}

/**
 * Compare a checked item against one equipped PoB item. Conservative: only the
 * stats present on BOTH sides drive the verdict; stats on just one side are
 * reported as `checkedOnly`/`equippedOnly` counts and never flip the result.
 */
export function compareToEquipped(
  checked: ParsedItem,
  equipped: PobItem,
): UpgradeVerdict {
  const checkedKind = slotKindOfCategory(checked.category);
  const equippedKind = slotKindOfName(equipped.slot);
  if (checkedKind !== equippedKind || checkedKind === "other") {
    return {
      slot: equipped.slot,
      verdict: "different-slot",
      deltas: [],
      checkedOnly: 0,
      equippedOnly: 0,
    };
  }

  // Index the equipped item's mod lines by normalised key -> summed value.
  const equippedByKey = new Map<string, number>();
  for (const line of equipped.mods) {
    const key = normalizeStatKey(line);
    if (!key) continue;
    const value = mean(extractNumbers(line));
    equippedByKey.set(key, (equippedByKey.get(key) ?? 0) + value);
  }

  const deltas: StatDelta[] = [];
  const consumed = new Set<string>();
  let checkedOnly = 0;

  for (const calc of checked.statsByType) {
    if (calc.stat.better === 0) continue; // NotComparable
    const value = checkedStatValue(calc);
    if (value === null) continue;

    const key = normalizeStatKey(calc.stat.ref);
    if (equippedByKey.has(key)) {
      const equippedValue = equippedByKey.get(key)!;
      const orient: 1 | -1 = calc.stat.better < 0 ? -1 : 1;
      deltas.push({
        stat: cleanStatLabel(calc.stat.ref),
        checked: value,
        equipped: equippedValue,
        delta: (value - equippedValue) * orient,
        better: orient,
      });
      consumed.add(key);
    } else {
      checkedOnly += 1;
    }
  }

  let equippedOnly = 0;
  for (const key of equippedByKey.keys()) {
    if (!consumed.has(key)) equippedOnly += 1;
  }

  return {
    slot: equipped.slot,
    verdict: verdictFromDeltas(deltas),
    deltas,
    checkedOnly,
    equippedOnly,
  };
}

function verdictFromDeltas(deltas: StatDelta[]): Verdict {
  if (!deltas.length) return "unknown";
  let hasPos = false;
  let hasNeg = false;
  for (const d of deltas) {
    if (d.delta > EPSILON) hasPos = true;
    else if (d.delta < -EPSILON) hasNeg = true;
  }
  if (hasPos && hasNeg) return "sidegrade";
  if (hasPos) return "upgrade";
  if (hasNeg) return "downgrade";
  return "sidegrade"; // all shared stats equal
}

/**
 * Best verdict for a checked item against a whole build: compares against every
 * equipped item of the matching slot family and returns the one with the most
 * shared comparable stats (ties → first). Returns `null` when no slot matches.
 */
export function bestVerdictForItem(
  checked: ParsedItem,
  build: PobBuildData | null | undefined,
): UpgradeVerdict | null {
  if (!build || !Array.isArray(build.slots)) return null;
  const kind = slotKindOfCategory(checked.category);
  if (kind === "other") return null;

  let best: UpgradeVerdict | null = null;
  for (const equipped of build.slots) {
    if (slotKindOfName(equipped.slot) !== kind) continue;
    const verdict = compareToEquipped(checked, equipped);
    if (verdict.verdict === "different-slot") continue;
    if (best === null || verdict.deltas.length > best.deltas.length) {
      best = verdict;
    }
  }
  return best;
}
