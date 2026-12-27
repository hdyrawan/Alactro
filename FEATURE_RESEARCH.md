# Alactro — Feature Research

Survey of what other forks and similar tools added, for adoption into Alactro.
Sources: forks of `Kvan7/Exiled-Exchange-2`, forks of the parent `SnosMe/awakened-poe-trade`,
and Sidekick-class PoE/PoE2 tools.

## ToS frame (read-only only)

GGG tolerates tools that read the **clipboard**, parse **`Client.txt`**, hit the **public
trade/exchange API**, draw passive **overlays**, or fire **one user-initiated chat command**.
Everything below stays inside that line. Explicitly **excluded**: anything that reads game
memory, automates input/movement/pathing, or patches the client — the whole
ExileCore / GameHelper / radar / autopot / bot / "currency-patch" family.

## Already in Alactro (don't rebuild — extend if noted)

Chat-command hotkeys (`Config.commands`: /hideout, /exit, @last ty, /invite @last, /tradewith),
quick-open hotkeys (wiki, PoE2DB, Craft of Exile, FilterBlade, find-similar), copy trade-search
link, price-trend sparkline, a rate limiter, mod-tier filter rows, leveling/XP tracker, OCR heist
gems, stash search, and our new Waystone Risk, Stat Presets, Trade Toast, Merchant Helper.

## Adoption candidates (deduped, ToS-safe)

### Quick wins (S)
| Feature | What it does | Source | Note |
|---|---|---|---|
| Currency calculator widget | Parse chaos/divine expressions (no `eval`), live unrounded divine rate | `RadioactiveCheese/krangled`, `KamilChowaniec` orig | Standalone widget |
| Trade rate-allowance meter | Show remaining trade-API budget before searching, from the limiter's `estimateTime` | `guybnd`, upstream `RateLimiter.ts` | UI over our limiter |
| Export/import settings bundle | Portable settings+layout file | upstream #478 | — |
| Expanded command presets | Add /dnd, /afk, /remaining, kick, leave-party to the existing command system + a palette UI | Sidekick, guia | Extends what we have |
| Discord Rich Presence | Publish class/zone/level from `Client.txt` | `PoE2 RPC` | Niche, trivial |

### Medium (M)
| Feature | What it does | Source | Note |
|---|---|---|---|
| Regex generator + snippet library | GUI → vendor/stash/waystone/map-mod regex; foldered saved snippets, copy-to-clipboard | `poe.re`/`poe2.re`, `guybnd` regex-library | High value, pure client-side |
| Saved searches + shopping list + item compare | Store/re-run named trade searches; a wanted-items list; side-by-side compare | `StarfoxR`, `guybnd` trade-searches | Builds trade URLs |
| Mod-tier ladder indicator | Each mod's tier rank vs its base from game tables (beyond the current tier rows) | `Sup-Film`, upstream #948 | Static data |
| OCR fuzzy auto-correction | Fuzzy-match OCR output against `stats.ndjson`/client strings to fix typos | `meister0/...-gfn` | Sharpens our OCR |
| Fuller rate-limit backoff | Multi-window, GGG-header-driven `waitMulti`; wait out 429s | `Sup-Film`, upstream `RateLimiter.ts` | More compliant |
| Death recap | Parse deaths from log: killing blow + which map | `guybnd`, upstream #341 | Same class as Trade Toast tailer |
| Campaign/zone notes + gem setups | Act/zone notes + gem links that auto-advance on zone-change/level-up | `path-of-levelling-2`, `guybnd` | Log-driven; complements XP tracker |
| Disenchant / dust value | Show unique dust value beside price with keep/sell chips | upstream `DustValue`, `guybnd` | Static data + pricing |
| Currency/bulk-exchange trends | Exchange rates with multi-day trend + market history of past checks | `PoE Overlay`, `poe2scout` | Read-only pricing |

### Big differentiators (L)
| Feature | What it does | Source | Note |
|---|---|---|---|
| Suggested item value + confidence | One price + range + confidence from fetched listings; drop price-fixing outliers; auto-enable price-setting stats on rares | `davidcristian/Kalandra` | Directly extends Merchant Helper + Stat Presets — **top pick** |
| Net-worth / stash-value tracker + whole-tab pricing | Read your own stash via the trade site, price every item, mark slots valuable/trash; total value over time | `Kalandra` stash prices, `guybnd` net-worth + `poe2-stash.ts` | Builds on Merchant Helper |
| Pseudo-stats framework (fuller) | Group mods into searchable pseudos (total ele res, total life, +gem levels…) — our PoE2 pseudo coverage is thin | upstream `filters/pseudo/*` | **Highest-leverage port** |
| Loot-filter editor | FilterBlade-style: hide/show/retier any rule, write `<filter>_Alactro.filter`, match by NeverSink tags so edits survive updates | `Vlad-Linnik/...-loot-filter` | Big differentiator |
| PoB-aware "is it really an upgrade?" | Clipboard item + PoB2 export → DPS/EHP/res/Spirit delta vs equipped; flag true upgrades; build import/compare | `poe2-upgrade-checker`, `path-of-assistant`, `guybnd` pob-builds | Most-wanted across the field; bundles PoB2 engine |
| Expedition / Runeshape reward pricing | Price each Expedition reward and highlight the best | `Kalandra`, `Endre-Tonnessen/...-Expedition-Checker`, `Zeen1th/Runeglass` | 3 independent impls = strong demand; OCR-read |
| Session / income analytics | Loot, income-per-hour, map history from `Client.txt` | `guybnd` analytics | Log parse |
| Local ML price estimate | Offline price model so repeated checks skip the trade API | `PoE Overlay II` | Needs a model/dataset |
| Cloud-gaming (GFN) OCR price check | OCR the tooltip when clipboard copy isn't available | `meister0/...-gfn` | Niche |

## Suggested roadmap

- **Phase 1 (quick):** currency calculator, rate-allowance meter, expanded command presets, settings export/import.
- **Phase 2 (value):** regex generator + snippets, saved searches, suggested-value + confidence (extends Merchant Helper), death recap, fuller rate-limit backoff.
- **Phase 3 (differentiators):** fuller pseudo-stats, net-worth + stash-tab pricing, loot-filter editor, PoB upgrade check, Expedition pricing.

## Repos worth watching

- `davidcristian/Kalandra` (46★, 831 commits ahead, AGPL) — the serious EE2 continuation; primary feature source.
- `guybnd/woke-poe-trade` (+4616, has real PoE2 support incl. `poe2-stash.ts`) — richest awakened-poe-trade suite.
- Expedition cluster: `Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker`, `Zeen1th/Runeglass`.
- `meister0/Exiled-Exchange-2-gfn` — cloud-gaming + OCR correction.
- `Sup-Film/Exiled-Exchange-2` — mod-tier ladder, backoff, localization.
- `Vlad-Linnik/awakened-poe-trade-loot-filter` — loot-filter editor.
- `RadioactiveCheese/krangled-poe-trade` — currency calculator.
- `Sidekick-Poe/Sidekick` (531★) — the ToS-safe companion to benchmark UX against.

## Excluded (ToS violations, do not adopt)

`POE2Radar`, `GameHelper2`/`Gamehelper`, `PathfindSanctum`, `POE-2-Assistance` (autopot),
`weixiao030/poe2_price` (client patch), "companion-suite"/"AI-Bot-2026" SEO/scam repos — all read
game memory, automate input, or patch the client.
