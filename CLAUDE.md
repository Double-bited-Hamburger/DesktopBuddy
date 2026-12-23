# DesktopBuddy

An **open-source, 16-bit pixel-art desktop duck** — the programmer's rubber duck. It lives on the
desktop, walks along the taskbar, can be dressed (duck types/skins, hats, faces, toys), earns
points when you pet and play with it or finish quests, and spends them in a store. It has opt-in
focus tracking (Today/Stats), Settings with chip sounds, and a Windows installer. Friends comes
last. It must stay **cheap on CPU and RAM**.

Repo: <https://github.com/Double-bited-Hamburger/DesktopBuddy> (branch `main`). Version **1.3.0** (a livelier duck with real duck habits, new pixel look, bubbles that follow, friends round 2, lighter December snow, released 2026-12-24; 1.2.8 white boxes behind the snow and minis fixed, weather keeps updating, released 2026-12-20; 1.2.7 snow at the right height on every screen, one renderer process for all pages, released 2026-12-19; 1.2.6 New Year update, released 2026-12-16: midnight countdown, fireworks, Auld Lang Syne, year recap on Home, 4 New Year items; 1.2.5 Christmas update, released 2026-12-03: hot chocolate, taskbar snow with a trail, snowmen, carols, snowball fight, visible laser dot, hats off the eye, 7 Christmas items; 1.2.1 bug fixes, released 2026-12-01: fishing fix + catch button, panel styling, safer quit; 1.2.0 "Cozy & Playful", released 2026-11-20: 35 items, a back slot, fishing, laser, keepy-uppy, Quack Jam, note, outfit presets, care nudges; 1.1.1 released 2026-11-19: the flower is bigger, announced, and stays until clicked; 1.1.0 released 2026-11-17: 27 new items, tricks, flowers, soap bubbles; 1.0.1 Linux startup fix and 1.0.0 released 2026-11-12).

**Non-goals:** no paywalls or locked "wishlist" features, no real-money anything, no telemetry, no
network unless the user asks (Check for updates, the opt-in daily check, or later Friends), no dark
patterns (pressure timers, hidden odds).

## Where things stand (2026-12-24)

Released: 0.2.0 → 1.3.0 (latest, 2026-12-24). Every release, in plain words, is in
[CHANGELOG.md](CHANGELOG.md); what's next and what **no human has verified yet** is in
[docs/ROADMAP.md](docs/ROADMAP.md). The old phase-by-phase build log is in git history
(`git show v1.2.0:docs/ROADMAP.md`). We don't plan in "phases" any more: work is described by
version.

| Version | What | State |
| --- | --- | --- |
| 0.2–0.9 | Installer, updates, Linux packages, a livelier caring duck, focus tracking, mini friends, Home/Stats | ✅ released (Oct–Nov 2026) |
| 1.0 | The redrawn duck (59 frames, body zones), Journey (levels, achievements, sets, stamps, eggs), neck slot, Friends (encrypted, opt-in, Cloudflare relay in relay/) | ✅ 2026-11-12 |
| 1.1 | 20 skins, 7 accessories + back layer, tricks, seed → flower, soap bubbles | ✅ 2026-11-17 / 1.1.1 2026-11-19 |
| 1.2 | "Cozy & Playful": 35 items + back slot, 15 new states, Play Pond (fishing, laser, keepy-uppy, Quack Jam, Ask the Duck), note, presets + Auto-Dress, care nudges | ✅ 2026-11-20 |
| 1.2.1 | Fishing fix (a press no longer stops it) + "Catch this mf!" button, Play/Bag styling, quit hardening for issue #5 | ✅ 2026-12-01 |
| 1.2.5 | Christmas update: December hot chocolate, taskbar snow strip (own window, Settings switch) with a trail, snowmen, public-domain carols, snowball fight, laser dot always shown, hats off the eye, 7 items + Christmas Eve set | ✅ 2026-12-03 |
| 1.2.6 | New Year update: midnight countdown in the bubble, fireworks (own on-demand window, Play menu 31 Dec–1 Jan), Auld Lang Syne, "your year with the duck" card on Home (26 Dec–7 Jan), 4 items + New Year's Eve set, Settings switch | ✅ 2026-12-16 |
| 1.2.7 | Snow: one strip per screen (height, DPI); every page in one renderer process (`process-per-site`, main/index.ts) so every window must revive or close on a crash (main/revive.ts); the bubble reuses its window | ✅ 2026-12-19 |
| 1.2.8 | Fixes for 1.2.7: see-through windows stay see-through (`loadPage`), the weather keeps its hourly check after a restart | ✅ 2026-12-20 |
| 1.3.0 | New look (pixel font, skin patterns, pond), real duck habits and smoother motions, bubbles that follow the duck (main/follow.ts), friends round 2 (messages wait, offline mail on the relay, visiting duck can be moved), snow redrawn once a second | ✅ 2026-12-24 |

New fun features are cosmetic and kind: no penalties, the duck never gets sick or dies, care
features can be switched off and never lock the PC or interrupt fullscreen apps and calls.

**Measured** (details and history in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)): RAM 77–86 MB;
quiet baseline 2026-10-30: idle 0.55%, sleep 0.54%, free mix 1.17%, walk 2.39% (no-GPU: same CPU,
−19 MB RAM, kept off); tracking costs nothing measurable. Battery estimate on the owner's laptop (90 Wh, ~9 h): normal use costs ~10–20 min
per charge. The one thing that would hurt badly is waking the dGPU (RTX 5060) on battery —
unverified unplugged; fixes would be forcing the low-power GPU or `disableHardwareAcceleration`.

## Golden rules

1. **Originality.** All art, names, icons, UI skin and copy are original or properly licensed.
   The project was inspired by an existing commercial duck app — _never_ copy, trace or import its
   assets, wording or branding. Mechanics and ideas are fine; assets are not.
2. **16-bit look.** Duck frame 32×32, accessories ≤ 32×32, **≤ 16 colors per sprite**, no
   anti-aliasing or partial alpha, **integer scale only** (default 3×, 2–6× in Settings,
   nearest-neighbor), light from the top-left. Rules are enforced by `npm run bake` — see
   [docs/ART_BIBLE.md](docs/ART_BIBLE.md).
3. **Performance budget** (measure, don't assume — numbers live in
   [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)): idle CPU < 1%, walking ≤ 3% (raised from 1% by the owner, 2026-10-30), RAM < 120 MB for the duck alone, < 140 MB with mini friends out (raised by the owner, 2026-11-05); resting app =
   **one small window**; ≤ 12 fps tick (≤ 2 fps asleep); no free-running `requestAnimationFrame`;
   no timers while hidden; skip redraws when nothing changed; the panel window is **created on
   demand and destroyed on close**; the AudioContext closes when quiet.
4. **`src/core` is pure.** No Electron, DOM or Node imports (enforced: `tsconfig.core.json` has
   `lib: ES2022` and `types: []`). Time and randomness are injected (`Clock`, `Rng`) so behavior and
   economy are deterministic in tests. OS facts reach core only through `PlatformAdapter`.
5. **Electron security baseline** (non-negotiable): `contextIsolation: true`,
   `nodeIntegration: false`, `sandbox: true`, strict CSP, no remote content, no navigation or new
   windows. Renderers only see `window.buddy` (`src/shared/ipc.ts`); main validates _which window_
   sent each IPC message and the payload (settings channels are panel-only).
6. **Privacy.** Activity tracking is opt-in, local-only, stores process names not window titles by
   default, and is erasable in one click. See [docs/PRIVACY.md](docs/PRIVACY.md).
7. **Balance is data.** Point values, caps, drop tables and the quest pool live in
   `assets/economy/economy.json` (items in `catalog.json`), never in code. Odds are shown.
8. **The user's data is sacred.** Never lose or reset someone's points, items or settings — see
   "Data safety" below.

## Commands

| Command                                          | What it does                                                                                                    |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                                    | Bake sprites, start Vite + Electron with HMR (main-process changes need a restart)                              |
| `npm run build`                                  | Bake + production bundles into `out/`                                                                           |
| `npm run preview`                                | Run the production build                                                                                        |
| `npm run bake`                                   | `assets/src/**/*.pxl` → `assets/baked/**` (validates art rules)                                                 |
| `npm run readme-art`                             | Regenerates the README pictures in `docs/media/` (the wardrobe shows the whole catalog) — run after adding items |
| `npm run smoke`                                  | End-to-end check of a running dev app (`npx electron-vite dev --remoteDebuggingPort 9222` first; stop it after). Set `BUDDY_DATA_DIR` to a temp folder for probes that spend points |
| `npm run perf`                                   | CPU/RAM per duck state on the built app (`npm run build` first; close other Electron apps; ~1 min per state × run; `--tracking` turns tracking on). Each run uses its own throwaway data folder |
| `npm run icon`                                   | Redraws `build/icon.ico` + `icon.png` from the duck's idle frame                                                |
| `npm run dist`                                   | Build + Windows installer → `release/DesktopBuddy-Setup-<version>.exe` (`dist:dir` = unpacked app only, faster) |
| `npm run check`                                  | typecheck + lint + tests — **run before calling anything done**                                                 |
| `npm run typecheck` / `lint` / `format` / `test` | The individual pieces (`format` writes fixes)                                                                   |

Windows 11 + PowerShell is the primary environment; Node 24, npm only (no pnpm/yarn).
Stack: Electron 45, electron-vite 6, Vite 8, TypeScript 7, Preact 11, zod 4, Vitest 5, Biome 2,
pngjs, koffi (prebuilt FFI, no compiler), electron-builder 26 (NSIS).

## Layout

```
src/core/       PURE TS: sprite (.pxl parser, sheets, compositor, recolor), anim, behavior
                (state machine + behaviorConfigFor), flight/chase/floor physics, toys, events,
                economy (ledger, caps, gacha, quests), catalog, settings (schema + strict patches),
                storage interface, tracker (buckets, sessions, stats), sound (chip recipes), i18n,
                stage geometry, PlatformAdapter interface
src/main/       Electron main: index (wiring, userData pin, applySettings), duck/panel/pill/snack
                windows, tray, ipc (sender checks), points, progress, settings-controls,
                activity-controls, tracker, foreground(-windows) via koffi, file-storage, platform
src/preload/    contextBridge -> window.buddy
src/renderer/   duck/ (canvas, the always-on page)  panel/ (Preact, on demand: Bag, Store,
                Quests, Today, Stats, Settings)  pill/  snack/  shared/ (chip-player, ...)
src/shared/     IPC contract used by main, preload and renderers
assets/src/     .pxl sprite sources (ducks/ hats/ faces/ toys/ emotes/ ui/ scenes/) and font/
assets/baked/   GENERATED by `npm run bake` (gitignored)
assets/economy/ economy.json catalog.json     assets/i18n/ en.json it.json
tools/          bake-sprites, make-icon, readme-art, smoke-cdp.mjs, measure-perf.mjs, lib/
tests/          Vitest; core/ mirrors src/core, tools/ covers the baker
docs/           ARCHITECTURE, ART_BIBLE, ECONOMY, FRIENDS, PRIVACY, ROADMAP (next + not verified), LINUX
CHANGELOG.md    every release in plain words (add to "Unreleased" as you go)
build/          app icons (generated by `npm run icon`, committed)
electron-builder.yml   installer config (per-user NSIS, koffi unpacked from asar)
.claude/agents/ the agent roster below
```

## Conventions

- TypeScript strict (`noUncheckedIndexedAccess` on). Biome formats (2 spaces, single quotes, no
  semicolons, 100 cols) and lints — `npm run format` fixes most things.
- Small files, one responsibility. Match the style of the file you're editing.
- Every `src/core` change ships with a test in `tests/core`. Bug fix → failing test first.
- **New or changed item or sprite → `npm run readme-art`.** The README wardrobe picture is built
  from `catalog.json` (every skin, hat, glasses and mini); commit `docs/media/` and the caption it
  prints under the picture in README.md. `tests/tools/readme-art.test.ts` fails until you do.
- Asset names are `kebab-case`; manifests and save files are versioned (`schema`/`version`) and
  every read from disk is validated with zod. Invalid files fall back to defaults, never crash.
- UI strings go through `t()` with keys in **both** `assets/i18n/en.json` and `it.json`
  (a test checks the key sets match). Italian is longer — check it fits.
- `window.buddy` additions: define in `src/shared/ipc.ts`, expose in preload, handle + validate in
  `src/main/ipc.ts` with a sender check.
- Settings changes apply **live** (`applySettings` in main → `duck:prefs` to the duck page); no
  restart buttons.
- Don't commit unless asked. Never commit `assets/baked/`, `out/`, `release/`, `node_modules/`.
  Commit messages end with `Co-Authored-By: Claude <model> <noreply@anthropic.com>`, naming the model
  that did the work (for example `Claude Sonnet 5.6`).
- Docs say what was **not** verified (sounds heard, real mouse throws, installer UI, battery
  unplugged…). Never imply a check that didn't happen.

## Data safety

- Real saves live in `%APPDATA%\desktop-buddy\data` (points ledger, inventory, settings,
  `activity-*` day files). `main/index.ts` **pins** `userData` there before anything else, because
  the productName "DesktopBuddy" would otherwise move it and the installed app would "lose" the
  points. Don't remove the pin.
- `BUDDY_DATA_DIR=<folder>` points the app at a throwaway data folder. **Every probe, smoke run or
  perf run that could write must use one.** Never touch the owner's real ledger.
- If a test genuinely needs the real saves (e.g. installer tests), back the folder up first with
  SHA-256 hashes and restore it byte-for-byte afterwards, then verify the hashes.
- The installer and uninstaller never delete the saves (`deleteAppDataOnUninstall: false`).
  Updates (manual today, auto later) must keep them: flush before restart, migrate old versions
  forward, never overwrite a file from a newer version, back up before the first run of a new
  version.

## Traps we already hit (don't repeat them)

- **zod 4 `.optional()` on a field with `.default()` still fills in the default.** A partial
  settings patch then silently reset other fields. Patch schemas use
  `SettingsSchema.shape.x.unwrap().optional()` and `z.strictObject` (see `applySettingsPatch`).
- **`app.relaunch()` under `electron-vite dev` orphans a copy** that keeps the single-instance
  lock and breaks the next `npm run dev`. Only relaunch when `app.isPackaged`; in dev just quit.
- **Main-process code doesn't hot-reload** in dev — restart the dev app after editing `src/main`.
- **`-webkit-app-region` breaks click-through.** Dragging is pointer events + IPC; click-through is
  `setIgnoreMouseEvents(true, { forward: true })` + a pixel hit-test in the duck page (which uses
  the current `scale`).
- **Changing the duck size** resizes the window around the duck's middle and takes away a snack
  that's out (`DuckWindow.setScale`, `SnackWindow.setScale`); the canvas stretches, the page only
  updates its hit-test scale.
- **Chromium switches from `app.commandLine`:** `renderer-process-limit` is read before our main script
  runs, so it silently does nothing there; `process-per-site` works. Check `getOSProcessId()`.
- **One renderer process makes later windows forget they're see-through** (1.2.7: white boxes on 4
  starts in 5). `loadPage` sets the clear background again on every load; `backgroundColor` in the
  constructor doesn't help. It's a race: check windows over several starts, with minis and snow out.
- **`isAlwaysOnTop()` reads the live window**: it says false for a window that lost its place, so
  don't use it to pick which windows to bring back (main/stay-on-top.ts).
- **koffi in a packaged build** must be unpacked from asar (`asarUnpack` in electron-builder.yml).
- **PowerShell `Get-Content`/`Set-Content` corrupt UTF-8** (BOM + mojibake on é, →, emoji). Edit
  files with the Edit/Write tools or Node, never Set-Content.
- **Probing over CDP:** after a reload the old page target is stale — re-attach. CDP can't move
  the real OS cursor, so petting/throwing with a real mouse needs a human. Close debug ports
  9222/9223 and stop dev servers when done.
- **GPU:** the duck's GPU process renders on whichever adapter drives its screen; the owner's
  external monitor is on the RTX, the laptop screen on the Radeon 780M. Check with the
  `\GPU Engine(*)\Utilization Percentage` counters (pid → luid) and `nvidia-smi`.

## Working with the owner

- Windows 11, Italian locale, often on **Remote Control from their phone**: keep messages short
  and plain, and send screenshots/files with SendUserFile when something should be seen.
- **Features first, perf last.** No long blocking perf runs unless asked; a quick check is fine.
- Ask before closing the owner's own running dev app, and never move their real mouse.
- They love this duck. Keep it fun, keep it free, keep their points safe.

## Agent roster

Agents live in `.claude/agents/`. Delegate when a task is mostly inside one agent's territory;
do small cross-cutting edits yourself. Each agent reads this file and the doc it owns first.

| Agent               | Owns                                                    | Delegate when…                                                                       |
| ------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `pixel-artist`      | `assets/src/**`, `docs/ART_BIBLE.md`                    | New/changed sprites, palettes, anchors, art review, originality check                |
| `sprite-engineer`   | `src/core/sprite`, `src/core/anim`, `tools/`            | Sprite format, baker, compositor, recolor, animation system                          |
| `behavior-designer` | `src/core/behavior`, `src/renderer/duck` logic          | New behaviors, timings, physics, toys and mini-games                                 |
| `desktop-shell`     | `src/main`, `src/preload`, `src/shared`                 | Windows, click-through, tray, multi-monitor/DPI, IPC, autostart, storage impl        |
| `ui-engineer`       | `src/renderer/panel`, UI kit, `assets/i18n`             | Panel screens (Bag, Store, Quests, Today, Stats, Settings), pixel UI, i18n           |
| `economy-designer`  | `src/core/economy`, `assets/economy`, `docs/ECONOMY.md` | Points, caps, catalog, gacha, quests, balance                                        |
| `tracker-engineer`  | tracker code, `docs/PRIVACY.md`                         | Foreground-app + idle sampling, sessions, aggregation, privacy controls              |
| `qa-tester`         | `tests/`, manual checklists                             | Writing/hardening tests, Electron smoke tests, release sign-off                    |
| `perf-guardian`     | measurement + budget in `docs/ARCHITECTURE.md`          | After any change to the tick loop, windows, IPC rate, bundle size; before a release  |

Possible later: `release-engineer` (signing, CI releases), `social-engineer` (Friends relay and
protocol).

**Hand-offs:** artist → sprite-engineer → ui-engineer (previews); behavior-designer →
desktop-shell (movement APIs); economy-designer → ui-engineer (screens); tracker-engineer →
ui-engineer. Anything touching the tick loop, windows or IPC rate → `perf-guardian` before done.
`qa-tester` signs off a release; `perf-guardian` can block it.

## Definition of done

1. `npm run check` is green.
2. If the tick loop, windows, IPC rate or bundle size changed: re-measured against the budget and
   the numbers updated in `docs/ARCHITECTURE.md`.
3. New/changed art passes the ART_BIBLE checklist and `npm run bake`.
4. Economy changes update `docs/ECONOMY.md` and `economy.json`, with tests.
5. Docs updated where behavior changed: a line in CHANGELOG.md "Unreleased", and anything not
   checked by a human in docs/ROADMAP.md "Not verified yet". Tell the user what was _not_
   verified (e.g. "not checked visually"), don't imply it was.
