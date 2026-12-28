---
title: Command-line options
---

# Command-line options


- `--no-overlay`
Disables the creation of the Overlay Window completely.
Can be useful for Linux users using APT in the browser.

- `--listen=[host][:port]`
Changes the listening address for the built-in server.
By default, the server gets a random port, so bookmarking the page in the browser is useless.
You can change that as well.

> ⚠️ Security: binding a non-loopback host (e.g. `--listen=0.0.0.0`) exposes the
> local control channel, the proxy, and the file endpoints to your whole
> network. Only do this on a network you fully trust, and prefer a loopback
> address or an SSH/VPN tunnel to `127.0.0.1` instead.

- `--no-updates` Disables automatic downloading of updates and, consequently,
their installation.

Since this tool is built on top of Electron/Chromium,
it also inherits all [their command-line options](https://www.electronjs.org/docs/latest/api/command-line-switches).
