# Privacy

DesktopBuddy is local-first. The principles are fixed; the exact list of stored fields is filled in
as each feature lands.

## Today

- **No telemetry**, analytics or crash reporting. The only network access is **checking for
  updates**: when you press "Check for updates" (Settings → Updates), or at startup and once a
  day if you turn on "Check for updates at startup and once a day" (off by default; since 0.8.0
  the duck asks you once, in a bubble, whether to turn it on: "No thanks" keeps it off and it
  never asks again), the app asks GitHub for the newest release's
  `latest.yml` (a version number and a file hash). Downloading the update only happens when you
  click Download. GitHub sees an ordinary web request (your IP address and the app's user agent);
  nothing about you or your duck is sent.
- **Weather is off by default.** Only if you type a city in Settings → Weather, the app asks
  Open-Meteo (open-meteo.com, free, no account) where that city is, once, and then the current
  weather for its position rounded to about 1 km, once an hour (since 0.8.0 the same single
  request also brings the next 12 hours and 7 days, for the Home forecast and the rain alerts:
  still one request an hour). Open-Meteo sees the city name,
  that rough position, your IP address and the app's user agent; nothing else. Clearing the
  field stops the requests and forgets the place.
- **Home and Statistics (0.9.0)** only read what is already kept: the points history and the
  activity day files. Home's "last points" list lives in memory and is gone when the app quits.
  Settings remembers which groups were left open in the panel's browser storage (on this PC).
- **Fullscreen check** (0.8.0, Windows): every 2 s the app asks Windows whether a fullscreen app
  is up (`SHQueryUserNotificationState`), and only then reads that window's rectangle and its
  **process name** (`chrome`, a game's exe name…) to decide whether the duck lies flat (a video)
  or leaves the screen (a game). Nothing is stored or sent; window titles are never read.
- **Calls** (Windows, "Stay quiet during calls", on by default): while a friend's message waits,
  and before the duck says something by itself, the app reads what Windows notes for its own
  microphone icon (registry, `CapabilityAccessManager\\ConsentStore\\microphone`): only
  **whether any app is using the microphone**. Which app is not kept, logged or sent, and no audio
  is touched.
- **Stretch reminder** (only while activity tracking is on): looks at today's recorded app names to
  see how long you have been in one app. Nothing extra is recorded or sent.
- **Staying in front** (Windows): the same look checks whether ordinary windows ended up in front of
  the duck. It reads only whether a window is visible and always on top, never which app it is.
- **Talk to the duck** (rubber-duck mode) saves and sends nothing: what you type stays in that
  little window and is gone when it closes. The rest of the app only hears that a key was pressed
  or a line finished, so the duck can scribble and nod.
- **Activity tracking is off by default.** The Today screen explains exactly what is recorded and
  records nothing until the user presses "Yes, track my day". It can be turned off any time.
- **What tracking reads while on:** every 5 s, the seconds since the last keyboard/mouse input
  (Electron `powerMonitor.getSystemIdleTime`, which reports a number, not the input itself).
  On Windows it also reads the **foreground app's process name** (e.g. `Code`) through five Win32
  calls (`src/main/foreground-windows.ts`: foreground window → its process id → the process's
  image path, of which only the file name is kept). **Window titles are never read.** Elevated or
  protected apps refuse the query; their minutes are recorded without a name. Where app names are
  unavailable (other OSes, or the native library fails to load) only active/idle is recorded,
  and the UI says so.
- Samples are not stored. Each minute becomes one bucket: active or idle, plus the most-seen app
  name (when available). Apps on the ignore list are never written.
- **Focus sessions** the user finishes are recorded (start minute, length, and the optional
  "what are you working on" label the user typed) even with tracking off, because the user
  started them on purpose. They pay points and count for quests. A running session or Pomodoro
  cycle is kept in `focus-state` so a restart picks it up. Labels stay on this PC, are in the
  export, and go with "Erase all activity" (which also stops a running session).
- **Erase:** "Erase all activity" deletes every `activity-*` file (two clicks). **Export:** the
  user picks a file in a save dialog and gets every stored day as JSON; nothing is written
  anywhere else.
- **Everything else (Settings > Danger zone):** "Export everything" saves every save file
  (settings, points history, items, quests, activity) as one JSON file the user picks. "Erase
  everything" (two clicks) deletes every save file and restarts the app as new (in dev it just quits).
- **Log file (1.0.0):** `<userData>/logs/buddy.log` (Windows:
  `%APPDATA%\desktop-buddy\logs\buddy.log`), at most ~256 KB plus one older copy
  (`buddy.log.1`). It stays on this PC and is never sent anywhere. **What is in it:** the app
  version and OS, start and quit, errors with their stack (your home folder is written as `~`),
  a page or helper process that crashed and whether it was restarted, and the *name* of a save
  file that could not be read or came from a newer version. **What is never in it:** window
  titles, process/app names, anything typed (talk box, focus labels), the weather city or place
  (a failed weather check logs only the kind of error), your name or the duck's, and points or
  their history. "Erase everything" deletes the log too.
- **Sounds** are generated in code (WebAudio oscillators); no microphone, no audio files.
- Stored on disk, in `<userData>/data/` (Windows: `%APPDATA%\desktop-buddy\data\`).

## Break buddy (opt-in)

- Off until turned on in Settings → Breaks. It reads only the system idle time (seconds since the
  last input, the same number as Today) and asks Windows whether something fullscreen is on
  (`SHQueryUserNotificationState`: a yes/no state, nothing about which app).
- Nothing is stored: the minutes at the PC live in memory and start over on every break or restart.

## Principles for new features

1. **Opt-in.** Activity tracking (Today/Stats) is off until the user turns it on after a
   plain-language explanation of exactly what is recorded.
2. **Local only.** Tracking data never leaves the machine.
3. **Minimal.** Record the **process/app name** and active/idle state in **minute buckets** — not
   window titles, page titles, URLs, keystrokes or screenshots. (Titles can contain secrets.)
4. **User control.** Editable ignore list; editable focus/distraction categories; pause any time;
   one-click **erase all activity** (and erase everything) in Settings → Danger zone; export as
   JSON.
5. **Friends (1.0.0)** is opt-in and off by default: no socket at all until the user turns it on
   and joins a group. It uses a **self-hostable** relay (a Cloudflare Worker or `npm run
   relay:dev`). Everything is **end-to-end encrypted** (AES-256-GCM, key from the invite code);
   the relay sees a room id, a random member id, scrambled bytes and, like any server, IP
   addresses. Only what the user switches on is sent: the duck's name and outfit, at the PC or
   away, focusing, listening to music, the song title (**off by default**; from Windows'
   "now playing" list, music only, never videos, every 30 s while connected; see FRIENDS.md) and messages (80 characters),
   and "I read it" for a message you clicked (on by default, its own switch).
   Never sent: app names, other window titles, points, items, tracking data. See
   [FRIENDS.md](FRIENDS.md).
6. **No dark data.** Every stored field is listed here; a change to what is stored updates this
   file in the same change.

## Stored data (kept up to date)

| Key                   | Contents                                                             | Since   |
| --------------------- | -------------------------------------------------------------------- | ------- |
| `settings`            | scale, language, volume, points-pill toggle, theme, duck switches (wander/naps/chatter/fidget), loadout (skin/hat/face), `names` (the duck's name and yours, both optional, empty by default), `welcomeBack`, `weatherCity` (empty = weather off), `weatherAlerts`, `fullscreen` (video/games choice), `companions` (the minis out), `updates` (`autoCheck`, `asked`, `announced`: the last version the duck told you about); `tracking`: enabled, ignore list (lowercase process names), the user's app categories | 0.2.0   |
| `weather`             | the city typed, where it is (name, country, position rounded to ~1 km), the last weather kind and when it was checked, the latest forecast (12 hours, 7 days) and when the duck last warned about rain; emptied when the city is cleared | 0.4.0 / 0.8.0 |
| `inbox`               | friends' messages and waves: sender id and name, text, when, seen or not; and today's you sent, with who saw them. Read and sent ones go after that day; leaving the group, or muting a friend (their unread), removes them | unreleased |
| `smoke-bar`           | how full the cigar smoke bar is and when it last changed              | 0.6.1   |
| `ledger`              | points history `{ts, source, delta}`                                 | 0.2.0 |
| `inventory`           | owned item ids, opens-without-a-hit per gift box, last free-gift time | 0.2.0 |
| `quests`              | progress per active quest: period, count, claimed                    | 0.2.0 |
| `activity-YYYY-MM-DD` | `day`; `apps` (process names seen, empty while app names are off); `minutes` as `[minute of day, app index or -1, active 1/0]`; `sessions` as `[start minute, length]` | 0.2.0 |
| `*-backup-<time>`     | a copy of a save file that failed validation, kept instead of deleted (since 1.0.0 `settings` too, and a file that isn't valid JSON is copied byte for byte) | 0.2.0 |
| `logs/buddy.log` (+ `.1`) | app lifecycle and errors only, see "Log file" above (next to `data/`, not in it) | 1.0.0 |

### Friends (settings.json, `friends`)

- `enabled`, `relay` (address), `invite` (the group's invite code, which holds its secret: kept on
  this PC only), `member` (this PC's random id in the group), `share` (the switches), `muted`
  (member ids whose messages are hidden). Friends' statuses are kept in memory only, never written to disk; their messages are
  in `inbox` (above). While a friend is offline, the relay keeps your message to them, encrypted,
  until their app gets it (7 days at most). "Leave" asks the relay to forget this PC's last status
  and any waiting messages, both ways.
