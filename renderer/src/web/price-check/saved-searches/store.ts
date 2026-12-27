import { shallowRef, type ShallowRef } from "vue";

export interface SavedSearch {
  id: string;
  name: string;
  createdAt: number;
  league?: string;
  url?: string;
  query?: unknown;
}

export type SavedSearchInput = Omit<SavedSearch, "id" | "createdAt"> &
  Partial<Pick<SavedSearch, "id" | "createdAt">>;

export interface SavedSearchStore {
  list: ShallowRef<readonly SavedSearch[]>;
  add(entry: SavedSearchInput): SavedSearch;
  remove(id: string): void;
  rename(id: string, name: string): void;
  get(id: string): SavedSearch | undefined;
  clear(): void;
  toJSON(): SavedSearch[];
  load(entries: SavedSearch[]): void;
}

function generateId(): string {
  const cryptoObj =
    typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return cryptoObj.randomUUID();
  }
  return `ss_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

export function createSavedSearchStore(
  initial?: SavedSearch[],
): SavedSearchStore {
  const list = shallowRef<readonly SavedSearch[]>([]);

  function setList(next: SavedSearch[]): void {
    list.value = Object.freeze(next);
  }

  function hasId(id: string): boolean {
    return list.value.some((entry) => entry.id === id);
  }

  function add(entry: SavedSearchInput): SavedSearch {
    const name = entry.name?.trim();
    if (!name) {
      throw new Error("SavedSearch name must not be empty");
    }

    let id = entry.id;
    if (id === undefined) {
      do {
        id = generateId();
      } while (hasId(id));
    } else if (hasId(id)) {
      throw new Error(`SavedSearch with id "${id}" already exists`);
    }

    const created: SavedSearch = {
      id,
      name,
      createdAt: entry.createdAt ?? Date.now(),
    };
    if (entry.league !== undefined) created.league = entry.league;
    if (entry.url !== undefined) created.url = entry.url;
    if (entry.query !== undefined) created.query = entry.query;

    setList([created, ...list.value]);
    return created;
  }

  function remove(id: string): void {
    setList(list.value.filter((entry) => entry.id !== id));
  }

  function rename(id: string, name: string): void {
    const trimmed = name?.trim();
    if (!trimmed) {
      throw new Error("SavedSearch name must not be empty");
    }
    setList(
      list.value.map((entry) =>
        entry.id === id ? { ...entry, name: trimmed } : entry,
      ),
    );
  }

  function get(id: string): SavedSearch | undefined {
    return list.value.find((entry) => entry.id === id);
  }

  function clear(): void {
    setList([]);
  }

  function toJSON(): SavedSearch[] {
    return list.value.map((entry) => ({ ...entry }));
  }

  function load(entries: SavedSearch[]): void {
    const seen = new Set<string>();
    const next: SavedSearch[] = [];
    for (const entry of entries) {
      if (!entry || typeof entry.id !== "string" || seen.has(entry.id)) {
        continue;
      }
      seen.add(entry.id);
      next.push({ ...entry });
    }
    setList(next);
  }

  if (initial) {
    load(initial);
  }

  return { list, add, remove, rename, get, clear, toJSON, load };
}
