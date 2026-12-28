import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { promises as fsp } from "fs";
import os from "os";
import path from "path";
import type { TradeWhisper } from "../../ipc/types";
import { ClientLogTailer, parseTradeWhisper } from "./client-log-tailer";

const LOG_PREFIX = "2026/12/27 10:00:00 123 abc [INFO Client 123]";

const INCOMING_MIRROR = `${LOG_PREFIX} @From Buyer: Hi, I would like to buy your Mirror of Kalandra listed for 3 divine in Standard (stash tab "A"; position: left 5, top 8)`;
const OUTGOING_CHAOS = `2026/12/27 10:01:30 456 def [INFO Client 456] @To Seller: Hi, I would like to buy your Chaos Orb listed for 1 exalted in Hardcore`;
const INCOMING_GUILD = `2026/12/27 10:02:00 789 aaa [INFO Client 789] @From <GUILD> RichTrader: Hi, I would like to buy your Divine Orb listed for 150 chaos in Standard (stash tab "Currency"; position: left 11, top 2)`;
const NOISE_ZONE = `2026/12/27 10:03:00 999 bbb [INFO Client 999] : You have entered The Grelwood.`;

async function waitFor(
  predicate: () => boolean,
  { timeout = 4000, step = 25 } = {},
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const started = Date.now();
    const tick = (): void => {
      if (predicate()) {
        resolve();
        return;
      }
      if (Date.now() - started > timeout) {
        reject(new Error("waitFor: condition not met in time"));
        return;
      }
      setTimeout(tick, step);
    };
    tick();
  });
}

describe("parseTradeWhisper", () => {
  it("parses an incoming whisper with price, league and stash", () => {
    const w = parseTradeWhisper(INCOMING_MIRROR);
    expect(w).not.toBeNull();
    expect(w).toMatchObject<Partial<TradeWhisper>>({
      direction: "incoming",
      player: "Buyer",
      item: "Mirror of Kalandra",
      price: { amount: 3, currency: "divine" },
      league: "Standard",
      stash: { tab: "A", left: 5, top: 8 },
    });
    expect(typeof w!.ts).toBe("number");
    expect(w!.raw).toContain("@From Buyer:");
  });

  it("parses an outgoing (@To) whisper without a stash", () => {
    const w = parseTradeWhisper(OUTGOING_CHAOS);
    expect(w).not.toBeNull();
    expect(w!.direction).toBe("outgoing");
    expect(w!.player).toBe("Seller");
    expect(w!.item).toBe("Chaos Orb");
    expect(w!.price).toEqual({ amount: 1, currency: "exalted" });
    expect(w!.league).toBe("Hardcore");
    expect(w!.stash).toBeUndefined();
  });

  it("parses a whisper from a player with a guild tag", () => {
    const w = parseTradeWhisper(INCOMING_GUILD);
    expect(w).not.toBeNull();
    expect(w!.player).toBe("RichTrader");
    expect(w!.item).toBe("Divine Orb");
    expect(w!.price).toEqual({ amount: 150, currency: "chaos" });
    expect(w!.stash).toEqual({ tab: "Currency", left: 11, top: 2 });
  });

  it("returns null for non-whisper noise lines", () => {
    expect(parseTradeWhisper(NOISE_ZONE)).toBeNull();
    expect(parseTradeWhisper("")).toBeNull();
    expect(parseTradeWhisper("not even a log line")).toBeNull();
    // A plain (non-trade) whisper is not a trade whisper.
    expect(
      parseTradeWhisper(`${LOG_PREFIX} @From Friend: thanks for the trade!`),
    ).toBeNull();
  });
});

describe("ClientLogTailer", () => {
  let logPath: string;
  let tailer: ClientLogTailer;
  let received: TradeWhisper[];

  beforeEach(async () => {
    logPath = path.join(
      await fsp.mkdtemp(path.join(os.tmpdir(), "eex2-clientlog-")),
      "Client.txt",
    );
    await fsp.writeFile(logPath, `${LOG_PREFIX} : Connected to game.\n`, "utf8");
    received = [];
    tailer = new ClientLogTailer({ interval: 50 });
    tailer.onWhisper((w) => received.push(w));
    await tailer.start(logPath);
  });

  afterEach(async () => {
    await tailer.stop();
    await fsp.rm(path.dirname(logPath), { recursive: true, force: true });
  });

  it("emits parsed whispers as lines are appended", async () => {
    await fsp.appendFile(
      logPath,
      [INCOMING_MIRROR, NOISE_ZONE, OUTGOING_CHAOS, INCOMING_GUILD].join("\n") +
        "\n",
      "utf8",
    );

    await waitFor(() => received.length >= 3);

    expect(received).toHaveLength(3);
    expect(received.map((w) => w.direction)).toEqual([
      "incoming",
      "outgoing",
      "incoming",
    ]);
    expect(received[0].item).toBe("Mirror of Kalandra");
    expect(received[1].player).toBe("Seller");
    expect(received[2].stash).toEqual({ tab: "Currency", left: 11, top: 2 });
  });

  it("handles partial lines split across appends", async () => {
    const half = INCOMING_MIRROR.slice(0, 40);
    const rest = INCOMING_MIRROR.slice(40) + "\n";
    await fsp.appendFile(logPath, half, "utf8");
    // Give the tailer a chance to read the incomplete fragment.
    await new Promise((resolve) => setTimeout(resolve, 120));
    expect(received).toHaveLength(0);

    await fsp.appendFile(logPath, rest, "utf8");
    await waitFor(() => received.length >= 1);
    expect(received[0].item).toBe("Mirror of Kalandra");
  });

  it("re-reads from the start after truncation / game restart", async () => {
    await fsp.appendFile(logPath, OUTGOING_CHAOS + "\n", "utf8");
    await waitFor(() => received.length >= 1);
    expect(received).toHaveLength(1);

    received.length = 0;
    // Rewrite the file smaller than the previous read offset (restart).
    await fsp.writeFile(logPath, `${LOG_PREFIX} : New session.\n`, "utf8");
    // Let the tailer observe the shrunken file and reset its offset to 0,
    // mimicking a game restart where the log is truncated then regrows.
    await new Promise((resolve) => setTimeout(resolve, 160));
    await fsp.appendFile(logPath, INCOMING_MIRROR + "\n", "utf8");

    await waitFor(() => received.some((w) => w.item === "Mirror of Kalandra"));
    expect(received.some((w) => w.item === "Mirror of Kalandra")).toBe(true);
  });
});
