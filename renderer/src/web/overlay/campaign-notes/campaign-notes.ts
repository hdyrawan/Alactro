// Pure campaign-notes logic. No I/O, no game memory, no input automation: it only
// transforms log-line strings the app already tails into the current zone/level
// and selects the matching note + gem reminders.
//
// The log-line shapes mirror the existing client-log / death-recap parsers: the
// locale-independent `Generating level N area "ID" with seed S` zone line and the
// localised `... is now level N` level-up broadcast.

import { CAMPAIGN_NOTES } from "./campaign-data";
import type {
  CampaignNote,
  CampaignParseOptions,
  CampaignSelection,
  CampaignState,
  CampaignTracker,
  GemReminder,
} from "./types";

// Whole Client.txt line: timestamp + millis + source tag + "[LVL Client id]" +
// message body. Mirrors LogRegex in client-log.ts / death-parse.ts.
const LINE_RE =
  /^(?<datetime>\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}) \d+ [a-f0-9]+ \[\S+ \S+ \S+\] (?<text>.*)$/;

// Area-generation line. English in every client locale, so one pattern covers
// all languages. The captured id matches the app's `zoneName`.
const ZONE_RE =
  /^Generating level (?<areaLevel>\d+) area "(?<area>[^"]*)" with seed \d+$/;

// English PoE2 level-up broadcast, matching CLIENT_STRINGS.LOG_LEVEL_UP (en).
// Callers can override via CampaignParseOptions.levelUpRe for other locales.
const DEFAULT_LEVEL_UP_RE =
  /^(?<char_name>.*) \((?<char_class>.*)\) is now level (?<level>\d+)$/;

/** Broadcast/local messages are prefixed with "`: `"; return the remainder. */
function broadcastBody(text: string): string | null {
  if (text[0] !== ":") return null;
  return text.slice(1).trim();
}

/** Lower-case + trim an area id so it matches the dataset keys. */
export function normalizeArea(area: string): string {
  return area.trim().toLowerCase();
}

/** Clamp an arbitrary level input to a sane positive integer (defaults to 1). */
function safeLevel(level: number): number {
  if (!Number.isFinite(level) || level < 1) return 1;
  return Math.floor(level);
}

/** Find the dataset note for an area id, case-insensitively. */
export function findNote(
  area: string,
  notes: readonly CampaignNote[] = CAMPAIGN_NOTES,
): CampaignNote | undefined {
  const key = normalizeArea(area);
  return notes.find((n) => n.area === key);
}

/**
 * Build a synthetic note for an area that is not in the dataset. The act is
 * inferred from the id prefix (`g2_...`, optionally a `c_`/`cruel_` Cruel
 * prefix), and towns are detected by the `_town`/`hideout` suffix, so an unknown
 * zone still gets useful act-level guidance instead of nothing.
 */
export function fallbackNoteFor(area: string | undefined): CampaignNote {
  const key = area ? normalizeArea(area) : "";
  const cruel = /^(c|cruel)[_-]/.test(key);
  const actMatch = /(?:^|[_-])g(?<act>\d+)[_-]/.exec(key);
  const act = actMatch?.groups ? Number.parseInt(actMatch.groups.act, 10) : 0;
  const isTown = key.includes("town") || key.includes("hideout");

  const where = act > 0 ? `Act ${act}${cruel ? " (Cruel)" : ""}` : "the campaign";
  const zone = isTown
    ? `${act > 0 ? `Act ${act} ` : ""}town`
    : key
      ? `Unknown area (${key})`
      : "Unknown area";

  const note = isTown
    ? `Town stop in ${where}: refresh gear, cut gems to your level and cap resistances before heading out.`
    : `No note for this zone yet. Clear toward the next waypoint in ${where}; keep your skill links full and gear/resistances updated.`;

  return { area: key, act, zone, note };
}

/**
 * Select the note + gem reminders for the current area and character level.
 *
 * - Unknown area -> a {@link fallbackNoteFor} synthetic note with `known=false`.
 * - `unlockedGems` are reminders whose level is <= the current level.
 * - `nextGem` is the lowest-level reminder still ahead of the player, if any.
 *
 * Pure and deterministic: no mutation of the inputs.
 */
export function selectCampaignNote(
  area: string | undefined,
  level: number,
  notes: readonly CampaignNote[] = CAMPAIGN_NOTES,
): CampaignSelection {
  const lvl = safeLevel(level);
  const found = area ? findNote(area, notes) : undefined;
  const note = found ?? fallbackNoteFor(area);

  const gems: GemReminder[] = [...(note.gems ?? [])].sort(
    (a, b) => a.level - b.level,
  );
  const unlockedGems = gems.filter((g) => g.level <= lvl);
  const nextGem = gems.find((g) => g.level > lvl);

  const selection: CampaignSelection = {
    note,
    known: found !== undefined,
    unlockedGems,
    level: lvl,
  };
  if (nextGem) selection.nextGem = nextGem;
  return selection;
}

/**
 * True when `next` represents real forward progress over `prev`: a different
 * zone, or a newly-unlocked gem reminder (more unlocked, or a changed newest
 * reminder). Pure comparison helper for callers that react to advancement.
 */
export function hasAdvanced(
  prev: CampaignSelection | undefined,
  next: CampaignSelection,
): boolean {
  if (!prev) return true;
  if (prev.note.area !== next.note.area) return true;
  if (next.unlockedGems.length !== prev.unlockedGems.length) return true;
  const prevTop = prev.unlockedGems.at(-1)?.gem;
  const nextTop = next.unlockedGems.at(-1)?.gem;
  return prevTop !== nextTop;
}

function toLines(input: string | string[]): string[] {
  const arr = Array.isArray(input) ? input : input.split("\n");
  return arr.map((l) => l.trim()).filter((l) => l.length > 0);
}

interface TrackerState {
  area?: string;
  areaLevel?: number;
  level: number;
}

function applyLine(
  state: TrackerState,
  line: string,
  levelUpRe: RegExp,
): void {
  const lineMatch = LINE_RE.exec(line);
  if (!lineMatch?.groups) return;
  const text = lineMatch.groups.text;

  const zone = ZONE_RE.exec(text);
  if (zone?.groups) {
    state.area = normalizeArea(zone.groups.area);
    state.areaLevel = Number.parseInt(zone.groups.areaLevel, 10);
    return;
  }

  const body = broadcastBody(text);
  if (body === null) return;
  const lvl = levelUpRe.exec(body);
  if (lvl?.groups?.level) {
    const parsed = Number.parseInt(lvl.groups.level, 10);
    if (Number.isFinite(parsed)) state.level = parsed;
  }
}

function snapshot(
  state: TrackerState,
  notes: readonly CampaignNote[],
): CampaignState {
  const selection = selectCampaignNote(state.area, state.level, notes);
  const out: CampaignState = { level: state.level, selection };
  if (state.area !== undefined) out.area = state.area;
  if (state.areaLevel !== undefined) out.areaLevel = state.areaLevel;
  return out;
}

/**
 * A stateful streaming tracker. Keeps the current area and character level across
 * `push` calls (so a level-up in one log batch and a zone change in another are
 * both reflected) and derives the current note selection on demand.
 */
export function createCampaignTracker(
  options: CampaignParseOptions = {},
  notes: readonly CampaignNote[] = CAMPAIGN_NOTES,
): CampaignTracker {
  const levelUpRe = options.levelUpRe ?? DEFAULT_LEVEL_UP_RE;
  let state: TrackerState = { level: 1 };

  return {
    push(input) {
      for (const line of toLines(input)) {
        applyLine(state, line, levelUpRe);
      }
      return snapshot(state, notes);
    },
    current() {
      return snapshot(state, notes);
    },
    reset() {
      state = { level: 1 };
    },
  };
}
