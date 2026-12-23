<div align="center">

<img src="docs/media/duck-show.svg" alt="The DesktopBuddy duck idles, walks, quacks, gets petted, eats bread and smokes a cigar" width="544">

# DesktopBuddy

**A 16-bit pixel duck that lives on your taskbar.** The programmer's rubber duck: pet it, feed it,
throw it, dress it up. Free and open source, with no paywalls.

[![License: MIT](https://img.shields.io/badge/license-MIT-f7d84a?style=flat-square)](LICENSE)
[![Art: CC BY 4.0](https://img.shields.io/badge/art-CC%20BY%204.0-f2872b?style=flat-square)](LICENSE)
![Windows 11](https://img.shields.io/badge/Windows-11-0078d4?style=flat-square&logo=windows11&logoColor=white)
![Linux](https://img.shields.io/badge/Linux-deb%20·%20rpm%20·%20AppImage-e95420?style=flat-square&logo=linux&logoColor=white)
[![Latest release](https://img.shields.io/github/v/release/Double-bited-Hamburger/DesktopBuddy?style=flat-square&color=f2872b&label=release)](https://github.com/Double-bited-Hamburger/DesktopBuddy/releases/latest)
![Electron](https://img.shields.io/badge/Electron-45-47848f?style=flat-square&logo=electron&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Preact](https://img.shields.io/badge/Preact-panels-673ab8?style=flat-square&logo=preact&logoColor=white)
<br>
![No telemetry](https://img.shields.io/badge/telemetry-none-8ccaa6?style=flat-square)
![No paywalls](https://img.shields.io/badge/paywalls-none-8ccaa6?style=flat-square)
![Tested with Vitest](https://img.shields.io/badge/tested%20with-Vitest-8ccaa6?style=flat-square&logo=vitest&logoColor=white)
[![Last commit](https://img.shields.io/github/last-commit/Double-bited-Hamburger/DesktopBuddy?style=flat-square&color=b8732e)](https://github.com/Double-bited-Hamburger/DesktopBuddy/commits/main)

### [⬇️ Download for Windows](https://github.com/Double-bited-Hamburger/DesktopBuddy/releases/latest/download/DesktopBuddy-Setup.exe) · [🐧 Linux](#-linux)

<sub>Windows 10 / 11, 64-bit · one click, no admin needed · Linux: Ubuntu, Fedora & more (.deb, .rpm, AppImage) · [all releases](https://github.com/Double-bited-Hamburger/DesktopBuddy/releases)</sub>

[Install](#-install) · [What it does](#-what-it-does) · [How it works](#-how-it-works) ·
[Add a hat](#-add-a-hat-in-5-minutes) · [What's new](#-whats-new)

</div>

---

## 🦆 What it does

| You…                                   | The duck…                                  |     Points |
| -------------------------------------- | ------------------------------------------ | ---------: |
| leave it alone                         | idles, blinks, walks the taskbar, naps     |          — |
| **click** it                           | quacks, with a speech bubble               |     **+1** |
| **stroke** it (mouse back and forth)   | closes its eyes happily, a heart pops up   |     **+2** |
| **throw** it (drag fast, let go)       | flies, bounces off the screen edges (in the rain it opens an umbrella and floats down) | **+3** per wall hit |
| drop it from high up                   | lands on its bottom and sees stars ✨      |          — |
| **feed** it bread, seeds 🌱, coffee ☕, a QUACK can or a cigar 🚬 | runs/flies to where you drop it, pecks it up; coffee gives it a foam moustache, QUACK sends it zooming, then a sugar crash |     **+3** |
| throw it the **ball** 🏐             | chases it and headbutts it along the taskbar | **+2** a kick |
| buy a **Rocket Boost** 🚀 (Shop)      | stares at you in shock, blasts off, explodes, bounces round the screen, then floats down in sunglasses | spend 200, **+3** per hit |
| let out **mini friends** (up to 2)     | tiny ducks that walk (or fly, the ghost) beside yours | playing pays up to **×1.9** |
| finish **quests** (3 a day + 4 a week) | —                                          | **+30…350** |
| grow your **bond** (Journey)           | levels, 30+ achievements, album sets, a stamp card, eggs that hatch into minis | rewards, tricks, exclusive items |
| open **gifts** in the Shop             | new skins, hats, glasses, neckwear (odds shown, pity) | spend 140 / 460 / 1400 |
| open the **Wardrobe** (panel)          | wears what you've found, live              |          — |
| go to **Play** (panel, or right-click the duck) | fishes on the taskbar (hit **Catch this mf!** when the bobber dips), chases a laser, plays keepy-uppy, jams on a pentatonic scale | fishing up to **+120** a day |
| hand it a **note** or an **outfit preset** | holds your reminder in its beak; Auto-Dress picks a night and a rain outfit | — |
| run a **focus session** (15/25/50 min, or Pomodoro with breaks) | keeps time while you work, naps on your breaks | **+3/min** |
| type a **city** (Settings, optional)   | Home shows a 7-day forecast; the duck tells you when rain is coming | — |
| turn on **Friends** (optional)         | see friends' ducks live (at the PC, focusing, ♪ music), wave, write, and have a friend's duck visit your taskbar. End-to-end encrypted, off by default | — |

<div align="center">
<img src="docs/media/wardrobe.svg" alt="Every duck skin, hat, pair of glasses and mini friend in the game" width="720">
<br><sub>59 skins · 38 hats · 15 glasses · 13 neckwear · 7 back items · 12 mini friends, all original pixel art, all earnable in play</sub>
</div>

Every source has a **cooldown and a daily cap**, so mashing an auto-clicker gets you nowhere:

```mermaid
pie showData title Most points a day from each source
    "click (1 pt, 0.25 s cooldown)" : 150
    "pet (2 pts, 0.7 s cooldown)" : 250
    "wall hits (3 pts each)" : 200
    "snacks (3 pts each)" : 200
    "ball (2 pts a kick)" : 200
```

## 🚀 Install

### 🪟 Windows

Download
[DesktopBuddy-Setup.exe](https://github.com/Double-bited-Hamburger/DesktopBuddy/releases/latest/download/DesktopBuddy-Setup.exe)
and double-click it. That's it: it installs for your user only (no admin password), puts the duck
on your taskbar, and adds a Start menu + desktop icon. Nothing to type, no Node, no npm.

- Windows may say "Windows protected your PC" because the app isn't signed yet: click
  **More info → Run anyway**. Some school or work PCs block unsigned apps completely.
- **Updating:** Settings → Updates → **Check**, then **Download** and **Restart and update**
  (from 0.3.0 on). Your points and items are kept, and backed up first.
- **Uninstall** from Windows Settings → Apps. Your points stay unless you erase them in the
  duck's Settings first.
- Windows 7 / 8 aren't supported: Electron, which the app is built on, needs Windows 10 or newer.

### 🐧 Linux

> Every release since 0.5.0 comes for Linux too, and the links below always get the **newest**
> version. Built and checked on GitHub's Ubuntu machines, not yet tried on many real desktops: if
> something looks wrong, please
> [open an issue](https://github.com/Double-bited-Hamburger/DesktopBuddy/issues).

Pick the file for your distro. All of them are 64-bit (x86_64 / amd64).

#### Ubuntu, Debian, Linux Mint, Pop!_OS (`.deb`)

```bash
wget https://github.com/Double-bited-Hamburger/DesktopBuddy/releases/latest/download/desktopbuddy_amd64.deb
sudo apt install ./desktopbuddy_amd64.deb
```

Then open **DesktopBuddy** from your app menu (or run `desktopbuddy` in a terminal).
Uninstall: `sudo apt remove desktopbuddy`.

#### Fedora, RHEL, openSUSE (`.rpm`)

```bash
wget https://github.com/Double-bited-Hamburger/DesktopBuddy/releases/latest/download/desktopbuddy.x86_64.rpm
sudo dnf install ./desktopbuddy.x86_64.rpm
```

(openSUSE: `sudo zypper install ./desktopbuddy.x86_64.rpm`.) Then open **DesktopBuddy** from
your app menu (or run `desktopbuddy`). Uninstall: `sudo dnf remove desktopbuddy`.

#### Any other distro (`AppImage`, nothing to install)

```bash
wget https://github.com/Double-bited-Hamburger/DesktopBuddy/releases/latest/download/DesktopBuddy.AppImage
chmod +x DesktopBuddy.AppImage
./DesktopBuddy.AppImage
```

AppImages need FUSE 2: `sudo apt install libfuse2t64` (Ubuntu 24.04+), `sudo dnf install
fuse-libs` (Fedora), `sudo pacman -S fuse2` (Arch). On **Ubuntu 24.04 and newer use the .deb**
instead: Ubuntu's AppArmor stops AppImages of Electron apps from starting their sandbox.

#### Good to know on Linux

- **The tray icon** (Feed, Talk to the duck, Quit…): Ubuntu, KDE, Cinnamon and XFCE show it.
  **Fedora's GNOME hides tray icons**: install the *AppIndicator and KStatusNotifierItem
  Support* extension (`sudo dnf install gnome-shell-extension-appindicator`, then log out and
  back in), or just **right-click the duck** for the panel: everything is in there too.
- **Wayland** (the default on Fedora and Ubuntu) is fine: the duck runs through XWayland, which
  GNOME and KDE include. It needs a compositing desktop (GNOME, KDE, Cinnamon, XFCE with
  compositing on) to be see-through.
- **Start at login:** Settings → Startup → *Start when I log in* (writes
  `~/.config/autostart/desktopbuddy.desktop`).
- **Your saves** live in `~/.config/desktop-buddy/data`. Uninstalling never deletes them.
- **Updating** (e.g. from 0.5.0): run the same two commands again: `wget` gets the newest file,
  and `apt install` / `dnf install` puts it over the old one. Your points and items are kept.
  Settings → Updates → **Check** can also do it (it asks for your password), but that hasn't
  been tried on a real Linux PC yet.
- **Not on Linux yet:** app names in the opt-in activity tracking (Today/Stats count active and
  idle time only).

### 🛠️ Build it from source (to change the code)

```bash
git clone https://github.com/Double-bited-Hamburger/DesktopBuddy.git
cd DesktopBuddy && npm install
npm run dev
```

Needs **Node 24+** and npm (no pnpm/yarn). Works on Windows 10/11 and Linux; macOS later.

On Linux:

- **On a Wayland desktop** (Fedora, Ubuntu…) start it with `npm run dev:x11` instead, so the
  duck runs on XWayland and can place its windows.
- **"Error: Electron uninstall"** when starting `npm run dev`: Electron's own download, which
  `npm install` normally does, didn't happen (a blocked download, `--ignore-scripts`, or a
  `node_modules` copied from another PC). Fetch it with `node node_modules/electron/install.js`,
  or start clean with `rm -rf node_modules && npm install`.
- **"The SUID sandbox helper binary was found, but is not configured correctly"** (Ubuntu
  24.04+): give the dev copy of Electron its sandbox helper once:

  ```bash
  sudo chown root node_modules/electron/dist/chrome-sandbox
  sudo chmod 4755 node_modules/electron/dist/chrome-sandbox
  ```
- `npm run dist:linux` builds the AppImage, .deb and .rpm into `release/` (the .rpm needs the
  `rpm` package: `sudo apt install rpm` on Ubuntu). GitHub does the same on every push
  (`.github/workflows/linux.yml`). More in [docs/LINUX.md](docs/LINUX.md).
- `npm install` prints a few **"npm warn deprecated"** lines (rimraf, glob, inflight, boolean,
  lodash.isequal). They're harmless: they come from inside the packaging tools and the updater,
  not from DesktopBuddy itself, and go away when those tools update.

Right-click the duck for the panel · tray icon for **Feed bread**, **Give a cigar**, **Points pill** and **Quit**.

## 🧠 How it works

```mermaid
flowchart LR
    D["🦆 duck page<br/>canvas · sandboxed"] -- "walk · click · pet · ate" --> M
    P["🎒 panel<br/>Preact · on demand"] -- "equip · feed" --> M
    M{{"⚙️ main process<br/>moves the window<br/>checks every sender<br/>applies caps"}} -- "points" --> L["💰 points pill<br/>optional"]
    M --> S[("💾 settings.json<br/>ledger.json")]
    C["🧩 src/core<br/>pure TypeScript<br/>behavior · physics<br/>sprites · economy"] -. "used by" .-> D
    C -. "used by" .-> M
```

- **The duck page only asks.** Main checks _which window_ sent each message and applies the
  caps, so a page can never mint points or move another window.
- **The game is pure TypeScript.** Behavior, physics, sprites and economy live in `src/core`,
  free of Electron and the DOM, and are deterministic in tests.
- **Cheap on CPU.** There is no frame loop: the duck wakes only when its picture changes. Main owns
  all window movement, and the panel exists only while it's open.

<details>
<summary><b>The duck's moods</b> (state machine)</summary>

```mermaid
stateDiagram-v2
    direction LR
    [*] --> idle
    idle --> walk: 55%
    idle --> sleep: 15%
    idle --> quack: 5%
    walk --> idle
    sleep --> idle
    idle --> quack: click
    idle --> happy: pet
    idle --> run: snack dropped
    run --> eat: bread caught
    run --> smoke: cigar caught
    idle --> ouch: hard landing
    quack --> idle
    happy --> idle
    eat --> idle: +3 play
    smoke --> idle: +3 play
    ouch --> idle
```

</details>

<details>
<summary><b>Project layout</b></summary>

```
src/core/       pure TS: sprites, animation, behavior, physics, economy, i18n
src/main/       Electron: every window, tray, IPC (checks each sender), file storage, points
src/preload/    the only bridge: window.buddy
src/renderer/   duck/ (canvas) · panel/ (Preact) · small on-demand pages (bubble, reel, snack…)
assets/src/     .pxl pixel art (text files, one char per pixel)
assets/economy/ economy.json (points, caps) · catalog.json (items)
relay/          the optional Friends relay (Cloudflare Worker, self-hostable)
```

</details>

## 🎩 Add a hat in 5 minutes

Sprites are **plain text**, so art changes are readable in a pull request:

```text
name: my-hat          ← assets/src/hats/my-hat.pxl
size: 14x6
anchor: head 7 5      ← this point sits on the duck's head
palette:
  K #2a1f2d
  G #3f8f4a
  L #6fbf7a
@frame my-hat
....KKKKKK....
...KGLLGGGK...
...KGLGGGGK...
..KGGGGGGGGK..
.KKKKKKKKKKKK.
..............
```

`npm run bake` checks the art rules (≤ 16 colors, no anti-aliasing), then add it to
`assets/economy/catalog.json` and the item name to `assets/i18n/*.json`. Full guide:
[CONTRIBUTING.md](CONTRIBUTING.md#add-a-hat-or-a-face-or-a-toy).

## ✨ What's new

**1.2 "Cozy & Playful"**: 35 new things to wear and a back slot, 15 new moments (loafing,
zoomies, a blanket nap…), the **Play Pond** with fishing, a laser chase, keepy-uppy and the Quack
Jam, a sticky note, outfit presets with Auto-Dress, and gentle water and stretch nudges.

**1.2.1 (bug fixes):** fishing really catches fish now, with a **Catch this mf!** button over
the duck, a tidier Play Pond and Bag, and a quit that always finishes on Linux.

**1.2.5 — Christmas update 🎄:** in December the duck sips hot chocolate, walks a trail into
fallen snow along the taskbar, rolls snowballs into little snowmen, sings public-domain carols
(words and all) and starts snowball fights with your cursor. Plus 7 Christmas items, hats that no
longer cover the eye, and a laser dot you can always see.

**1.2.6 — New Year update 🎆:** on New Year's Eve the duck counts down to midnight, cheers the
new year in with fireworks and sings Auld Lang Syne. Fireworks are in the Play menu on 31 December
and 1 January, and Home shows your year with the duck. Plus 4 New Year items.

**1.2.7:** the taskbar snow sits at the right height on every screen, and the duck needs less
memory, most of all with minis out or two monitors.

**1.2.8:** no more white boxes behind the snow and the minis (a 1.2.7 bug), and the weather keeps
updating after a restart.

**1.3.0 — A livelier duck 🦆:** it bobs its head, hops round, rests on one foot, dabbles, flaps and
sleeps with its beak tucked in. A new look with our own pixel font and skins with real patterns,
speech bubbles that go with the duck, and friends' messages that wait until you've seen them.

Every release: [CHANGELOG.md](CHANGELOG.md) · what's next and what still needs testing:
[docs/ROADMAP.md](docs/ROADMAP.md).

## 🧰 Commands

| Command             | What it does                                        |
| ------------------- | --------------------------------------------------- |
| `npm run dev`       | bake sprites, run with hot reload                   |
| `npm run check`     | typecheck + lint + tests (run before a PR)          |
| `npm run build`     | production bundles (`npm run preview` runs them)    |
| `npm run bake`      | `.pxl` → PNG sheets, validates the art rules        |
| `npm run readme-art`| regenerates the pictures in this README from `.pxl` |
| `npm run dist`      | Windows installer → `release/DesktopBuddy-Setup-*.exe` (Start menu + desktop icon) |
| `npm run dist:linux`| on Linux: AppImage, .deb and .rpm → `release/` |

The installer isn't signed yet, so Windows SmartScreen asks once: **More info → Run anyway**.
CI builds the Linux packages on every push (`.github/workflows/linux.yml`); see
[docs/LINUX.md](docs/LINUX.md).

## 🤝 Principles

🎨 **Original art only**: inspired by other desktop pets, copying none of them ·
🔒 **Private**: no telemetry, no network unless you ask (updates, weather, Friends), focus tracking opt-in and local ·
🎁 **Fair**: no real money, no paywalls, odds always shown ·
🪶 **Light**: one small window at rest

[Architecture](docs/ARCHITECTURE.md) · [Art bible](docs/ART_BIBLE.md) · [Economy](docs/ECONOMY.md) ·
[Privacy](docs/PRIVACY.md) · [Friends](docs/FRIENDS.md) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [CLAUDE.md](CLAUDE.md) (rules for
AI-assisted development)

<div align="center"><sub>Code <a href="LICENSE">MIT</a> · art and audio CC BY 4.0 · made with 🍞 for ducks</sub></div>
