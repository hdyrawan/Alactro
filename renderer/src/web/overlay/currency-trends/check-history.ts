// Currency-trends: local "recent checks" history (pure store).
//
// A small, capped, newest-first list of the user's own completed price checks
// (item name + value + time). No Vue reactivity concerns leak in beyond a
// shallowRef holder, no I/O: persistence is layered on top in useCheckHistory.ts
// exactly as saved-searches does (store.ts pure, persist.ts wires localStorage).
// The widget only reads this list; recording is driven by the caller.

import { shallowRef, type ShallowRef } from "vue";
import type { PriceCheckRecord } from "./types";

export type PriceCheckInput = Omit<PriceCheckRecord, "id" | "checkedAt"> &
  Partial<Pick<PriceCheckRecord, "id" | "checkedAt">>;

export interface CheckHistoryStore {
  list: ShallowRef<readonly PriceCheckRecord[]>;
  /** Record a completed check; returns the stored record (newest first). */
  record(entry: PriceCheckInput): PriceCheckRecord;
  remove(id: string): void;
  clear(): void;
  toJSON(): PriceCheckRecord[];
  load(entries: PriceCheckRecord[]): void;
}

export const DEFAULT_MAX_ENTRIES = 50;

function generateId(): string {
  const cryptoObj =
    typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return cryptoObj.randomUUID();
  }
  return `ch_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

function sameCheck(a: PriceCheckRecord, b: PriceCheckInput): boolean {
  return a.name === b.name && a.value === b.value && a.currency === b.currency;
}

export function createCheckHistoryStore(options?: {
  maxEntries?: number;
  initial?: PriceCheckRecord[];
}): CheckHistoryStore {
  const maxEntries = Math.max(1, options?.maxEntries ?? DEFAULT_MAX_ENTRIES);
  const list = shallowRef<readonly PriceCheckRecord[]>([]);

  function setList(next: PriceCheckRecord[]): void {
    list.value = Object.freeze(next.slice(0, maxEntries));
  }

  function hasId(id: string): boolean {
    return list.value.some((entry) => entry.id === id);
  }

  function record(entry: PriceCheckInput): PriceCheckRecord {
    const name = entry.name?.trim();
    if (!name) {
      throw new Error("PriceCheckRecord name must not be empty");
    }
    if (typeof entry.value !== "number" || !Number.isFinite(entry.value)) {
      throw new Error("PriceCheckRecord value must be a finite number");
    }

    let id = entry.id;
    if (id === undefined) {
      do {
        id = generateId();
      } while (hasId(id));
    }

    const created: PriceCheckRecord = {
      id,
      name,
      value: entry.value,
      currency: entry.currency,
      checkedAt: entry.checkedAt ?? Date.now(),
    };

    // Collapse an immediately-repeated identical check into a fresh timestamp
    // instead of stacking duplicates (price-checking the same item twice).
    const head = list.value[0];
    if (head && sameCheck(head, created)) {
      setList([created, ...list.value.slice(1)]);
    } else {
      setList([created, ...list.value]);
    }
    return created;
  }

  function remove(id: string): void {
    setList(list.value.filter((entry) => entry.id !== id));
  }

  function clear(): void {
    setList([]);
  }

  function toJSON(): PriceCheckRecord[] {
    return list.value.map((entry) => ({ ...entry }));
  }

  function load(entries: PriceCheckRecord[]): void {
    const seen = new Set<string>();
    const next: PriceCheckRecord[] = [];
    for (const entry of entries) {
      if (
        !entry ||
        typeof entry.id !== "string" ||
        typeof entry.name !== "string" ||
        typeof entry.value !== "number" ||
        !Number.isFinite(entry.value) ||
        seen.has(entry.id)
      ) {
        continue;
      }
      seen.add(entry.id);
      next.push({ ...entry });
    }
    setList(next);
  }

  if (options?.initial) {
    load(options.initial);
  }

  return { list, record, remove, clear, toJSON, load };
}
