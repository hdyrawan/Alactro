// Pure Client.txt death parser. No I/O, no game memory, no input automation:
// it only transforms log-line strings the app already tails into death events.
//
// It mirrors the shapes the existing renderer client-log parser recognises
// (`renderer/src/web/client-log/client-log-parser.ts`): the broadcast death
// line "`: <name> has been slain.`", the localised level-up line and the
// locale-independent "`Generating level N area "ID" with seed S`" zone line.

import type {
  DeathEvent,
  DeathLineInfo,
  DeathParseOptions,
  DeathTracker,
} from "./types";

// Whole Client.txt line: timestamp + millis + source tag + "[LVL Client id]" +
// the message body. Mirrors the LogRegex in client-log.ts so we read the same
// stream shape the rest of the app does.
const LINE_RE =
  /^(?<datetime>\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}) \d+ [a-f0-9]+ \[\S+ \S+ \S+\] (?<text>.*)$/;

// Death is a broadcast/local message (leading "`: `"). The optional " by ..."
// tail is defensive: the standard PoE2 line has no killer, so `cause` is
// normally undefined, but a "slain by X" variant would be captured if it ever
// appears.
const SLAIN_RE = /^(?<character>.+?) has been slain(?: by (?<cause>.+?))?\.?$/;

// Area generation line. This text is English in every locale's client strings,
// so one pattern covers all languages. The area id (e.g. "G2_1") matches the
// identifier the app stores as `zoneName`.
const ZONE_RE =
  /^Generating level (?<areaLevel>\d+) area "(?<area>[^"]*)" with seed \d+$/;

// English PoE2 level-up broadcast, matching CLIENT_STRINGS.LOG_LEVEL_UP (en).
// Callers can override via DeathParseOptions.levelUpRe for other locales.
const DEFAULT_LEVEL_UP_RE =
  /^(?<char_name>.*) \((?<char_class>.*)\) is now level (?<level>\d+)$/;

/** Parse the "YYYY/MM/DD HH:MM:SS" prefix into epoch ms (local time). */
function parseTimestamp(datetime: string): number {
  const m = /^(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(
    datetime,
  );
  if (!m) return Number.NaN;
  const [, y, mo, d, h, mi, s] = m;
  return new Date(
    Number(y),
    Number(mo) - 1,
    Number(d),
    Number(h),
    Number(mi),
    Number(s),
  ).getTime();
}

/** Broadcast/local messages are prefixed with "`: `"; return the remainder. */
function broadcastBody(text: string): string | null {
  if (text[0] !== ":") return null;
  return text.slice(1).trim();
}

/**
 * Detect a death event from a single raw Client.txt line.
 *
 * Returns the timestamp, slain character and (rarely) cause. Area and level are
 * NOT available from the death line alone; use {@link parseDeaths} to correlate
 * them from the surrounding stream. Returns `null` for any non-death line.
 */
export function parseDeathLine(line: string): DeathLineInfo | null {
  const lineMatch = LINE_RE.exec(line);
  if (!lineMatch?.groups) return null;

  const body = broadcastBody(lineMatch.groups.text);
  if (body === null) return null;

  const slain = SLAIN_RE.exec(body);
  if (!slain?.groups) return null;

  const at = parseTimestamp(lineMatch.groups.datetime);
  if (Number.isNaN(at)) return null;

  const info: DeathLineInfo = {
    at,
    character: slain.groups.character.trim(),
    raw: line,
  };
  const cause = slain.groups.cause?.trim();
  if (cause) info.cause = cause;
  return info;
}

// Cap on tracked character levels. Names come from chat-forgeable level-up
// broadcasts, so this bounds memory against a flood of distinct names.
const MAX_TRACKED_CHARS = 500;

interface TrackerState {
  area?: string;
  areaLevel?: number;
  levelByChar: Map<string, number>;
}

function updateContext(
  state: TrackerState,
  text: string,
  levelUpRe: RegExp,
): void {
  const zone = ZONE_RE.exec(text);
  if (zone?.groups) {
    state.area = zone.groups.area;
    state.areaLevel = Number.parseInt(zone.groups.areaLevel, 10);
    return;
  }
  const body = broadcastBody(text);
  if (body === null) return;
  const lvl = levelUpRe.exec(body);
  if (lvl?.groups?.char_name && lvl.groups.level) {
    state.levelByChar.set(
      lvl.groups.char_name.trim(),
      Number.parseInt(lvl.groups.level, 10),
    );
    // Level-up lines carry other players' (chat-forgeable) names, so cap the map
    // to bound memory. Map keeps insertion order; drop the oldest entry.
    if (state.levelByChar.size > MAX_TRACKED_CHARS) {
      const oldest = state.levelByChar.keys().next().value;
      if (oldest !== undefined) state.levelByChar.delete(oldest);
    }
  }
}

function processLine(
  state: TrackerState,
  line: string,
  levelUpRe: RegExp,
): DeathEvent | null {
  const lineMatch = LINE_RE.exec(line);
  if (!lineMatch?.groups) return null;
  const text = lineMatch.groups.text;

  const body = broadcastBody(text);
  if (body !== null) {
    const slain = SLAIN_RE.exec(body);
    if (slain?.groups) {
      const at = parseTimestamp(lineMatch.groups.datetime);
      if (Number.isNaN(at)) return null;
      const character = slain.groups.character.trim();
      const death: DeathEvent = { at, character, raw: line };
      const level = state.levelByChar.get(character);
      if (level !== undefined) death.level = level;
      if (state.area !== undefined) death.area = state.area;
      if (state.areaLevel !== undefined) death.areaLevel = state.areaLevel;
      const cause = slain.groups.cause?.trim();
      if (cause) death.cause = cause;
      return death;
    }
  }

  updateContext(state, text, levelUpRe);
  return null;
}

function toLines(input: string | string[]): string[] {
  const arr = Array.isArray(input) ? input : input.split("\n");
  return arr.map((l) => l.trim()).filter((l) => l.length > 0);
}

/**
 * A stateful streaming death parser. Keeps zone and per-character level context
 * across `push` calls, so a death in one log batch is correctly attributed to a
 * zone/level seen in an earlier batch.
 */
export function createDeathTracker(
  options: DeathParseOptions = {},
): DeathTracker {
  const levelUpRe = options.levelUpRe ?? DEFAULT_LEVEL_UP_RE;
  let state: TrackerState = { levelByChar: new Map() };

  return {
    push(input) {
      const out: DeathEvent[] = [];
      for (const line of toLines(input)) {
        const death = processLine(state, line, levelUpRe);
        if (death) out.push(death);
      }
      return out;
    },
    reset() {
      state = { levelByChar: new Map() };
    },
  };
}

/**
 * Parse every death out of a block of Client.txt lines in one shot, correlating
 * each death with the most recent zone and the dying character's last level.
 *
 * `input` may be a single newline-joined string or an array of lines. Pure: it
 * builds fresh context each call and returns a new array.
 */
export function parseDeaths(
  input: string | string[],
  options: DeathParseOptions = {},
): DeathEvent[] {
  return createDeathTracker(options).push(input);
}
