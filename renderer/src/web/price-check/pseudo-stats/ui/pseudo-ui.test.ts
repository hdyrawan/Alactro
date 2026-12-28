import { describe, it, expect } from "vitest";
import { ref } from "vue";
import {
  usePseudoStats,
  pseudoName,
  formatPseudoValue,
  groupTitle,
  OTHER_NS,
} from "./usePseudoStats";
import type { StatCalculated } from "../types";

/** Build a minimal `StatCalculated` with a single contributing source. */
const stat = (
  statRef: string,
  value: number,
  min = value,
  max = value,
): StatCalculated =>
  ({
    stat: { ref: statRef },
    sources: [{ contributes: { value, min, max } }],
  }) as unknown as StatCalculated;

describe("label helpers", () => {
  it("strips the numeric placeholder to a clean name", () => {
    expect(pseudoName("#% total Elemental Resistance")).toBe("total Elemental Resistance");
    expect(pseudoName("+# total maximum Life")).toBe("total maximum Life");
    expect(pseudoName("+# total to Level of all Skills")).toBe("total to Level of all Skills");
  });

  it("formats values with the affix the label implies", () => {
    expect(formatPseudoValue("#% total Elemental Resistance", 30)).toBe("30%");
    expect(formatPseudoValue("+# total maximum Life", 140)).toBe("+140");
    expect(formatPseudoValue("+# total to Spirit", 0)).toBe("0");
    expect(formatPseudoValue("#% total to Fire Resistance", -25)).toBe("-25%");
  });

  it("maps known namespaces and title-cases unknown ones", () => {
    expect(groupTitle("resistance")).toBe("Resistances");
    expect(groupTitle("energy-shield")).toBe("Energy Shield");
    expect(groupTitle(OTHER_NS)).toBe("Other");
    expect(groupTitle("some-new-ns")).toBe("Some New Ns");
  });
});

describe("usePseudoStats visible rows", () => {
  it("surfaces non-zero pseudo totals as rows", () => {
    const { rows } = usePseudoStats([stat("#% to Fire Resistance", 30)]);
    const fire = rows.value.find((r) => r.id === "total-fire-resistance");
    expect(fire).toBeDefined();
    expect(fire!.value).toBe(30);
    expect(fire!.display).toBe("30%");
  });

  it("sums contributors per the framework (strength feeds life ×2)", () => {
    const { rows } = usePseudoStats([
      stat("# to maximum Life", 100),
      stat("# to Strength", 20),
    ]);
    const life = rows.value.find((r) => r.id === "total-life")!;
    expect(life.value).toBe(140);
    expect(life.display).toBe("+140");
    expect(life.ns).toBe("life");
  });

  it("hides a pseudo whose total value is zero", () => {
    // Required flat-life present but zero -> framework yields a result, we drop it.
    const { rows, hasAny } = usePseudoStats([stat("# to maximum Life", 0)]);
    expect(rows.value.some((r) => r.id === "total-life")).toBe(false);
    expect(hasAny.value).toBe(false);
  });

  it("drops definitions with no present contributor", () => {
    const { rows } = usePseudoStats([stat("#% increased Rarity of Items found", 20)]);
    expect(rows.value).toEqual([]);
  });

  it("marks rolls that carry a min/max range", () => {
    const { rows } = usePseudoStats([
      stat("#% to all Elemental Resistances", 20, 15, 25),
    ]);
    const ele = rows.value.find((r) => r.id === "total-elemental-resistance")!;
    expect(ele.isRange).toBe(true);
    expect(ele.min).toBe(45);
    expect(ele.max).toBe(75);
  });

  it("empty input yields nothing", () => {
    const { rows, hasAny, groups } = usePseudoStats([]);
    expect(rows.value).toEqual([]);
    expect(groups.value).toEqual([]);
    expect(hasAny.value).toBe(false);
  });
});

describe("usePseudoStats grouping and ordering", () => {
  const input = [
    stat("#% to Fire Resistance", 30),
    stat("# to maximum Life", 100),
    stat("# to Strength", 20),
    stat("# to Level of all Skills", 2),
    stat("#% increased Fire Damage", 15),
  ];

  it("groups rows by namespace in first-seen (definition) order", () => {
    const { groups } = usePseudoStats(input);
    expect(groups.value.map((g) => g.ns)).toEqual([
      "resistance",
      "attribute",
      "life",
      "skill-level",
      "damage",
    ]);
    expect(groups.value[0].title).toBe("Resistances");
  });

  it("keeps resistance rows in definition order within the group", () => {
    const { groups } = usePseudoStats(input);
    const resistance = groups.value.find((g) => g.ns === "resistance")!;
    expect(resistance.rows.map((r) => r.id)).toEqual([
      "total-elemental-resistance",
      "total-resistance",
      "total-fire-resistance",
    ]);
  });

  it("every grouped row is accounted for in the flat row list", () => {
    const { rows, groups } = usePseudoStats(input);
    const grouped = groups.value.flatMap((g) => g.rows);
    expect(grouped).toHaveLength(rows.value.length);
  });
});

describe("usePseudoStats reactivity", () => {
  it("recomputes when the reactive stats source changes", () => {
    const source = ref<StatCalculated[]>([]);
    const { hasAny, rows } = usePseudoStats(source);
    expect(hasAny.value).toBe(false);

    source.value = [stat("# to Spirit", 30)];
    expect(hasAny.value).toBe(true);
    const spirit = rows.value.find((r) => r.id === "total-spirit")!;
    expect(spirit.display).toBe("+30");
  });
});
