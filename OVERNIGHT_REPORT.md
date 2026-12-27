# Alactro — Overnight Build Report

Hard fork of Exiled-Exchange-2 (a Path of Exile 2 trade overlay). Branch: `feat/alactro`.
All work is ToS-safe and read-only: no memory injection, no game-file writes, no
multi-action input automation (one click = one server-side action), `Client.txt`
opened read-only.

## Final status: GREEN — 0 errors

| Gate | Result |
|---|---|
| main unit tests (vitest) | 7 passed |
| renderer unit tests (vitest) | 570 passed, 2 skipped (27 files) |
| main type-check (`tsc --noEmit`) | 0 errors |
| renderer type-check (`vue-tsc --noEmit`) | 0 errors |
| renderer production build (`vite build`) | success |
| main production build (`tsc` + esbuild) | success (`dist/main.js`, `dist/vision.js`) |

## Wave 1 — Foundation

- **Rebrand to Alactro**: `main/package.json` name `alactro`, `renderer/package.json`
  `alactro-renderer`, `electron-builder.yml` `productName: Alactro` + `appId: dev.hdyrawan.alactro`,
  `renderer/index.html` title, tray/dialog/loading strings.
- **Relicense**: original MIT (Alexander Drozdov / Awakened PoE Trade, carried via EE2)
  moved to `THIRD_PARTY_NOTICES.md`; `LICENSE` is now AGPL-3.0 for Alactro's own code.
- **IPC contract**: added `MAIN->CLIENT::trade-whisper` event + shared `TradeWhisper`
  interface in `ipc/types.ts`.
- **Testing**: `vitest` added to `main/` (config `main/vitest.config.ts`); renderer already had it.
- **Modular toggles**: `Config.features { waystoneRisk, statPresets, tradeToast, merchantHelper }`
  (+ config migration v38) and a dark settings panel `settings/alactro-features.vue`
  wired into the Settings menu.

## Wave 2 — Features (built in parallel, each with passing tests)

| Feature | Status | Folder | Tests |
|---|---|---|---|
| Waystone Risk Checker | ✅ done + integrated | `renderer/src/web/overlay/waystone-risk/` | 9 |
| Stat Presets | ✅ done + integrated | `renderer/src/web/price-check/stat-presets/` | 8 |
| Trade Toast + Client.txt tailer | ✅ done + integrated | `main/src/client-log-tailer.ts`, `renderer/src/web/overlay/trade-toast/` | 7 |
| Merchant Helper | ✅ done + integrated | `renderer/src/web/price-check/merchant-helper/` | 12 |

- **Waystone Risk** — data-driven `rules.json` (11 rules: reflect, reduced recovery/ES,
  minion penalties, extra monster damage, …), `parseWaystoneRisks()` / `waystoneRiskLevel()`,
  red/yellow `WaystoneRiskBadge.vue`.
- **Stat Presets** — `presets.json` (`Minion / Spirit / ES`, `CI Hybrid`), `matchPresetStats()` /
  `scoreStat()`, `PresetPicker.vue`.
- **Trade Toast** — read-only `ClientLogTailer` (handles truncation / game restart),
  `parseTradeWhisper()`, click-through `Toast.vue` with a single-action button, `useTradeToast()`.
- **Merchant Helper** — `estimateFloorPrice()` (p25/median floor), `undercutWarning()` (flags
  pricing below 75 % of market floor), `MerchantHelper.vue`.

## Wave 3 — Integration (orchestrator)

- Waystone badge shown for waystone/map items in `item-check/WidgetItemCheck.vue`
  (gated by `features.waystoneRisk`).
- Stat-preset picker + build-priority preview in `price-check/CheckedItem.vue`
  (gated by `features.statPresets`).
- Merchant helper fed by live listing prices — `price-check/trade/TradeListing.vue` now exposes
  a dominant-currency `listingPrices`; shown in `CheckedItem.vue` (gated by `features.merchantHelper`).
- Trade toast mounted in `overlay/OverlayWindow.vue` (gated by `features.tradeToast`); the main
  process tails `Client.txt` in `main/src/main.ts` and broadcasts `trade-whisper`.
- All four exposed as independent toggles in Settings → Alactro.

## ToS-safety notes

- `Client.txt` is opened read-only; the tailer never writes or automates input.
- The trade-toast action is deliberately minimal: it copies an `/invite <player>` command to the
  clipboard (one safe action), it does **not** auto-send keystrokes. Trade Toast defaults OFF
  (opt-in, like the existing "read client log").

## Manual test steps in PoE 2

1. Build/run the app, open Settings → **Alactro**, confirm the four toggles.
2. **Waystone Risk**: copy a T15 waystone with reflect / reduced-recovery mods → badge appears.
3. **Stat Presets**: price-check a rare, pick a build preset → priority stats highlight.
4. **Merchant Helper**: run a price-check search with results → floor estimate + undercut warning.
5. **Trade Toast**: set the Client.txt path and enable "read client log" + Trade Toast, receive a
   buy whisper → toast appears; the action button copies `/invite <player>`.

## Notes / next steps

- Trade Toast uses the configured `clientLog` path; if empty it falls back to the auto-detected
  game log once available. Setting an explicit path is recommended.
- No worker was skipped; all four completed with green tests.
