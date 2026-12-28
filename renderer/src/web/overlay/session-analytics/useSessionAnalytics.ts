import {
  computed,
  getCurrentInstance,
  onBeforeUnmount,
  readonly,
  ref,
} from "vue";
import { Host } from "@/web/background/IPC";
import { computeSession } from "./session";
import type { SessionOptions, SessionStats, ZoneEnterEvent } from "./types";

// Whole Client.txt line: timestamp + millis + source tag + "[LVL Client id]" +
// message body. Mirrors the LogRegex in client-log.ts / death-parse so we read
// the same stream shape the rest of the app does.
const LINE_RE =
  /^(?<datetime>\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}) \d+ [a-f0-9]+ \[\S+ \S+ \S+\] (?<text>.*)$/;

// Area generation line. This text is English in every locale's client strings,
// so one pattern covers all languages (same line death-recap consumes).
const ZONE_RE =
  /^Generating level (?<areaLevel>\d+) area "(?<area>[^"]*)" with seed \d+$/;

/** Parse the "YYYY/MM/DD HH:MM:SS" prefix into epoch ms (local time). */
function parseTimestamp(datetime: string): number {
  const m = /^(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(datetime);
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

/**
 * Recover a {@link ZoneEnterEvent} from a single raw Client.txt line, or `null`
 * for any line that is not a zone-generation line.
 */
export function parseZoneEnter(line: string): ZoneEnterEvent | null {
  const lineMatch = LINE_RE.exec(line.trim());
  if (!lineMatch?.groups) return null;
  const zone = ZONE_RE.exec(lineMatch.groups.text);
  if (!zone?.groups) return null;
  const at = parseTimestamp(lineMatch.groups.datetime);
  if (Number.isNaN(at)) return null;
  return {
    areaId: zone.groups.area,
    areaLevel: Number.parseInt(zone.groups.areaLevel, 10),
    at,
  };
}

export interface UseSessionAnalyticsOptions extends SessionOptions {
  /** How often (ms) to refresh "now" so current-map elapsed ticks. 0 disables
   *  the ticker (useful in tests). Defaults to 1000. */
  tickMs?: number;
}

/**
 * Observe the current play session by parsing the raw Client.txt line stream
 * the host already broadcasts for tailing features (the same
 * `MAIN->CLIENT::game-log` batches that feed the XP tracker / death recap). Zone
 * events are accumulated and fed into the pure {@link computeSession} core.
 *
 * Read-only: it only observes lines the host already emits (gated by the user's
 * `readClientLog` opt-in) and never sends input to the game. It stays inert if
 * the `game-log` event is not wired up, so it is safe to mount early.
 */
// Hard cap on retained zone events so a very long session cannot grow memory
// without bound or make the per-tick re-sort expensive. 2000 zone changes is far
// beyond any real session; past that, the oldest events are dropped.
const MAX_EVENTS = 2000;

export function useSessionAnalytics(options: UseSessionAnalyticsOptions = {}) {
  const events = ref<ZoneEnterEvent[]>([]);
  const now = ref<number>(Date.now());

  function ingest(lines: string[]): void {
    if (!Array.isArray(lines)) return;
    for (const line of lines) {
      const ev = parseZoneEnter(line);
      if (ev) events.value.push(ev);
    }
    if (events.value.length > MAX_EVENTS) {
      events.value.splice(0, events.value.length - MAX_EVENTS);
    }
    // Always refresh `now` so the current segment is measured against a fresh
    // clock even when a batch carried no zone lines.
    now.value = Date.now();
  }

  const stats = computed<SessionStats>(() =>
    computeSession(events.value, now.value, options),
  );

  function reset(): void {
    events.value = [];
    now.value = Date.now();
  }

  let controller: AbortController | undefined;
  try {
    controller = Host.onEvent("MAIN->CLIENT::game-log", (payload) => {
      ingest(payload.lines);
    });
  } catch {
    // Event contract not available in this host build; session stays empty.
    controller = undefined;
  }

  const tickMs = Math.max(0, options.tickMs ?? 1000);
  let timer: ReturnType<typeof setInterval> | undefined;
  if (tickMs > 0) {
    timer = setInterval(() => {
      now.value = Date.now();
    }, tickMs);
  }

  function stop(): void {
    controller?.abort();
    if (timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
    }
  }

  if (getCurrentInstance()) {
    onBeforeUnmount(stop);
  }

  return {
    stats,
    events: readonly(events),
    reset,
    stop,
  };
}
