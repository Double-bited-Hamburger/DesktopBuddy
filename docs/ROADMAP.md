# Roadmap

What has shipped is in [CHANGELOG.md](../CHANGELOG.md). This page is what comes next, and what
hasn't been checked by a human yet. The old step-by-step build log (up to 1.2.0) lives in git
history: `git show v1.2.0:docs/ROADMAP.md`.

## Next

- **Player feedback first:** issues from Windows and Linux players decide what comes next.
- **Friends between two real PCs** (only tried against a local relay so far).
- **Walking under 3% CPU again** (last quick check: 3.13%; ~4% on snow), with fewer redraws while
  walking. Idle with snow sits around 1%: measure it alone on a quiet PC.
- **One window for a pile of bread or seeds** instead of one per snack (asked to wait).
- **Code-signing** for Windows, so SmartScreen stops asking (the owner's call: it costs money).
- **A README trailer** (a short GIF of the duck).

## Not verified yet

Each release was tested with `npm run check`, the smoke check and a dev build on a throwaway data
folder. These still need a person, a real mouse, ears or another machine:

- **Unreleased (new panel layout):** seen in a dev build on Windows, driven over CDP (English light,
  Italian dark). Not yet: any real user trying it; a real mouse on the tabs, Feed, the ball and
  bubbles from Play; the Friends screen with friends; Stats and Focus with tracking on; a waiting
  quest or reward card; the year recap card in the new Home; other DPI scales; Linux.
- **Unreleased (new look and redrawn art):** seen in a dev build on Windows with every item
  unlocked in a test save. Not yet seen: the new accessories, ducklings, sofa, armchair, notes and
  "zzz" moving on the desktop; skin patterns through every pose; the break sign's and talk
  notebook's new fonts; the day pond (it was December) in the app; the pixel font at 125% display
  scale (it may look slightly uneven there); the new icon in an installed build.
- **Unreleased (coming back to the front):** a test duck pushed behind every window on purpose came
  back. The state Windows itself caused on the owner's PC can't be recreated, so that exact case is
  unproven; nor is it tried with a fullscreen app on the other screen.
- **1.2.8 (white boxes):** checked on Windows over many starts with snow and two minis, plus the
  points pill, talk notebook, bubble, break sign and fireworks, and after a page crash. Not yet:
  snacks, soap bubbles, fishing, the snowball fight and a visiting friend by eye; Linux.
- **1.2.7 (snow on two screens):** seen on the owner's desk (a 100% monitor and a 150% laptop
  screen, both taskbars at the bottom), with a test duck walking from one to the other. Not yet:
  stacked screens, a taskbar that hides itself, plugging a monitor in or out while it snows, the
  laser dot and a snowman click on the second screen with a real mouse, Linux.
- **1.2.7 (one process for every page):** checked on Windows with built copies: all pages in
  one process, and that process crashed on purpose with the panel and notebook, the fireworks, the
  break sign, the fishing button and a snowball fight open (a visiting friend only in a unit test).
  Not yet: updating an installed copy from 1.2.6, Linux beyond the CI start-up test, hours of real
  use. Known cost: text being typed in the
  notebook or the panel is lost if any page crashes.
- **1.2.6 (New Year):** tested by `npm run check` and a dev build with
  `BUDDY_NEWYEAR=1` (countdown 15 s after start). Not yet: a real midnight on 31 December (the
  timer waiting all evening, a PC that slept through it); the fireworks and Auld Lang Syne by ear;
  the fireworks window on a second monitor, at other DPI scales, near the top of the screen and on
  Linux (click-through); the 4 new items at 3× on a real desktop; the recap card with a real
  year of history and in Italian. Perf: a quick RAM run peaks at 164 MB during the show, over the
  140 MB budget (docs/ARCHITECTURE.md); CPU not measured.
- **1.2.5 (Christmas):** seen in a dev build over CDP only (snow strip and trail, a snowman being
  built, a carol bubble, a laser pounce). Not yet: the laser dot following a real moving cursor;
  the snowball fight (only reachable from the native menus); clicking a snowman; the carols and
  the cocoa by ear; the new items and redrawn hats at 3× on a real desktop; the two Settings
  switches by hand; the snow strip on Linux (click-through). Perf: the snow strip is one more always-open window in December: ~20 MB (app
  117 MB, quick check); its CPU has not been measured.
- **1.2.x:** the 35 new items and 15 new moments at 3× on a real desktop; every new sound by ear;
  fishing (and its catch button), the laser, keepy-uppy and the hover bubbles with a real mouse;
  the right-click menu and the tray's Play submenu by hand; edge-peek on real monitors; app-aware
  props and the music head-bob with real apps; care nudges after 45 min; Auto-Dress at night and
  in real rain; leapfrog happening on its own. Perf: only a quick check (idle 1.93%, sleep
  0.76%, 98–100 MB); a quiet baseline run is owed.
- **Issue #5 (Ubuntu, quit then won't start):** the quit is hardened, but it hasn't been tried on
  Ubuntu. The reporter's log (`~/.config/desktop-buddy/logs/buddy.log`) would say what hung.
- **1.1.x:** tricks, the flower and the soap bubbles on a real screen; the tray Tricks submenu.
- **Linux:** the packages on real desktops beyond one Fedora 44 KDE tester; the AppImage restart
  onto X11; Settings → Updates on Linux; app names in activity tracking (Windows only for now).
- **Installers:** installing over an older version from the installer UI; code-signing (none).
- **Battery:** whether the duck wakes the laptop's discrete GPU when unplugged.

## Maybe later

- **Website blocking:** needs a hosts-file edit or a browser extension; a separate design and an
  explicit opt-in (it changes system settings).
- **Sitting on other apps' title bars:** needs native window enumeration.
- **macOS:** the `PlatformAdapter` seam exists; transparency and always-on-top differ.
- **A Tauri shell:** only if Electron ever can't meet the CPU/RAM budget.
