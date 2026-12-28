import { describe, it, expect } from "vitest";
import { createWhisperLog } from "./store";
import type { TradeWhisper } from "@ipc/types";

function whisper(overrides: Partial<TradeWhisper> = {}): TradeWhisper {
  return {
    direction: "incoming",
    ts: 1000,
    player: "Buyer",
    item: "Headhunter",
    price: { amount: 3, currency: "divine" },
    raw: "@From Buyer: Hi, I'd like to buy your Headhunter",
    ...overrides,
  };
}

describe("createWhisperLog", () => {
  it("records an incoming whisper, newest first", () => {
    const log = createWhisperLog();
    log.add(whisper({ player: "Alice" }), 10);
    log.add(whisper({ player: "Bob" }), 20);
    expect(log.entries.value).toHaveLength(2);
    expect(log.entries.value[0].whisper.player).toBe("Bob");
    expect(log.entries.value[0].receivedAt).toBe(20);
    expect(log.entries.value[1].whisper.player).toBe("Alice");
  });

  it("ignores outgoing whispers", () => {
    const log = createWhisperLog();
    log.add(whisper({ direction: "outgoing" }));
    expect(log.entries.value).toHaveLength(0);
  });

  it("ignores malformed or missing whisper objects", () => {
    const log = createWhisperLog();
    log.add(undefined as unknown as TradeWhisper);
    log.add(null as unknown as TradeWhisper);
    log.add({ direction: "incoming" } as unknown as TradeWhisper); // no player
    log.add({ player: "x" } as unknown as TradeWhisper); // no direction
    log.add(whisper({ player: 42 as unknown as string })); // player not a string
    expect(log.entries.value).toHaveLength(0);
  });

  it("caps the log, dropping the oldest entry past the limit", () => {
    const log = createWhisperLog(3);
    for (let i = 0; i < 4; i++) {
      log.add(whisper({ player: `p${i}` }), i);
    }
    expect(log.entries.value).toHaveLength(3);
    // Newest is at the front, the first-added (p0) was evicted.
    expect(log.entries.value[0].whisper.player).toBe("p3");
    expect(log.entries.value.map((e) => e.whisper.player)).not.toContain("p0");
  });

  it("clear empties the log", () => {
    const log = createWhisperLog();
    log.add(whisper());
    log.add(whisper());
    expect(log.entries.value).toHaveLength(2);
    log.clear();
    expect(log.entries.value).toHaveLength(0);
  });
});
