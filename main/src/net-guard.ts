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
 * Who may open the privileged channel. The peer must always be on loopback:
 * the overlay page and "Open in Browser" are loopback-served, so a legitimate
 * client's kernel peer address is never remote. This holds even under
 * `--listen=0.0.0.0`, so a LAN/VPN host cannot drive the bus — not with a
 * header-less request, and not by forging `Origin: http://localhost` either.
 * When a browser is involved (Origin present) the origin must also be loopback.
 */
export function isAllowedClient(
  origin: string | undefined,
  remoteAddress: string | undefined,
): boolean {
  if (!isLoopbackAddress(remoteAddress)) return false;
  if (origin === undefined) return true;
  return isLoopbackOrigin(origin);
}
