# Electron 43 upgrade — Windows 11 validation runbook

Branch `chore/electron-43-upgrade`. Bumps `main` electron `^40.10.6 -> ^43.10.1`
(clears Electron framework CVEs). Zero code changes; clipboard stays synchronous
(Electron made clipboard async only at v44, so v43 is the safe ceiling). All static
gates pass (tsc, eslint, vitest, esbuild/vite bundle). This runbook covers the one
thing that cannot be checked off-device: runtime behaviour of the overlay, native
modules and the clipboard price-check path on a real Windows + PoE2 install.

## 0. Prereqs (Win 11 lab)
- Node 20.x, git, Path of Exile 2 installed and loadable to a hideout.
- Visual Studio Build Tools (native modules uiohook-napi / electron-overlay-window
  ship prebuilds, but have the toolchain ready in case a rebuild triggers).

## 1. Get the branch
```
git clone https://github.com/hdyrawan/Alactro
cd Alactro
git checkout chore/electron-43-upgrade
```

## 2. Fast path — dev-mode smoke test (no packaging)
Terminal A:
```
cd renderer
npm ci
npm run dev
```
Terminal B:
```
cd main
npm ci
npm run dev
```
Confirms the main process boots under electron 43 and the overlay window attaches.

## 3. Real path — packaged build (mirrors CI, release-representative)
```
cd renderer && npm ci && npm run build          # -> renderer/dist
cd ../main && npm ci && npm run build
npm run package                                 # electron-builder -> dist installer
```
Install the produced exe from `main/dist/` and run that, not the dev build.

## 4. Validation checklist (electron 40 -> 43 can only regress these)
- [ ] App launches, no console/renderer errors on start.
- [ ] Overlay window appears over PoE2 fullscreen/windowed; transparency +
      click-through intact (native electron-overlay-window loaded).
- [ ] Global price-check hotkey fires in-game (uiohook-napi captures keys).
- [ ] CLIPBOARD PRICE-CHECK: hover an item, trigger check -> item text is read
      and parsed, price panel populates. This is the one path the v44 async
      clipboard change would have broken; on v43 it must still work. Verify
      restore-clipboard behaviour too (your pre-check clipboard contents return).
- [ ] Character Value / net-worth panel opens and reads (if you enabled it).
- [ ] Settings persist across restart; no config migration error.
- [ ] Close cleanly, no orphaned process.

## 5. Outcome
- All green -> merge `chore/electron-43-upgrade` into `fork`, then tag `v1.0.104-h3`.
- Any regression -> note which checklist item, keep `fork` on electron 40 (safe),
  file the breakage. Do not ship.
