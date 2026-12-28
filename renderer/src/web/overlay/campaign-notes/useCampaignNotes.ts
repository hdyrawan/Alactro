import { getCurrentInstance, onBeforeUnmount, readonly, ref } from "vue";
import { Host } from "@/web/background/IPC";
import { createCampaignTracker, selectCampaignNote } from "./campaign-notes";
import type { CampaignParseOptions, CampaignState } from "./types";

export type UseCampaignNotesOptions = CampaignParseOptions;

/**
 * Follow the player's campaign progress by parsing the raw Client.txt line stream
 * the host already broadcasts for tailing features (the same
 * `MAIN->CLIENT::game-log` batches the overlay feeds to the client-log/XP tracker
 * and the death-recap panel). A stateful {@link createCampaignTracker} keeps the
 * current area id and character level across batches, so the note auto-advances
 * as the player changes zones and levels up.
 *
 * Read-only: it only observes lines the host already emits (gated by the user's
 * `readClientLog` opt-in) and never sends input to the game. It stays inert if
 * the `game-log` event is not wired up, so it is safe to mount early.
 */
export function useCampaignNotes(options: UseCampaignNotesOptions = {}) {
  const tracker = createCampaignTracker(options);
  // Initial state: nothing seen yet -> fallback note at level 1.
  const state = ref<CampaignState>({
    level: 1,
    selection: selectCampaignNote(undefined, 1),
  });

  function ingest(lines: string[]): void {
    if (!Array.isArray(lines)) return;
    state.value = tracker.push(lines);
  }

  let controller: AbortController | undefined;
  try {
    controller = Host.onEvent("MAIN->CLIENT::game-log", (payload) => {
      ingest(payload.lines);
    });
  } catch {
    // Event contract not available in this host build; state stays at default.
    controller = undefined;
  }

  if (getCurrentInstance()) {
    onBeforeUnmount(() => controller?.abort());
  }

  return {
    state: readonly(state),
    stop: () => controller?.abort(),
  };
}
