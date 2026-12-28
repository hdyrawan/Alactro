import path from "path";
import crypto from "crypto";
import fs from "fs";
import { app } from "electron";
import type { Server } from "http";
import { resolveWithin } from "./utils";
import { isAllowedClient } from "../net-guard";

const CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
};

export function addFileUploadRoutes(server: Server) {
  const uploadsPath = path.join(app.getPath("userData"), "alactro-data", "files");

  server.addListener("request", (req, res) => {
    if (req.method !== "GET" || !req.url?.startsWith("/uploads/")) return;

    // Same loopback trust boundary: our own page loads images with no Origin
    // (allowed from loopback), but a foreign page's cross-origin fetch carries
    // its Origin and is refused, so uploads can't be probed from the browser.
    if (!isAllowedClient(req.headers.origin, req.socket.remoteAddress)) {
      res.statusCode = 403;
      return res.end();
    }

    const absPath = resolveWithin(uploadsPath, req.url.slice("/uploads/".length));
    if (!absPath) {
      res.statusCode = 403;
      return res.end();
    }
    // Serve with an explicit, non-executable content-type and forbid MIME
    // sniffing, so a stored .html/.svg can never run script on the app origin.
    const ext = path.extname(absPath).toLowerCase();
    res.setHeader("content-type", CONTENT_TYPES[ext] ?? "application/octet-stream");
    res.setHeader("x-content-type-options", "nosniff");
    const stream = fs.createReadStream(absPath);
    stream.on("error", () => {
      if (!res.headersSent) res.statusCode = 404;
      res.end();
    });
    stream.pipe(res);
  });

  server.addListener("request", (req, res) => {
    if (req.method !== "POST" || !req.url?.startsWith("/uploads/")) return;

    // Only our own loopback page may write uploads.
    if (!isAllowedClient(req.headers.origin, req.socket.remoteAddress)) {
      res.statusCode = 403;
      return res.end();
    }

    const MAX_UPLOAD_BYTES = 16_000_000;
    let contents = Buffer.alloc(0);
    let aborted = false;
    req.on("data", (chunk: Buffer) => {
      if (aborted) return;
      // Reject before appending, so the buffer can never exceed the cap by a
      // whole chunk (prevents an unbounded disk-fill write).
      if (contents.length + chunk.length > MAX_UPLOAD_BYTES) {
        aborted = true;
        res.statusCode = 413;
        res.end();
        return req.destroy();
      }
      contents = Buffer.concat([contents, chunk]);
    });
    req.once("end", () => {
      if (aborted) return;
      const hash = crypto.createHash("md5").update(contents).digest("hex");
      // Derive the name from the content hash plus a sanitised extension, so the
      // request URL can never influence the write path.
      const ext = path.extname(req.url!).replace(/[^.0-9a-z]/gi, "");
      const filename = `${hash}${ext}`;

      fs.mkdirSync(uploadsPath, { recursive: true });
      fs.writeFileSync(path.join(uploadsPath, filename), contents);

      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ name: filename }));
    });
  });
}
