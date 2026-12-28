// Pure, reactive store of the player's per-area notes. No I/O here: persistence
// lives in persist.ts so this module stays testable. Keys are normalised area
// ids; a blank note deletes the entry. The store is capped so a long play
// session that visits thousands of areas cannot grow memory without bound.

import { ref, type Ref } from "vue";
import { normalizeArea } from "./map-parse";
import type { MapNote } from "./types";

/** Hard cap on stored notes; the oldest-edited entries are evicted past it. */
const MAX_NOTES = 1000;

export interface MapNotesStore {
  /** Reactive list of all saved notes. */
  list: Ref<MapNote[]>;
  /** The note for an area id, if any (case-insensitive). */
  get(area: string): MapNote | undefined;
  /** Create or replace the note for an area; a blank note removes it. */
  set(area: string, label: string, note: string, now?: number): void;
  /** Remove the note for an area id, if present. */
  remove(area: string): void;
}

function sanitize(input: MapNote[]): MapNote[] {
  const seen = new Map<string, MapNote>();
  for (const n of Array.isArray(input) ? input : []) {
    if (!n || typeof n.area !== "string" || typeof n.note !== "string") continue;
    const area = normalizeArea(n.area);
    const note = n.note.trim();
    if (!area || !note) continue;
    seen.set(area, {
      area,
      label: typeof n.label === "string" && n.label.trim() ? n.label.trim() : area,
      note,
      updatedAt: typeof n.updatedAt === "number" && Number.isFinite(n.updatedAt)
        ? n.updatedAt
        : 0,
    });
  }
  return [...seen.values()];
}

export function createMapNotesStore(initial: MapNote[] = []): MapNotesStore {
  const list = ref<MapNote[]>(sanitize(initial));

  function indexOf(area: string): number {
    const key = normalizeArea(area);
    return list.value.findIndex((n) => n.area === key);
  }

  function evictOldest(): void {
    while (list.value.length > MAX_NOTES) {
      let oldest = 0;
      for (let i = 1; i < list.value.length; i++) {
        if (list.value[i].updatedAt < list.value[oldest].updatedAt) oldest = i;
      }
      list.value.splice(oldest, 1);
    }
  }

  return {
    list,
    get(area) {
      const i = indexOf(area);
      return i >= 0 ? list.value[i] : undefined;
    },
    set(area, label, note, now = Date.now()) {
      const key = normalizeArea(area);
      if (!key) return;
      const trimmed = note.trim();
      const i = indexOf(key);
      if (!trimmed) {
        if (i >= 0) list.value.splice(i, 1);
        return;
      }
      const entry: MapNote = {
        area: key,
        label: (label || area).trim() || key,
        note: trimmed,
        updatedAt: now,
      };
      if (i >= 0) list.value.splice(i, 1, entry);
      else {
        list.value.push(entry);
        evictOldest();
      }
    },
    remove(area) {
      const i = indexOf(area);
      if (i >= 0) list.value.splice(i, 1);
    },
  };
}
