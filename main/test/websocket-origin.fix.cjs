/*
 * Regression demo for the /events WebSocket Origin guard added in server.ts.
 * `main` has no automated test runner, so this is a standalone script:
 *
 *     cd main && npm ci && node test/websocket-origin.fix.cjs
 *
 * `isLoopbackOrigin` below is a verbatim mirror of the function in
 * src/server.ts — keep them in sync. The upgrade handler reproduces the patched
 * logic using the same `ws` library the app ships.
 *
 * Expected: loopback origins and no-origin ACCEPTED; any remote origin REJECTED.
 */
const http = require("http");
const { WebSocketServer, WebSocket } = require("ws");

// --- verbatim mirror of src/server.ts:isLoopbackOrigin -----------------------
function isLoopbackOrigin(origin) {
  if (origin === undefined) return true;
  let hostname;
  try {
    hostname = new URL(origin).hostname;
  } catch {
    return false;
  }
  return (
    hostname === "127.0.0.1" ||
    hostname === "localhost" ||
    hostname === "[::1]" ||
    hostname === "::1"
  );
}
// -----------------------------------------------------------------------------

const server = http.createServer();
const wss = new WebSocketServer({ noServer: true });
wss.on("connection", (ws) => ws.send("ok"));
server.on("upgrade", (req, socket, head) => {
  if (req.url !== "/events") return req.destroy();
  if (!isLoopbackOrigin(req.headers.origin)) return socket.destroy(); // the guard
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
});

server.listen({ port: 0, host: "127.0.0.1" }, async () => {
  const port = server.address().port;
  const url = `ws://127.0.0.1:${port}/events`;
  const attempt = (origin) =>
    new Promise((resolve) => {
      const ws = new WebSocket(url, origin === null ? {} : { headers: { Origin: origin } });
      ws.on("open", () => { ws.close(); resolve("ACCEPTED"); });
      ws.on("error", () => resolve("REJECTED"));
    });

  const cases = [
    ["overlay/browser", `http://127.0.0.1:${port}`, "ACCEPTED"],
    ["localhost page", `http://localhost:${port}`, "ACCEPTED"],
    ["dev server (other port)", "http://localhost:5173", "ACCEPTED"],
    ["native client (no origin)", null, "ACCEPTED"],
    ["malicious website", "https://evil.example", "REJECTED"],
    ["intranet host", "http://192.168.1.5", "REJECTED"],
  ];

  let ok = true;
  for (const [label, origin, want] of cases) {
    const got = await attempt(origin);
    const pass = got === want;
    ok = ok && pass;
    console.log(`${pass ? "PASS" : "FAIL"}  ${label.padEnd(26)} ${String(origin)} -> ${got}`);
  }
  server.close();
  console.log("\n" + (ok ? "ALL PASS — guard blocks cross-origin, keeps legit clients" : "FAILURES"));
  process.exit(ok ? 0 : 1);
});
