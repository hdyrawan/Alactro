import fs from "fs/promises";
import path from "path";

/**
 * Resolve a URL-supplied sub-path against a base directory, refusing anything
 * that escapes it (path traversal). Returns the absolute path, or null if the
 * request is unsafe or would point outside `base`.
 */
export function resolveWithin(base: string, requested: string): string | null {
  let rel = requested.split("?")[0].split("#")[0];
  try {
    rel = decodeURIComponent(rel);
  } catch {
    return null;
  }
  if (rel.includes("\0")) return null;
  // Normalise as a rooted POSIX path so any `..` is collapsed and cannot climb
  // above the root, then join onto base. Backslashes are treated as separators
  // so Windows-style `..\` is handled too.
  const normalised = path.posix.normalize("/" + rel.replace(/\\/g, "/"));
  const full = path.resolve(base, "." + normalised);
  const root = path.resolve(base);
  if (full !== root && !full.startsWith(root + path.sep)) return null;
  return full;
}

export async function guessFileLocation(
  entries: Iterable<string>,
): Promise<string | null | undefined> {
  let found: string | null | undefined;
  for (const path of entries) {
    try {
      await fs.access(path, fs.constants.R_OK);
      if (found != null) {
        // don't allow multiple matches (i.e. standalone + Steam)
        return null;
      } else {
        found = path;
      }
    } catch {}
  }
  return found;
}
