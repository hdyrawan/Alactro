import { describe, it, expect } from "vitest";
import {
  base64UrlToBytes,
  decodePobCode,
  MAX_CODE_LENGTH,
  PobDecodeError,
} from "./pob-decode";

/** Compress a string with the native deflate (zlib) and url-safe base64 it. */
async function toPobCode(text: string): Promise<string> {
  const cs = new CompressionStream("deflate");
  const writer = cs.writable.getWriter();
  writer.write(new TextEncoder().encode(text)).catch(() => {});
  writer.close().catch(() => {});
  const reader = cs.readable.getReader();
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  const total = chunks.reduce((a, c) => a + c.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  let binary = "";
  for (const b of out) binary += String.fromCharCode(b);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/** Standard base64 (not url-safe) of raw bytes. */
function bytesToBase64(bytes: number[]): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

describe("decodePobCode", () => {
  it("round-trips a self-compressed XML document", async () => {
    const xml =
      '<?xml version="1.0"?><PathOfBuilding><Build level="90"/>' +
      '<Items><Item id="1">Rarity: RARE\n+85 to maximum Life</Item></Items>' +
      "</PathOfBuilding>";
    const code = await toPobCode(xml);
    await expect(decodePobCode(code)).resolves.toBe(xml);
  });

  it("round-trips unicode content", async () => {
    const text = "life +120 — résumé café 日本語";
    const code = await toPobCode(text);
    await expect(decodePobCode(code)).resolves.toBe(text);
  });

  it("accepts a code that still has base64 padding", async () => {
    const xml = "<PathOfBuilding/>";
    const padded = (await toPobCode(xml)) + "="; // tolerated/stripped
    await expect(decodePobCode(padded)).resolves.toBe(xml);
  });

  it("rejects an empty code", async () => {
    await expect(decodePobCode("   ")).rejects.toBeInstanceOf(PobDecodeError);
  });

  it("rejects a non-string input", async () => {
    // @ts-expect-error exercising the runtime guard
    await expect(decodePobCode(undefined)).rejects.toBeInstanceOf(
      PobDecodeError,
    );
  });

  it("rejects malformed base64", async () => {
    await expect(decodePobCode("!!!!not base64!!!!")).rejects.toBeInstanceOf(
      PobDecodeError,
    );
  });

  it("rejects valid base64 that is not deflate data", async () => {
    const code = bytesToBase64([0, 1, 2, 3, 4, 5]); // invalid zlib header
    await expect(decodePobCode(code)).rejects.toBeInstanceOf(PobDecodeError);
  });

  it("rejects an over-long code before decoding", async () => {
    const huge = "A".repeat(MAX_CODE_LENGTH + 1);
    await expect(decodePobCode(huge)).rejects.toBeInstanceOf(PobDecodeError);
  });
});

describe("base64UrlToBytes", () => {
  it("decodes url-safe and standard alphabets alike", () => {
    const bytes = base64UrlToBytes("-_-_"); // url-safe chars
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(0);
  });

  it("throws on an impossible base64 length", () => {
    expect(() => base64UrlToBytes("abcde")).toThrow(PobDecodeError);
  });

  it("throws on illegal characters", () => {
    expect(() => base64UrlToBytes("ab*(")).toThrow(PobDecodeError);
  });
});
