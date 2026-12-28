# Alactro features

A quick map of what the overlay can do. Features are split into two groups: the ones added in
Alactro, and the capabilities inherited from the upstream trade overlay it is built on.

Open the in-app settings (the gear/settings overlay) to find the panels named below.

## Added in Alactro

These are specific to this build. The toggles live under **Settings → Alactro**, except the loot
filter and Path of Building, which have their own **Settings → Loot Filter** and
**Settings → Path of Building** panels.

| Feature | Where it shows | Default | How to use |
|---|---|---|---|
| **Pseudo-stat Summary** | a boxed "Pseudo Stats" section at the top of the price-check panel | On | Price-check an item. It lists computed totals (total elemental resistance, total resistance, total life/mana, total spirit, total gem levels, damage buckets) that aren't single mods on the item. |
| **Trade Budget Meter** | overlay widget | On | A small meter of your remaining trade-site request allowance, so a burst of price checks doesn't hit the rate limit. Refills over time. |
| **Currency Trends** | overlay widget | On | Key currency exchange rates (vs Divine/Exalt) with a 7-day trend arrow and sparkline, plus a list of your recent checks. Shows "n/a" where the economy data has no series. |
| **Loot Filter editor** | Settings → Loot Filter | On | Paste or load a `.filter` file, edit Show/Hide rules, conditions and colors visually with a live preview, then copy or download the result. Unknown lines are preserved untouched. |
| **PoB Upgrade Check** | Settings → Path of Building panel, plus a badge on the price-check panel | On | In Settings → Path of Building, paste your Path of Building 2 export code (PoB2 → Import/Export Build → Generate) and import it. Then price-check an item: a badge shows Upgrade / Sidegrade / Downgrade versus the item in that slot of your build. It is a conservative compare over stats both items share, not a DPS calculation, and stays blank until a build is imported. |
| **Death Recap** | overlay widget | **Off** | Turn on in Settings → Alactro. After a death, shows the cause, zone and level, read from the game's `Client.txt` log. |
| **Campaign Notes** | overlay widget | **Off** | Turn on in Settings → Alactro. During the campaign it follows your zone/level and shows the relevant zone note and gem reminders. |
| **Session Analytics** | overlay widget | **Off** | Turn on in Settings → Alactro. Tracks maps run this session, time per map and maps/hour (town trips excluded), from the log. |
| **Map Notes** | overlay widget | **Off** | Turn on in Settings → Alactro. Write your own note for an area (a map, a hideout, a boss arena); when you next enter that area, the overlay shows your note. It follows the area you are in from the `Client.txt` log and stores only the text you type. No built-in map or mod data. |
| **Whisper Log** | overlay widget | **Off** | Turn on in Settings → Alactro. Keeps a running list of the incoming trade whispers you receive (buyer name, item and price), read from the `Client.txt` log. History is kept in memory for the session only, never written to disk. |

The five **Off**-by-default features read your local `Client.txt` game log; they are opt-in for that
reason. Everything here is read-only: the overlay never automates the game or sends input.

Each overlay widget can also be given an optional **toggle hotkey** (Settings → Alactro, under
"Widget toggle hotkeys") to show or hide it with a keypress while you play.

### Why some widgets aren't visible yet

The overlay widgets (Trade Budget Meter, Currency Trends, and the opt-in ones once enabled) appear as
separate boxes on the overlay and can be moved. If you don't see one, check it is enabled in
Settings → Alactro, then use the overlay's move/edit mode to position it.

## Inherited from upstream

The core trade-overlay capabilities Alactro is built on:

- **Price check**: hover an item and hit the price-check hotkey for an economy price estimate, a
  price trend, and live trade-site listings.
- **Stat filters and presets**: automatic min/max ranges per mod, saved stat presets, and a
  generated trade-search link.
- **Bulk / currency exchange** pricing and a currency calculator.
- **Map check**: review a map/waystone's mods, with your own good/bad mod matchers.
- **Stash search + regex generator**: build stash search strings, including a regex helper.
- **Item search / OCR** tools and item-check links (Wiki, PoEDB, filter, CoE).
- **Leveling / XP tracker**, **stopwatch**, **net worth**, **merchant helper**, **suggested value**,
  and **saved searches**.

## Terms-of-service note

Alactro is read-only: one of your actions maps to at most one trade-site read, and it never reads
game memory, automates actions, or injects input. The log-reading features only parse a log file the
game itself writes.
