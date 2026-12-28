# Alactro

A desktop overlay for Path of Exile 2 trading and price checks.

Alactro runs beside the game as an overlay. Hover an item, press a hotkey, and it reads the item text from the clipboard and shows live market prices from the official trade site. On top of price checking it bundles a set of read-only add-ons for pricing, searching and in-game quality-of-life, each of which can be toggled on or off independently.

<!-- screenshot: overlay price check -->

## Features

### Price checking

- Price checks for rares, uniques, currency and gems against the official Path of Exile 2 trade site.
- Stat filters with automatic min/max ranges, grouped pseudo-stats (for example total elemental resistance or total life), and a generated trade-search link.
- A rate limiter that tracks the remaining trade-API budget so searches stay within the site's limits.
- Price-trend sparklines on supported items.

### Modular add-ons

Each add-on is read-only and can be toggled on its own from the settings. All of them stay inside the behaviour the game's terms permit (reading the clipboard, parsing `Client.txt`, querying the public trade API, drawing passive overlays).

- **Suggested Value**: derives a single price, a range and a confidence estimate from fetched listings, discarding outliers.
- **Merchant Helper**: pricing aid for items you intend to sell.
- **Stat Presets**: reusable sets of stat filters you can apply during a price check.
- **Character Value**: values the items on your own characters through the trade site.
- **Currency Calculator**: evaluates chaos/divine expressions and shows the live divine rate.
- **Regex Generator**: builds vendor, stash and map-mod regex strings to copy into the game.
- **Saved Searches**: stores named trade searches so you can re-run them.
- **Waystone Risk**: flags risky modifier combinations on waystones.
- **Trade Toast**: reads `Client.txt` and raises a toast when a buyer whispers you.

### Overlay utilities

- Chat-command hotkeys (for example go to hideout, exit to character select, whisper the last buyer).
- Quick-open hotkeys for the wiki and other reference sites.
- Stash search with saved regex strings and dump sorting.
- Map check and item info widgets.
- Cheat-sheet image strip and a stopwatch.
- Levelling and XP tracker.

### Settings backup

Export your full configuration to the clipboard as JSON and import it back. Imports are filtered to known keys and matching value shapes, so a pasted blob cannot inject unknown fields.

## Installation

Download the latest build for your platform from the releases page:

<https://github.com/hdyrawan/Alactro/releases>

- **Windows**: run the NSIS installer (`.exe`), which lets you choose the install directory. A portable `.exe` is also provided if you prefer not to install.
- **macOS**: open the universal `.dmg`. The build is not code-signed, so Gatekeeper may warn on first launch.
- **Linux**: download the `.AppImage`, mark it executable, and run it.

Builds carry a provenance attestation. You can verify a downloaded file against the release workflow with `gh attestation verify <file> --repo hdyrawan/Alactro`.

## Usage

1. Start Alactro, then start Path of Exile 2. The overlay attaches to the game window.
2. Hover an item in-game and press the price-check hotkey (`Ctrl + D` by default). Alactro reads the item text from the clipboard and opens the price-check window.
3. Tick the stat filters that matter for the item, adjust the min/max ranges if needed, and read the results.
4. Press `Shift + Space` to open the overlay and reach the widgets and settings.

Alactro reads the clipboard only when you press a hotkey. It does not poll or watch the clipboard in the background, read game memory, or send any input to the game.

Command-line options, including `--no-overlay`, `--listen=[host][:port]` and `--no-updates`, are documented in `docs/cmd-flags.md`.

<!-- screenshot: settings and modular add-ons -->

## Build from source

The project has two Node packages that build in order: the Vue 3 / Vite renderer, then the Electron main process. You need Node.js 20 or newer (CI builds on Node 24).

```shell
# 1. Renderer (Vue 3 / Vite)
cd renderer
npm ci
npm run build

# 2. Main (Electron)
cd ../main
npm ci
npm run build

# 3. Package installers for the current OS
npm run package
```

`npm run package` writes the installers for your current platform to `main/dist/`.

The bundled game data under `renderer` ships pre-generated. Regenerating it is a separate step that uses the Python tool in `dataParser/` and is not needed to build or run the app.

## Privacy and security

- **Terms-safe by design.** Every feature is read-only. One key press produces one read. There is no automation, botting, memory reading or input injection.
- **Local only.** The overlay talks to a built-in server that binds to loopback (`127.0.0.1`) and accepts connections only from a loopback peer and a loopback origin, so a page in your browser or a host on your network cannot drive it, even if the listen address is changed.
- **Hardened Electron binary.** Release builds enable Electron fuses: Node-mode re-execution and `NODE_OPTIONS` / inspect injection are disabled, cookies are encrypted at rest, and app code must load from the integrity-checked asar.
- **Verifiable builds.** The release workflow pins every GitHub Action to a commit SHA and publishes a build-provenance attestation for each installer.
- **No telemetry.** The app bundles no analytics or telemetry. Outbound requests go to the trade site and pricing sources, and only when you ask for a check.

## Contributing

Issues and pull requests are welcome. Before opening a PR, run the linters and tests in each package (`npm run lint`, `npm test`). AI-assisted and agent-authored changes are welcome, provided they clear the project's bar for security, testing, code quality, data honesty, and terms-of-service safety. The contributor contract is in `AGENTS.md`, and the short policy is in `AI_POLICY.md`.

## License

Alactro is released under the GNU Affero General Public License v3.0. See `LICENSE` for the full text. It incorporates earlier MIT-licensed work whose copyright notice is retained in `THIRD_PARTY_NOTICES.md`; bundled npm dependencies keep their own licenses.
