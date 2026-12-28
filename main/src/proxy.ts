import type { Server } from "http";
import { app, net, session } from "electron";
import type { Logger } from "./RemoteLogger";
import { isAllowedClient } from "./net-guard";

const PROXY_HOSTS = [
  { host: "www.pathofexile.com", official: true },
  { host: "ru.pathofexile.com", official: true },
  { host: "pathofexile.tw", official: true },
  { host: "poe.kakaogames.com", official: true },
  { host: "jp.pathofexile.com", official: true },
  { host: "de.pathofexile.com", official: true },
  { host: "es.pathofexile.com", official: true },
  { host: "br.pathofexile.com", official: true },
  { host: "fr.pathofexile.com", official: true },
  { host: "th.pathofexile.com", official: true },
  { host: "poe.ninja", official: false },
  { host: "www.poeprices.info", official: false },
  // me :)
  { host: "api.exiledexchange2.dev", official: false },
];

// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class HttpProxy {
  constructor(server: Server, logger: Logger) {
    server.addListener("request", (req, res) => {
      if (!req.url?.startsWith("/proxy/")) return;

      // Same trust boundary as the WebSocket: only our own loopback page (or a
      // non-browser loopback client) may use the proxy, so a website that found
      // the port cannot ride the user's session cookies as a confused deputy.
      if (!isAllowedClient(req.headers.origin, req.socket.remoteAddress)) {
        return req.destroy();
      }

      const host = req.url.split("/", 3)[2];

      const official = PROXY_HOSTS.find(
        (entry) => entry.host === host,
      )?.official;
      if (official === undefined) return req.destroy();

      for (const key in req.headers) {
        if (
          key.startsWith("sec-") ||
          key === "host" ||
          key === "origin" ||
          key === "content-length"
        ) {
          // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
          delete req.headers[key];
        }
      }

      const proxyReq = net.request({
        url: "https://" + req.url.slice("/proxy/".length),
        method: req.method,
        headers: {
          ...req.headers,
          "user-agent": app.userAgentFallback,
        },
        // Only attach the user's real pathofexile.com session jar for official
        // hosts; poe.ninja / poeprices / the fork API never need it, and this
        // keeps POESESSID from riding requests to non-official hosts.
        useSessionCookies: official,
        referrerPolicy: "no-referrer-when-downgrade",
      });
      proxyReq.addListener("response", (proxyRes) => {
        try {
          const resHeaders = { ...proxyRes.headers };
          delete resHeaders["content-encoding"];
          // Never relay the upstream's CORS grant: otherwise a permissive
          // Access-Control-Allow-Origin on an authenticated endpoint would let
          // a foreign page read the proxied (cookie'd) response.
          for (const key in resHeaders) {
            if (key.toLowerCase().startsWith("access-control-")) {
              // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
              delete resHeaders[key];
            }
          }
          res.writeHead(
            proxyRes.statusCode,
            proxyRes.statusMessage,
            resHeaders,
          );
          (proxyRes as unknown as NodeJS.ReadableStream).pipe(res);
        } catch (error) {
          logger.write(`error [proxy] ${(error as Error).message} (${host})`);
          res.destroy();
        }
      });
      proxyReq.addListener("error", (err) => {
        logger.write(`error [proxy] ${err.message} (${host})`);
        res.destroy(err);
      });

      req.pipe(proxyReq as unknown as NodeJS.WritableStream);
    });
    session.defaultSession.webRequest.onHeadersReceived((details, next) => {
      // Cloudflare sets cookies with Partitioned attribute, however `net.request` API
      // doesn't provide a way to specify partition key, so we simply remove it.
      const cookies = details.responseHeaders?.["set-cookie"];
      if (cookies) {
        details.responseHeaders!["set-cookie"] = cookies.map((cookie) => {
          return cookie
            .split(";")
            .filter((part) => part.trim().toLowerCase() !== "partitioned")
            .join(";");
        });
      }
      next({ responseHeaders: details.responseHeaders });
    });
  }
}
