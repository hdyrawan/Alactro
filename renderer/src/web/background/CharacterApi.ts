// Read-only access to the player's own PoE2 characters via the official
// character-window endpoints. These are the same endpoints the website itself
// uses; the request carries the session cookie already held by the app's
// Electron session (see main/src/proxy.ts, useSessionCookies). We only ever
// read: list the account's characters and fetch one character's items. Nothing
// is written to the game or the account, and one user action is one read.
//
// GGG has no public PoE2 stash API, so this is scoped to character gear and
// inventory. The realm=poe2 parameter on the legacy character-window endpoints
// is undocumented, so every call is capability-probed: if the endpoint does not
// answer with valid data the feature reports itself unavailable rather than
// guessing.

import { Host } from "@/web/background/IPC";
import { poeWebApi } from "@/web/Config";
import type { CharacterItem, CharacterSummary } from "@/web/overlay/net-worth/types";

const REALM = "poe2";

export type ProbeState =
  | "unknown"
  | "available"
  | "unauthenticated"
  | "throttled"
  | "unsupported";

export interface CharactersResponse {
  state: ProbeState;
  characters: CharacterSummary[];
}

function form(fields: Record<string, string>): RequestInit {
  return {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields).toString(),
  };
}

/**
 * List the signed-in account's characters. The response doubles as the
 * capability probe: HTTP 200 with an array means the feature works; 401/403
 * means the user is not signed in to the trade site in-app; anything else
 * means the realm/endpoint is not available.
 */
export async function fetchCharacters(): Promise<CharactersResponse> {
  let res: Response;
  try {
    res = await Host.proxy(
      `${poeWebApi()}/character-window/get-characters`,
      form({ realm: REALM }),
    );
  } catch {
    return { state: "unsupported", characters: [] };
  }

  if (res.status === 401 || res.status === 403) {
    return { state: "unauthenticated", characters: [] };
  }
  if (res.status === 429) {
    return { state: "throttled", characters: [] };
  }
  if (!res.ok) {
    return { state: "unsupported", characters: [] };
  }

  let data: unknown;
  try {
    data = await res.json();
  } catch {
    return { state: "unsupported", characters: [] };
  }
  if (!Array.isArray(data)) {
    return { state: "unsupported", characters: [] };
  }

  const characters = (data as Array<Record<string, unknown>>)
    .filter((c) => typeof c.name === "string")
    .map((c) => ({
      name: c.name as string,
      league: typeof c.league === "string" ? c.league : undefined,
      class: typeof c.class === "string" ? c.class : undefined,
      level: typeof c.level === "number" ? c.level : undefined,
    }));

  return { state: "available", characters };
}

/**
 * Fetch one character's equipped items and inventory. Returns the raw item
 * array in the official JSON shape for the pure valuation core to price.
 */
export async function fetchCharacterItems(
  character: string,
): Promise<CharacterItem[]> {
  const res = await Host.proxy(
    `${poeWebApi()}/character-window/get-items`,
    form({ realm: REALM, character }),
  );
  if (!res.ok) {
    throw new Error(`character items request failed (${res.status})`);
  }
  const data = (await res.json()) as { items?: unknown };
  if (!data || !Array.isArray(data.items)) return [];
  return data.items as CharacterItem[];
}
