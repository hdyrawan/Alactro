// Trust boundary for the built-in HTTP/WebSocket server. These are pure
// functions (no electron/ws imports) so they can be unit-tested directly and
// shared by the WS upgrade, the proxy and the upload routes without pulling in
// the server's side effects.

/** True for a loopback peer address (IPv4, IPv6, and IPv4-mapped IPv6). */
export function isLoopbackAddress(address: string | undefined): boolean {
  if (!address) return false;
  const addr = address.replace(/^::ffff:/i, "");
  return addr === "127.0.0.1" || addr === "::1" || addr.startsWith("127.");
}

/**
 * Only our own loopback-served page (overlay, "Open in Browser", dev server) or
 * a non-browser client (no Origin header) may open the channel. Any other
 * origin — e.g. a website in the user's browser probing localhost — is rejected.
 */
export function isLoopbackOrigin(origin: string | undefined): boolean {
  if (origin === undefined) return true;
  let hostname: string;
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

/**
 * Who may open the privileged channel. A browser always sends Origin, so a
 * missing Origin means a non-browser local client — but only trust that when
 * the peer is actually on loopback, otherwise `--listen=0.0.0.0` would let any
 * host on the LAN/VPN drive the bus with a header-less request.
 */
export function isAllowedClient(
  origin: string | undefined,
  remoteAddress: string | undefined,
): boolean {
  if (origin === undefined) return isLoopbackAddress(remoteAddress);
  return isLoopbackOrigin(origin);
}
