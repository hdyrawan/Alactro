import { describe, it, expect } from "vitest";
import {
  addRoll,
  computePseudoStat,
  computePseudoStats,
  computePseudoStatsFromStats,
  fromStatsByType,
  indexByRef,
  scaleRoll,
  sumSources,
  zeroRoll,
} from "./pseudo";
import { PSEUDO_DEFS } from "./pseudo-defs";
import type {
  PseudoDef,
  PseudoInputStat,
  PseudoResult,
  StatCalculated,
} from "./types";

const s = (
  ref: string,
  value: number,
  min = value,
  max = value,
): PseudoInputStat => ({ ref, roll: { value, min, max } });

const run = (input: PseudoInputStat[]): PseudoResult[] =>
  computePseudoStats(input);

const byId = (results: PseudoResult[], id: string): PseudoResult | undefined =>
  results.find((r) => r.id === id);

const total = (input: PseudoInputStat[], id: string) => byId(run(input), id)?.total;

describe("roll arithmetic", () => {
  it("adds and scales roll triples component-wise", () => {
    expect(addRoll({ value: 1, min: 2, max: 3 }, { value: 4, min: 5, max: 6 })).toEqual({
      value: 5,
      min: 7,
      max: 9,
    });
    expect(scaleRoll({ value: 2, min: 1, max: 3 }, 3)).toEqual({ value: 6, min: 3, max: 9 });
    expect(zeroRoll()).toEqual({ value: 0, min: 0, max: 0 });
  });
});

describe("total elemental resistance (weighting)", () => {
  it("weights each mod by the number of elements it grants", () => {
    // fire 10 (×1) + all-elemental 20 (×3) + fire&cold 15 (×2) = 10 + 60 + 30
    const t = total(
      [
        s("#% to Fire Resistance", 10),
        s("#% to all Elemental Resistances", 20),
        s("#% to Fire and Cold Resistances", 15),
      ],
      "total-elemental-resistance",
    );
    expect(t).toEqual({ value: 100, min: 100, max: 100 });
  });

  it("excludes pure chaos from the elemental total", () => {
    const res = byId(run([s("#% to Chaos Resistance", 30)]), "total-elemental-resistance");
    expect(res).toBeUndefined();
  });

  it("records the contributing stats and their weights", () => {
    const res = byId(
      run([s("#% to all Elemental Resistances", 20)]),
      "total-elemental-resistance",
    )!;
    expect(res.contributions).toEqual([
      {
        statRef: "#% to all Elemental Resistances",
        weight: 3,
        roll: { value: 20, min: 20, max: 20 },
        weighted: { value: 60, min: 60, max: 60 },
      },
    ]);
  });
});

describe("total resistance including chaos", () => {
  it("weights all-resistances by 4 and chaos by 1", () => {
    // all-res 15 (×4) + chaos 10 (×1) = 60 + 10
    expect(
      total(
        [s("#% to All Resistances", 15), s("#% to Chaos Resistance", 10)],
        "total-resistance",
      ),
    ).toEqual({ value: 70, min: 70, max: 70 });
  });

  it("counts a dual elemental+chaos mod as two resistances", () => {
    // Fire and Chaos: 1 element + chaos => weight 2
    expect(total([s("#% to Fire and Chaos Resistances", 12)], "total-resistance")).toEqual({
      value: 24,
      min: 24,
      max: 24,
    });
  });
});

describe("per-element resistance totals", () => {
  it("sums every mod that grants fire, each weight 1", () => {
    const t = total(
      [
        s("#% to Fire Resistance", 10),
        s("#% to all Elemental Resistances", 8),
        s("#% to Fire and Cold Resistances", 5),
        s("#% to All Resistances", 3),
        s("#% to Cold Resistance", 99), // must be ignored
      ],
      "total-fire-resistance",
    );
    expect(t).toEqual({ value: 26, min: 26, max: 26 });
  });

  it("total chaos resistance pulls every chaos source", () => {
    expect(
      total(
        [
          s("#% to Chaos Resistance", 10),
          s("#% to All Resistances", 5),
          s("#% to Lightning and Chaos Resistances", 7),
        ],
        "total-chaos-resistance",
      ),
    ).toEqual({ value: 22, min: 22, max: 22 });
  });
});

describe("attributes", () => {
  it("total attributes weights all-attributes by 3", () => {
    // all-attr 10 (×3) + str 5 (×1) + str&int 4 (×2) = 30 + 5 + 8
    expect(
      total(
        [
          s("# to all Attributes", 10),
          s("# to Strength", 5),
          s("# to Strength and Intelligence", 4),
        ],
        "total-attributes",
      ),
    ).toEqual({ value: 43, min: 43, max: 43 });
  });

  it("per-attribute total sums only matching sources", () => {
    // strength from: all-attr 10, str 5, str&int 4, str&dex 2 -> 21
    expect(
      total(
        [
          s("# to all Attributes", 10),
          s("# to Strength", 5),
          s("# to Strength and Intelligence", 4),
          s("# to Strength and Dexterity", 2),
          s("# to Intelligence", 50), // ignored for strength
        ],
        "total-strength",
      ),
    ).toEqual({ value: 21, min: 21, max: 21 });
  });
});

describe("pools with required contributor and attribute scaling", () => {
  it("life sums flat life plus strength ×2", () => {
    // life 100 + all-attr 20 (str ×2 => 40) + str 10 (×2 => 20) = 160
    expect(
      total(
        [
          s("# to maximum Life", 100),
          s("# to all Attributes", 20),
          s("# to Strength", 10),
        ],
        "total-life",
      ),
    ).toEqual({ value: 160, min: 160, max: 160 });
  });

  it("life is voided when the required flat-life mod is absent", () => {
    const res = byId(run([s("# to Strength", 40)]), "total-life");
    expect(res).toBeUndefined();
  });

  it("mana sums flat mana plus intelligence ×2", () => {
    // mana 50 + int 10 (×2 => 20) = 70
    expect(
      total([s("# to maximum Mana", 50), s("# to Intelligence", 10)], "total-mana"),
    ).toEqual({ value: 70, min: 70, max: 70 });
  });

  it("energy shield flat and % buckets are independent single-contributor totals", () => {
    const results = run([
      s("# to maximum Energy Shield", 80),
      s("#% increased maximum Energy Shield", 25),
    ]);
    expect(byId(results, "total-energy-shield")!.total.value).toBe(80);
    expect(byId(results, "total-increased-energy-shield")!.total.value).toBe(25);
  });

  it("spirit total is covered", () => {
    expect(total([s("# to Spirit", 30)], "total-spirit")).toEqual({
      value: 30,
      min: 30,
      max: 30,
    });
  });
});

describe("gem and skill levels", () => {
  it("total gem levels reads +Level of all Skills", () => {
    expect(total([s("# to Level of all Skills", 2)], "total-gem-levels")).toEqual({
      value: 2,
      min: 2,
      max: 2,
    });
  });

  it("spell skill levels also pick up +all Skills", () => {
    expect(
      total(
        [s("# to Level of all Spell Skills", 1), s("# to Level of all Skills", 2)],
        "total-spell-skill-levels",
      ),
    ).toEqual({ value: 3, min: 3, max: 3 });
  });
});

describe("% increased damage buckets", () => {
  it("covers generic, elemental, typed, spell and attack buckets", () => {
    const input = [
      s("#% increased Damage", 10),
      s("#% increased Elemental Damage", 11),
      s("#% increased Fire Damage", 12),
      s("#% increased Cold Damage", 13),
      s("#% increased Lightning Damage", 14),
      s("#% increased Physical Damage", 15),
      s("#% increased Chaos Damage", 16),
      s("#% increased Spell Damage", 17),
      s("#% increased Attack Damage", 18),
    ];
    const results = run(input);
    expect(byId(results, "total-increased-damage")!.total.value).toBe(10);
    expect(byId(results, "total-increased-elemental-damage")!.total.value).toBe(11);
    expect(byId(results, "total-increased-fire-damage")!.total.value).toBe(12);
    expect(byId(results, "total-increased-spell-damage")!.total.value).toBe(17);
    expect(byId(results, "total-increased-attack-damage")!.total.value).toBe(18);
  });
});

describe("edge cases", () => {
  it("empty input yields no results", () => {
    expect(computePseudoStats([])).toEqual([]);
  });

  it("drops definitions with no present contributor", () => {
    const results = run([s("#% increased Rarity of Items found", 20)]);
    expect(results).toEqual([]);
  });

  it("produces a partial total from a subset of contributors", () => {
    // only one of several elemental sources present
    const t = total([s("#% to Lightning Resistance", 7)], "total-elemental-resistance");
    expect(t).toEqual({ value: 7, min: 7, max: 7 });
  });

  it("handles negative rolls (e.g. corrupted fire resistance)", () => {
    const t = total(
      [s("#% to Fire Resistance", -10, -10, -10), s("#% to all Elemental Resistances", 20)],
      "total-elemental-resistance",
    );
    // -10×1 + 20×3 = 50
    expect(t).toEqual({ value: 50, min: 50, max: 50 });
  });

  it("carries min/max bounds through weighting, not just value", () => {
    const res = byId(
      run([s("#% to all Elemental Resistances", 20, 15, 25)]),
      "total-elemental-resistance",
    )!;
    expect(res.total).toEqual({ value: 60, min: 45, max: 75 });
  });

  it("indexByRef sums duplicate refs defensively", () => {
    const map = indexByRef([s("# to maximum Life", 50), s("# to maximum Life", 30)]);
    expect(map.get("# to maximum Life")).toEqual({ value: 80, min: 80, max: 80 });
  });
});

describe("custom definitions and single-def helper", () => {
  const defs: PseudoDef[] = [
    {
      id: "custom",
      label: "custom",
      contributors: [
        { statRef: "a", weight: 2 },
        { statRef: "b", weight: 1, required: true },
      ],
    },
  ];

  it("honours a caller-supplied ruleset", () => {
    const out = computePseudoStats([s("a", 5), s("b", 3)], defs);
    expect(out).toHaveLength(1);
    expect(out[0].total.value).toBe(13); // 5×2 + 3
  });

  it("voids a def when its required ref is missing even if others are present", () => {
    expect(computePseudoStats([s("a", 5)], defs)).toEqual([]);
  });

  it("computePseudoStat works on a pre-indexed map", () => {
    const res = computePseudoStat(indexByRef([s("a", 4), s("b", 1)]), defs[0]);
    expect(res!.total.value).toBe(9);
  });
});

describe("adapter from StatCalculated[]", () => {
  const calc = (ref: string, contributes: Array<number | undefined>): StatCalculated =>
    ({
      stat: { ref },
      sources: contributes.map((v) => ({
        contributes: v === undefined ? undefined : { value: v, min: v, max: v },
      })),
    }) as unknown as StatCalculated;

  it("sumSources adds contributes and treats missing rolls as zero", () => {
    expect(sumSources(calc("x", [10, undefined, 5]).sources)).toEqual({
      value: 15,
      min: 15,
      max: 15,
    });
  });

  it("fromStatsByType normalises to one summed roll per ref", () => {
    const input = fromStatsByType([
      calc("#% to Fire Resistance", [10, 5]),
      calc("#% to all Elemental Resistances", [20]),
    ]);
    expect(input).toEqual([
      { ref: "#% to Fire Resistance", roll: { value: 15, min: 15, max: 15 } },
      { ref: "#% to all Elemental Resistances", roll: { value: 20, min: 20, max: 20 } },
    ]);
  });

  it("computePseudoStatsFromStats runs the full pipeline", () => {
    const results = computePseudoStatsFromStats([
      calc("#% to Fire Resistance", [10]),
      calc("#% to all Elemental Resistances", [20]),
    ]);
    // fire 10×1 + all-ele 20×3 = 70
    expect(byId(results, "total-elemental-resistance")!.total.value).toBe(70);
  });
});

describe("bundled ruleset sanity", () => {
  it("has unique ids and non-empty contributor lists", () => {
    const ids = PSEUDO_DEFS.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const def of PSEUDO_DEFS) {
      expect(def.contributors.length).toBeGreaterThan(0);
      expect(def.label.length).toBeGreaterThan(0);
    }
  });
});
