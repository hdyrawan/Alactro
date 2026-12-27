import { promises as fsp, watchFile, unwatchFile, type Stats } from "fs";
import type { FileHandle } from "fs/promises";
import type { TradeWhisper } from "../../ipc/types";

// Matches a PoE2 Client.txt chat line and isolates the trailing chat message,
// e.g. `2026/12/27 10:00:00 123 abc [INFO Client 123] @From Buyer: Hi, ...`.
// Group order: year, month, day, hour, minute, second, message.
const LINE_RE =
  /^(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2}):(\d{2})\b.*?\] (@(?:From|To) .+)$/;

// Splits a whisper message into direction marker, player and body.
// Tolerates an optional guild tag, e.g. `@From <GUILD> Buyer: ...`.
const MSG_RE = /^@(From|To) (?:<[^>]+> )?(.+?): (.+)$/;

// Standard English PoE2 trade-whisper body:
// `Hi, I would like to buy your <item> listed for <amount> <currency> in
//  <league> (stash tab "<tab>"; position: left <l>, top <t>)`
// Price and stash segments are optional; league is required.
const BODY_RE =
  /^Hi, I (?:would like|'d like) to buy your (.+?)(?: listed for ([\d.,]+) (\S+))? in (.+?)(?: \(stash tab "([^"]+)"; position: left (\d+), top (\d+)\))?\.?$/;

/**
 * Parse a single Client.txt line into a {@link TradeWhisper}.
 *
 * Returns `null` for anything that is not a standard English trade whisper
 * (system lines, plain chat, non-buy whispers). Purely a string transform:
 * it never touches the filesystem, game memory or input.
 */
export function parseTradeWhisper(line: string): TradeWhisper | null {
  const lineMatch = LINE_RE.exec(line);
  if (!lineMatch) return null;

  const [, y, mo, d, h, mi, s, message] = lineMatch;

  const msgMatch = MSG_RE.exec(message);
  if (!msgMatch) return null;
  const [, fromTo, player, body] = msgMatch;

  const bodyMatch = BODY_RE.exec(body);
  if (!bodyMatch) return null;
  const [, item, amount, currency, league, tab, left, top] = bodyMatch;

  const ts = new Date(
    Number(y),
    Number(mo) - 1,
    Number(d),
    Number(h),
    Number(mi),
    Number(s),
  ).getTime();

  const whisper: TradeWhisper = {
    direction: fromTo === "From" ? "incoming" : "outgoing",
    ts,
    player: player.trim(),
    item: item.trim(),
    raw: message,
  };

  if (amount !== undefined && currency !== undefined) {
    whisper.price = {
      amount: Number.parseFloat(amount.replace(/,/g, "")),
      currency,
    };
  }

  if (league !== undefined) {
    const trimmedLeague = league.trim();
    if (trimmedLeague.length) whisper.league = trimmedLeague;
  }

  if (tab !== undefined && left !== undefined && top !== undefined) {
    whisper.stash = {
      tab,
      left: Number.parseInt(left, 10),
      top: Number.parseInt(top, 10),
    };
  }

  return whisper;
}

interface TailerState {
  path: string;
  file: FileHandle;
  offset: number;
  reading: boolean;
  carry: string;
  readBuff: Buffer;
}

/**
 * READ-ONLY tail of a PoE2 Client.txt file.
 *
 * Opens the log with `fs.open(path, "r")`, watches it with `fs.watchFile`, and
 * reads newly appended bytes from a running offset. Each complete line is run
 * through {@link parseTradeWhisper}; matches are delivered to `onWhisper`
 * callbacks. On truncation / game restart (current size < last offset) the
 * offset resets to 0 and the file is re-read from the start.
 *
 * It never writes to the file, never automates input and performs no network
 * I/O.
 */
export class ClientLogTailer {
  private state: TailerState | null = null;
  private readonly callbacks = new Set<(w: TradeWhisper) => void>();
  private readonly interval: number;

  constructor(options: { interval?: number } = {}) {
    this.interval = options.interval ?? 450;
  }

  /** Subscribe to parsed trade whispers. Returns an unsubscribe function. */
  onWhisper(cb: (w: TradeWhisper) => void): () => void {
    this.callbacks.add(cb);
    return () => {
      this.callbacks.delete(cb);
    };
  }

  /** Begin tailing `filePath` read-only from its current end. */
  async start(filePath: string): Promise<void> {
    await this.stop();

    const file = await fsp.open(filePath, "r");
    const stats = await file.stat();
    this.state = {
      path: filePath,
      file,
      offset: stats.size,
      reading: false,
      carry: "",
      readBuff: Buffer.allocUnsafe(64 * 1024),
    };

    watchFile(filePath, { interval: this.interval }, this.handleFileChange);
  }

  /** Stop tailing and release the file handle. Safe to call repeatedly. */
  async stop(): Promise<void> {
    if (!this.state) return;
    const { path, file } = this.state;
    this.state = null;
    unwatchFile(path, this.handleFileChange);
    await file.close();
  }

  private handleFileChange = (_curr: Stats, _prev: Stats): void => {
    if (!this.state || this.state.reading) return;
    void this.readToEOF();
  };

  private async readToEOF(): Promise<void> {
    if (!this.state) return;
    this.state.reading = true;
    try {
      // Detect truncation / rewrite (game restart): re-read from the start.
      const stats = await this.state.file.stat();
      if (stats.size < this.state.offset) {
        this.state.offset = 0;
        this.state.carry = "";
      }

      for (;;) {
        if (!this.state) return;
        const { file, readBuff, offset } = this.state;
        const { bytesRead } = await file.read(
          readBuff,
          0,
          readBuff.length,
          offset,
        );
        if (!bytesRead) break;
        this.state.offset += bytesRead;

        const chunk = this.state.carry + readBuff.toString("utf8", 0, bytesRead);
        const parts = chunk.split("\n");
        // The final element may be an incomplete line; hold it until more bytes.
        this.state.carry = parts.pop() ?? "";

        for (const part of parts) {
          const line = part.replace(/\r$/, "");
          if (!line.length) continue;
          const whisper = parseTradeWhisper(line);
          if (whisper) this.emit(whisper);
        }
      }
    } finally {
      if (this.state) this.state.reading = false;
    }
  }

  private emit(whisper: TradeWhisper): void {
    for (const cb of this.callbacks) {
      try {
        cb(whisper);
      } catch {
        // A faulty subscriber must not break the tailer or other subscribers.
      }
    }
  }
}
