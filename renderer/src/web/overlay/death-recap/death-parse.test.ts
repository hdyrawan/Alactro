import { describe, it, expect } from "vitest";
import { parseDeathLine, parseDeaths, createDeathTracker } from "./death-parse";

// Real-shaped PoE2 Client.txt lines (sampled from an actual log). The host
// trims each line before forwarding, so these carry no trailing CR.
const LEVEL_UP =
  "2025/09/11 18:24:03 167830843 3ef232c2 [INFO Client 438888] : Kvan_seven_abyss (Mercenary) is now level 16";
const DEATH =
  "2025/09/11 18:24:14 167841593 3ef232c2 [INFO Client 438888] : Kvan_seven_abyss has been slain.";
const ZONE =
  '2025/09/11 18:24:17 167845515 2caa1afc [DEBUG Client 438888] Generating level 16 area "G2_1" with seed 3515667606';
const TOWN =
  '2026/04/26 09:28:58 1785282093 2caa22d2 [DEBUG Client 443804] Generating level 15 area "G1_town" with seed 1';

// The timestamp on DEATH, constructed the same (local-time) way the parser does.
const DEATH_AT = new Date(2025, 8, 11, 18, 24, 14).getTime();

describe("parseDeathLine", () => {
  it("detects a death line and extracts time + character", () => {
    const info = parseDeathLine(DEATH);
    expect(info).not.toBeNull();
    expect(info!.character).toBe("Kvan_seven_abyss");
    expect(info!.at).toBe(DEATH_AT);
    expect(info!.raw).toBe(DEATH);
    expect(info!.cause).toBeUndefined();
  });

  it("captures a cause when a 'slain by' variant is present", () => {
    const line =
      "2025/09/11 18:24:14 167841593 3ef232c2 [INFO Client 438888] : Kvan has been slain by The Rust King.";
    const info = parseDeathLine(line);
    expect(info).not.toBeNull();
    expect(info!.character).toBe("Kvan");
    expect(info!.cause).toBe("The Rust King");
  });

  it("returns null for a level-up line", () => {
    expect(parseDeathLine(LEVEL_UP)).toBeNull();
  });

  it("returns null for a zone-generation line", () => {
    expect(parseDeathLine(ZONE)).toBeNull();
  });

  it("does NOT match a whisper that merely ends in 'has been slain.'", () => {
    // Whispers start with '@', not ':', so they are never broadcast deaths.
    const whisper =
      "2025/09/11 18:24:14 167841593 3ef232c2 [INFO Client 438888] @From Griefer: lol you have been slain.";
    expect(parseDeathLine(whisper)).toBeNull();
  });

  it("does NOT match NPC dialogue containing the word slain", () => {
    const npc =
      "2025/09/11 18:24:14 167841593 3ef232c2 [INFO Client 438888] Renly: many have been slain here.";
    expect(parseDeathLine(npc)).toBeNull();
  });

  it("returns null for a malformed line without the log prefix", () => {
    expect(parseDeathLine(": Kvan has been slain.")).toBeNull();
    expect(parseDeathLine("")).toBeNull();
    expect(parseDeathLine("garbage")).toBeNull();
  });
});

describe("parseDeaths (correlation)", () => {
  it("correlates area, area level and character level from the stream", () => {
    const deaths = parseDeaths([LEVEL_UP, ZONE, DEATH]);
    expect(deaths).toHaveLength(1);
    expect(deaths[0]).toMatchObject({
      character: "Kvan_seven_abyss",
      level: 16,
      area: "G2_1",
      areaLevel: 16,
      at: DEATH_AT,
    });
  });

  it("accepts a single newline-joined string", () => {
    const deaths = parseDeaths([LEVEL_UP, ZONE, DEATH].join("\n"));
    expect(deaths).toHaveLength(1);
    expect(deaths[0].area).toBe("G2_1");
  });

  it("leaves area and level undefined when no context precedes the death", () => {
    const deaths = parseDeaths([DEATH]);
    expect(deaths).toHaveLength(1);
    expect(deaths[0].area).toBeUndefined();
    expect(deaths[0].areaLevel).toBeUndefined();
    expect(deaths[0].level).toBeUndefined();
    expect(deaths[0].character).toBe("Kvan_seven_abyss");
  });

  it("fills area only when a zone was seen but no level-up", () => {
    const deaths = parseDeaths([ZONE, DEATH]);
    expect(deaths[0].area).toBe("G2_1");
    expect(deaths[0].level).toBeUndefined();
  });

  it("fills level only when a level-up was seen but no zone", () => {
    const deaths = parseDeaths([LEVEL_UP, DEATH]);
    expect(deaths[0].level).toBe(16);
    expect(deaths[0].area).toBeUndefined();
  });

  it("attributes the level to the dying character, not another", () => {
    const otherLevel =
      "2025/09/11 18:24:03 167830843 3ef232c2 [INFO Client 438888] : SomeoneElse (Witch) is now level 40";
    const deaths = parseDeaths([otherLevel, LEVEL_UP, DEATH]);
    expect(deaths[0].character).toBe("Kvan_seven_abyss");
    expect(deaths[0].level).toBe(16);
  });

  it("tracks the most recent zone across multiple zone loads", () => {
    const deaths = parseDeaths([ZONE, TOWN, DEATH]);
    expect(deaths[0].area).toBe("G1_town");
    expect(deaths[0].areaLevel).toBe(15);
  });

  it("returns multiple deaths in stream order", () => {
    const death2 =
      "2025/09/11 18:30:00 168200000 3ef232c2 [INFO Client 438888] : Kvan_seven_abyss has been slain.";
    const deaths = parseDeaths([ZONE, DEATH, death2]);
    expect(deaths).toHaveLength(2);
    expect(deaths[0].at).toBe(DEATH_AT);
    expect(deaths[1].at).toBe(new Date(2025, 8, 11, 18, 30, 0).getTime());
  });

  it("ignores blank and non-event lines", () => {
    const noise =
      "2025/09/11 18:21:43 167690796 f0c29dd2 [INFO Client 438888] Doodad hash: 1705339803";
    const deaths = parseDeaths(["", "   ", noise, ZONE, DEATH]);
    expect(deaths).toHaveLength(1);
    expect(deaths[0].area).toBe("G2_1");
  });

  it("captures cause through the correlating path too", () => {
    const line =
      "2025/09/11 18:24:14 167841593 3ef232c2 [INFO Client 438888] : Kvan_seven_abyss has been slain by a Rogue Exile.";
    const deaths = parseDeaths([ZONE, line]);
    expect(deaths[0].cause).toBe("a Rogue Exile");
    expect(deaths[0].area).toBe("G2_1");
  });
});

describe("createDeathTracker (streaming state)", () => {
  it("keeps zone/level context across separate push batches", () => {
    const tracker = createDeathTracker();
    expect(tracker.push([LEVEL_UP, ZONE])).toHaveLength(0);
    const deaths = tracker.push([DEATH]);
    expect(deaths).toHaveLength(1);
    expect(deaths[0]).toMatchObject({ area: "G2_1", level: 16 });
  });

  it("reset() forgets accumulated context", () => {
    const tracker = createDeathTracker();
    tracker.push([LEVEL_UP, ZONE]);
    tracker.reset();
    const deaths = tracker.push([DEATH]);
    expect(deaths[0].area).toBeUndefined();
    expect(deaths[0].level).toBeUndefined();
  });

  it("caps tracked character levels so a flood of names cannot grow unbounded", () => {
    const tracker = createDeathTracker();
    const lvlLine = (name: string) =>
      `2025/09/11 18:24:03 167830843 3ef232c2 [INFO Client 438888] : ${name} (Mercenary) is now level 50`;
    const slainLine = (name: string) =>
      `2025/09/11 18:24:14 167841593 3ef232c2 [INFO Client 438888] : ${name} has been slain.`;
    // 501 distinct names overflows the 500-entry cap, evicting the oldest.
    const names = Array.from({ length: 501 }, (_, i) => `Char${i}`);
    tracker.push(names.map(lvlLine));
    // Oldest (evicted) name's death carries no level; newest still does.
    expect(tracker.push([slainLine("Char0")])[0].level).toBeUndefined();
    expect(tracker.push([slainLine("Char500")])[0].level).toBe(50);
  });
});

describe("locales", () => {
  it("parses the zone line regardless of client language (it is English in every locale)", () => {
    // Even inside a German session the generation line is English.
    const deaths = parseDeaths([ZONE, DEATH]);
    expect(deaths[0].area).toBe("G2_1");
  });

  it("correlates level from a localised level-up pattern passed via options", () => {
    // German CLIENT_STRINGS.LOG_LEVEL_UP, mirroring how the app injects _$.
    const deLevelUpRe =
      /^(?<char_name>.*) \((?<char_class>.*)\) ist jetzt Stufe (?<level>\d+)$/;
    const deLevelUp =
      "2025/09/11 18:24:03 167830843 3ef232c2 [INFO Client 438888] : Kvan_seven_abyss (Söldner) ist jetzt Stufe 16";
    const deaths = parseDeaths([deLevelUp, ZONE, DEATH], {
      levelUpRe: deLevelUpRe,
    });
    expect(deaths[0].level).toBe(16);
  });

  it("does not pick up a localised level-up when the default English matcher is used", () => {
    const deLevelUp =
      "2025/09/11 18:24:03 167830843 3ef232c2 [INFO Client 438888] : Kvan_seven_abyss (Söldner) ist jetzt Stufe 16";
    const deaths = parseDeaths([deLevelUp, DEATH]);
    expect(deaths[0].level).toBeUndefined();
  });
});
