// PURE decoder for a Path of Building 2 export/import code.
//
// Format relied upon (verified by round-trip in pob-decode.test.ts, and by the
// PoB source which base64-encodes a zlib-compressed XML document):
//   url-safe base64  ->  zlib DEFLATE bytes  ->  UTF-8 XML string
// url-safe base64 swaps `+`->`-` and `/`->`_` and usually drops `=` padding.
//
// Dependency-free: base64 via the global `atob` (present in Electron/Chromium
// AND the Node/vitest runtime), inflate via the native `DecompressionStream`
// ("deflate" = zlib-wrapped, matching PoB's output; NOT "deflate-raw"). No DOM
// is touched here, so this module is testable in the node vitest env.

/** Max accepted input length, guarding against a huge pasted string. */
export const MAX_CODE_LENGTH = 200 * 1024; // 200 KB of base64 text
/** Max accepted inflated size, guarding against a decompression bomb. */
export const MAX_DECODED_BYTES = 2 * 1024 * 1024; // 2 MB of XML

/** Thrown for any malformed input; carries the original error as `cause`. */
export class PobDecodeError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = "PobDecodeError";
    if (cause !== undefined) this.cause = cause;
  }
}

const BASE64_CHARS = /^[A-Za-z0-9+/]*={0,2}$/;

/** url-safe base64 (or standard) -> bytes. Throws `PobDecodeError` on garbage. */
export function base64UrlToBytes(input: string): Uint8Array {
  // Normalise url-safe alphabet and strip any whitespace/newlines.
  let b64 = input.replace(/-/g, "+").replace(/_/g, "/").replace(/\s+/g, "");
  // Re-pad to a multiple of 4.
  const remainder = b64.length % 4;
  if (remainder === 1) {
    throw new PobDecodeError("invalid base64 length");
  }
  if (remainder !== 0) {
    b64 = b64 + "=".repeat(4 - remainder);
  }
  if (!BASE64_CHARS.test(b64)) {
    throw new PobDecodeError("input is not valid base64");
  }
  let binary: string;
  try {
    binary = atob(b64);
  } catch (err) {
    throw new PobDecodeError("input is not valid base64", err);
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Inflate zlib DEFLATE bytes to a UTF-8 string, capped by MAX_DECODED_BYTES. */
async function inflateToString(bytes: Uint8Array): Promise<string> {
  const ds = new DecompressionStream("deflate");
  const writer = ds.writable.getWriter();
  // Do not await the write/close: on bad data the rejection would be unhandled.
  // The real decode error surfaces at `reader.read()` below instead.
  writer.write(bytes).catch(() => {});
  writer.close().catch(() => {});

  const reader = ds.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > MAX_DECODED_BYTES) {
        throw new PobDecodeError("decompressed data exceeds size cap");
      }
      chunks.push(value);
    }
  } catch (err) {
    if (err instanceof PobDecodeError) throw err;
    throw new PobDecodeError("failed to inflate PoB code", err);
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(out);
}

/**
 * Decode a PoB export code to its XML string. Throws {@link PobDecodeError} for
 * an empty, over-long, non-base64, or non-deflate input. No schema assumptions
 * are made here; parsing the XML is {@link import("./pob-model")}'s job.
 */
export async function decodePobCode(code: string): Promise<string> {
  if (typeof code !== "string") {
    throw new PobDecodeError("code must be a string");
  }
  const trimmed = code.trim();
  if (!trimmed) {
    throw new PobDecodeError("code is empty");
  }
  if (trimmed.length > MAX_CODE_LENGTH) {
    throw new PobDecodeError("code exceeds length cap");
  }
  const bytes = base64UrlToBytes(trimmed);
  if (bytes.length === 0) {
    throw new PobDecodeError("code decoded to zero bytes");
  }
  return await inflateToString(bytes);
}
