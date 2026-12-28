# Contributing to Alactro (humans and agents)

Alactro is a standalone, hardened fork of a Path of Exile 2 trade overlay. AI-assisted and
agent-authored changes are welcome here. The only thing that matters is that the change clears the
bar below. A patch is judged by what it does and how well it is tested, not by who or what wrote it.

This file is the working contract for anyone, or any agent, touching the code. Read it before you
start. If you are driving sub-agents, hand them this file.

## The bar every change must clear

A change is not ready until all of these hold:

1. **Zero npm audit vulnerabilities** in both packages. `cd renderer && npm audit` and
   `cd main && npm audit` must each print `found 0 vulnerabilities`.
2. **Type-clean**: `cd renderer && npx vue-tsc --noemit` exits 0.
3. **Tests pass**: `cd renderer && npx vitest run` is green, and every new feature ships with its
   own tests (see below).
4. **Lint-clean**: `cd renderer && npx eslint --ext .ts,.vue src` is clean.
5. **Builds**: `cd renderer && npm run build` succeeds.
6. **No fabricated game data.** See the data-honesty rule below.

If you cannot meet one of these, say so plainly in the change description. Do not hide it.

## Dependencies and the zero-vulnerability rule

Keeping the audit at zero is a hard requirement, not a nice-to-have.

- Never run `npm audit fix --force`. It bumps majors and has broken this build before.
- Never use `--omit=dev` to make a number look better. Dev and build-tool dependencies count.
- The correct tool is a pinned `overrides` block in the package's `package.json`, forcing a
  transitive or dev dependency to a patched version. Both `renderer/package.json` and
  `main/package.json` already use this. Add to it; verify the whole thing still builds and tests
  after.
- Adding a new runtime dependency is a real cost. Prefer the platform and what is already vendored.
  If a dependency is genuinely needed, confirm it does not reintroduce an advisory before adding it.

## Electron version ceiling

The main process polls and restores the clipboard synchronously. Electron made the clipboard API
asynchronous at version 44. **Do not bump Electron past 43** without rewriting the clipboard code
first: 44 and 45 will break the sync read/restore path. Electron 43 is the safe ceiling and needs
no code change.

## How features are built

Every feature is self-contained so parallel work does not collide.

- **One folder per feature.** A feature lives entirely under its own directory, for example
  `renderer/src/web/overlay/<feature>/` for an overlay widget or
  `renderer/src/web/price-check/<feature>/` for a price-check addition.
- **Pure core, thin shell.** Put the logic in a pure module (no I/O, time passed in as an argument)
  and keep the `.vue` component a thin render layer. Test the pure core hard.
- **Tests live next to the code**: `<feature>.test.ts` in the same folder, run by vitest.
- **Config flags.** User-facing features are gated by a boolean in the `features` object in
  `renderer/src/web/Config.ts`. When you add a flag, add it to the type, add a default, bump
  `configVersion`, and add a migration block that merges the new defaults into an older saved
  config. The toggle goes in `renderer/src/web/settings/alactro-features.vue`.
- **Overlay widgets** register in `renderer/src/web/overlay/widget-registry.ts` and are
  single-instance. **Settings panels** register in
  `renderer/src/web/settings/SettingsWindow.vue`. **Price-check additions** mount in
  `renderer/src/web/price-check/CheckedItem.vue`.
- A feature component reads its own flag defensively so it compiles before the flag is wired.

### The wiring is the maintainer's job, the feature is yours

When working in parallel, each worker touches only its own new folder and never a shared file
(`Config.ts`, `widget-registry.ts`, `SettingsWindow.vue`, `alactro-features.vue`,
`CheckedItem.vue`). The orchestrator merges the folders, then does all shared-file wiring in one
sequential pass. This is what keeps parallel agents from fighting over the same lines.

### Parallel work uses git worktrees

Run each parallel task in its own `git worktree` off the integration branch, with `node_modules`
symlinked from the main checkout. Workers must not run `npm ci` in a worktree, and must not edit
files outside their own folder. The orchestrator verifies each branch touched only its folder
(`git diff --stat`) before merging.

## Data honesty

This is non-negotiable and it is where features most often get cut.

- **Never invent game data and present it as real.** No made-up dust values, tier counts, drop
  rates, prices, or mod ranges, even labelled "est.".
- Before building a data-driven feature, confirm the data actually exists in the repo
  (`renderer/public/data`) or in an API the app already calls. If it does not, the feature does not
  ship. Park it until a verified data source lands, rather than stubbing it with placeholder
  numbers.
- If you must take injected data, make the function return nothing (`undefined`) when the data is
  absent, and prove that with a test.

## Staying within the game's terms

The overlay is read-only and must stay that way.

- One user action maps to one server read. No background polling of trade, no automation loops.
- No reading game memory, no injecting input, no acting on the player's behalf.
- Reading the client log file (`Client.txt`) for zone and death events is fine; it is a log the
  game writes. Writing a user's own item-filter file is fine; it is config the game reads.

## Branding

This is a standalone project. Do not put the upstream product name, its author handles, or its
badges into the app, the installer, or user-facing prose. Third-party attribution for the upstream
MIT code lives in `THIRD_PARTY_NOTICES.md`, which is the correct and only place for it.

## Commits and releases

- Commit subjects are short and plain. No filler, no marketing adjectives, no boilerplate trailers.
- Local commits and merges are fine. **Do not push or cut a release without the maintainer's go.**
  Releases are built and validated on a Windows 11 machine before a draft release is promoted.

## Build and package reference

```shell
# renderer (UI bundle)
cd renderer
npm ci
npm run build          # outputs renderer/dist
npx vue-tsc --noemit   # types
npx vitest run         # tests
npx eslint --ext .ts,.vue src
npm audit              # must be: found 0 vulnerabilities

# main (Electron app + installers), after renderer is built
cd ../main
npm ci
npm run build
npm run package        # electron-builder, outputs installers to main/dist
npm audit              # must be: found 0 vulnerabilities
```

The bundled game data under `renderer` ships pre-generated; regenerating it with the Python tool in
`dataParser/` is a separate step and is not needed to build or run the app.
