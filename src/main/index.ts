import { join } from 'node:path'
import type { Rectangle, Tray } from 'electron'
import { app, BrowserWindow, dialog, powerMonitor, screen } from 'electron'
import catalogJson from '../../assets/economy/catalog.json'
import economyJson from '../../assets/economy/economy.json'
import en from '../../assets/i18n/en.json'
import it from '../../assets/i18n/it.json'
import type { BehaviorState } from '../core/behavior/machine'
import { BEHAVIOR_STATES } from '../core/behavior/machine'
import { isCocoaSeason, partOfDay } from '../core/care/day'
import { FIRST_RUN_TIPS, FIRST_TIP_DELAY_MS, languageFromLocales } from '../core/care/first-run'
import { leapfrogClose, mayLeapfrog } from '../core/care/friend'
import type { FullscreenMode } from '../core/care/fullscreen'
import {
  BUSY_STATES,
  type Cover,
  coversScreen,
  fullscreenMode,
  nextCover,
} from '../core/care/fullscreen'
import {
  EMPTY_HUNGER,
  fedAt,
  hungerAt,
  hungerLine,
  loadHunger,
  saidAt,
  saveHunger,
  shouldSayHungry,
} from '../core/care/hunger'
import { Initiative, stretchDue } from '../core/care/livelier'
import { isRainy, needsUmbrella } from '../core/care/weather'
import { shouldWelcome, welcomeLine } from '../core/care/welcome'
import {
  equipItem,
  FRIEND_ITEM,
  findItemById,
  parseCatalog,
  UMBRELLA_HAT,
} from '../core/catalog/catalog'
import { savedPresets } from '../core/catalog/presets'
import { activeTimePointsDue } from '../core/economy/active-time'
import {
  companionBonus,
  companionMultiplier,
  toggleCompanion,
  validCompanions,
} from '../core/economy/companions'
import { checkEconomy } from '../core/economy/config'
import { capBars, EarnLog, earnedOn, pointsPerDay } from '../core/economy/earn-log'
import type { EarnResult } from '../core/economy/ledger'
import { localDayKey } from '../core/economy/ledger'
import { questFeatures } from '../core/economy/quests'
import { parseEconomy } from '../core/economy/save'
import { recapYear, yearRecap } from '../core/economy/year-recap'
import type { Letter } from '../core/friends/inbox'
import type { Listening } from '../core/friends/music'
import { listeningTo } from '../core/friends/music'
import { isSharedSnack } from '../core/friends/reactions'
import { createTranslator } from '../core/i18n/i18n'
import { pageOfUrl } from '../core/log/log'
import type { Settings } from '../core/settings/settings'
import { loadSettings, SETTINGS_KEY, saveSettings, soundVolume } from '../core/settings/settings'
import { AULD_LANG_SYNE } from '../core/sound/carols'
import { FLOOR_INSET, STAGE_SIZE } from '../core/stage'
import { COMBO_JETPACK, COMBO_PARTY_FROM } from '../core/toys/ball'
import { soapBounds } from '../core/toys/bubbles'
import { loadCoffeeLog, recordCoffee, saveCoffeeLog, tiredToday } from '../core/toys/coffee'
import { dropOffset } from '../core/toys/meal'
import { rocketBurst } from '../core/toys/rocket'
import {
  heavyCough,
  levelAt,
  loadSmokeBar,
  msUntilCigarOk,
  refusesCigar,
  saveSmokeBar,
  smoked,
} from '../core/toys/smoke-bar'
import type { Snack } from '../core/toys/snacks'
import { isSnack } from '../core/toys/snacks'
import { focusCounts, focusPointsDue } from '../core/tracker/focus'
import { ANNOUNCE_TRIES, shouldAskAutoCheck, toAnnounce } from '../core/update/versions'
import type {
  AppConfig,
  BoostResult,
  CareEvent,
  CompanionsView,
  DashboardView,
  DuckLivePrefs,
  PlayEvent,
  PointsEvent,
  SoapResult,
} from '../shared/ipc'
import { IPC } from '../shared/ipc'
import { ActivityControls } from './activity-controls'
import { X11_SWITCH } from './autostart'
import { BallPlay } from './ball-play'
import { BreakBuddy } from './break-buddy'
import { BubbleWindow, HEAD_TOP_PX } from './bubble-window'
import { windowsBusy, windowsFullscreen } from './busy-windows'
import { CarolService } from './carols'
import { showDuckMenu, showMiniMenu, showVisitorMenu } from './duck-menu'
import { DuckWindow, SHAPED } from './duck-window'
import { FileStorage } from './file-storage'
import { FireworksShow } from './fireworks'
import { FloorService } from './floor'
import { windowsForeground } from './foreground-windows'
import { FriendWindow } from './friend-window'
import { FriendsService } from './friends'
import { GardenService } from './garden'
import { windowsInCall } from './in-call'
import { registerIpc } from './ipc'
import { LetterWindow } from './letter-window'
import { LetterDesk } from './letters'
import { eraseLog, initLog, logError, logInfo, logPath, logWarn } from './log'
import { NewYearService } from './new-year'
import { windowsNowPlaying } from './now-playing'
import { PanelWindow } from './panel-window'
import { PillWindow } from './pill-window'
import { PlayService } from './play'
import { PointsService } from './points'
import { ProgressService } from './progress'
import { ProgressionService } from './progression'
import { backUpSavesIfNewVersion, eraseBackups } from './save-backup'
import { SettingsControls } from './settings-controls'
import { SnackPile } from './snack-pile'
import { SnowballFight } from './snowball-fight'
import { SoapPlay } from './soap-play'
import { SoapWindow } from './soap-window'
import { StayOnTop, windowsOnTop } from './stay-on-top'
import { TalkWindow } from './talk-window'
import { TrackerService } from './tracker'
import { createTray } from './tray'
import { TrickControl } from './tricks'
import { UpdateService } from './updates'
import { VisitorWindow } from './visitor-window'
import { WeatherService } from './weather'

// Keep a reference so the tray icon is not garbage collected.
let tray: Tray | undefined

/** No window may navigate away or open new ones: the app never loads remote content. */
function lockDownWebContents(): void {
  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))
    contents.on('will-navigate', (event) => event.preventDefault())
  })
}

/** Dev-only: `BUDDY_BREAK_SECONDS=60,20` makes the break buddy ask after 60 s, for a 20 s break. */
function breakSecondsFromEnv(): readonly [number, number] | undefined {
  if (app.isPackaged) return undefined
  const [work, rest] = (process.env.BUDDY_BREAK_SECONDS ?? '').split(',').map(Number)
  return work && rest && work > 0 && rest > 0 ? [work, rest] : undefined
}

/**
 * `BUDDY_FOCUS_SECONDS=5` makes every focus and break minute last 5 s, for probing Pomodoro
 * cycles in dev. Ignored in packaged builds.
 */
function focusMinuteMsFromEnv(): number | undefined {
  if (app.isPackaged) return undefined
  const seconds = Number(process.env.BUDDY_FOCUS_SECONDS)
  return seconds > 0 ? seconds * 1000 : undefined
}

/** Dev-only: `BUDDY_BUBBLES=20` blows soap bubbles every 20 s (for smoke and perf probes). */
function bubblesEveryMsFromEnv(): number | undefined {
  if (app.isPackaged) return undefined
  const seconds = Number(process.env.BUDDY_BUBBLES)
  return seconds > 0 ? seconds * 1000 : undefined
}

/** `BUDDY_PIN_STATE=walk` keeps the duck walking, etc. Ignored in packaged builds. */
function pinStateFromEnv(): BehaviorState | undefined {
  if (app.isPackaged) return undefined
  const value = process.env.BUDDY_PIN_STATE
  return BEHAVIOR_STATES.find((state) => state === value)
}

/** How often to ask whether the duck is hungry; it only speaks to someone who's there. */
const HUNGER_CHECK_MS = 15 * 60_000
/** How often main looks for a fullscreen app on the duck's screen (a few Win32 calls). */
const FULLSCREEN_CHECK_MS = 2000
/** The one-time "check for updates at startup?" question waits this long after start. */
const ASK_UPDATES_DELAY_MS = 45_000
/** A flower due since the last run blooms a little after start (the duck page is up by then). */
const BLOOM_START_DELAY_MS = 20_000
const HUNGER_IDLE_SECONDS = 60
/** Saving on quit gets this long; then the app exits anyway rather than linger (issue #5). */
const QUIT_DEADLINE_MS = 5000

/** `BUDDY_HUNGER_SECONDS` checks sooner, in dev builds only. */
function hungerCheckMs(): number {
  const seconds = Number(process.env.BUDDY_HUNGER_SECONDS)
  return !app.isPackaged && seconds > 0 ? seconds * 1000 : HUNGER_CHECK_MS
}

/** After an unlock or wake-up, the duck waits this long before saying hello. */
const WELCOME_DELAY_MS = 1500
/** Friends: idle this long and friends see "away". */
const FRIENDS_AWAY_SECONDS = 5 * 60
/** "Hide for 1 hour" in the tray. */
const AWAY_MS = 60 * 60_000

async function start(): Promise<void> {
  await app.whenReady()
  lockDownWebContents()

  const storage = new FileStorage(join(app.getPath('userData'), 'data'))
  // A new version's first run: copy the saves aside before anything reads or migrates them.
  await backUpSavesIfNewVersion(app.getPath('userData'), storage, app.getVersion())
  // A brand-new duck (no settings file yet): speak the OS language and give three tips.
  const firstRun = (await storage.read(SETTINGS_KEY).catch(() => null)) === undefined
  let settings = await loadSettings(storage, Date.now())
  if (firstRun) {
    settings = {
      ...settings,
      language: languageFromLocales([...app.getPreferredSystemLanguages(), app.getLocale()]),
    }
    await saveSettings(storage, settings).catch((error) =>
      logError('Could not save first-run settings', error),
    )
  }
  let t = createTranslator(settings.language, { en, it })
  const catalog = parseCatalog(catalogJson)
  const pinState = pinStateFromEnv()
  const economy = parseEconomy(economyJson)
  checkEconomy(economy, catalog)
  const points = await PointsService.load(storage, economy)
  // Too many coffees yesterday: a sleepy start today. `BUDDY_TIRED=1` forces it in dev builds.
  let coffeeLog = await loadCoffeeLog(storage)
  // A first run starts just fed, so a new duck doesn't begin by asking for food.
  let hunger = (await loadHunger(storage)) ?? fedAt(EMPTY_HUNGER, Date.now())
  const tired =
    tiredToday(coffeeLog, localDayKey(Date.now())) ||
    (!app.isPackaged && process.env.BUDDY_TIRED === '1')
  // Cigars fill the smoke bar, which drains over hours (core/toys/smoke-bar.ts).
  let smokeBar = await loadSmokeBar(storage)
  // A seed left behind after a seed meal grows into a flower (core/toys/garden.ts).
  // `BUDDY_BLOOM=1` makes one flower due right away, in dev builds only (for the smoke test).
  const garden = await GardenService.load(
    storage,
    economy.garden,
    !app.isPackaged && process.env.BUDDY_BLOOM === '1',
  )
  // The duck's speech bubble: welcome back, hunger, focus, and questions with buttons.
  const bubble = new BubbleWindow()
  // Friends' messages wait here until clicked (letters.ts): a card over their visiting duck or
  // yours, or an envelope on your duck at a bad moment.
  const letterWindow: LetterWindow = new LetterWindow(() => letters.closed())
  /** "17:03", or "Tue 17:03", for a message that waited for you; else nothing. */
  const writtenWhen = ({ sent, at }: Letter): string => {
    if (at - sent < 5 * 60_000) return ''
    const written = new Date(sent)
    const otherDay = written.toDateString() !== new Date().toDateString()
    // The clock as the PC shows it (as in the Friends list), the day in the duck's language.
    const time = written.toLocaleTimeString(app.getLocale(), { hour: '2-digit', minute: '2-digit' })
    if (!otherDay) return time
    return `${written.toLocaleDateString(settings.language, { weekday: 'short' })} ${time}`
  }
  /** Whose message the card shows: it stands on their visiting duck, else on yours. */
  let cardFrom = ''
  const cardHead = () => {
    const visiting = visitor.visiting === cardFrom ? visitor.head() : undefined
    const at = duck.window.getBounds()
    return visiting ?? { x: at.x + at.width / 2, y: at.y + HEAD_TOP_PX * settings.scale }
  }
  const showLetter = (letter: Letter, more: number) => {
    if (!bubble.asking) bubble.close()
    cardFrom = letter.from
    letterWindow.show(
      {
        name: [letter.name || t('friends.someone'), writtenWhen(letter)]
          .filter(Boolean)
          .join(' · '),
        text: letter.text ?? t('friends.waved'),
        more: more > 0 ? t('letter.more', { n: more }) : '',
        wave: t('letter.waveBack'),
        reply: t('visitor.reply'),
        ok: t('letter.ok'),
      },
      cardHead(),
    )
  }
  const letters: LetterDesk = await LetterDesk.load({
    storage,
    quiet: () =>
      fullscreen !== 'normal' ||
      busyNow() ||
      breaks.busy ||
      talk.isOpen ||
      tracker.focusing ||
      inCall() ||
      bubble.asking ||
      !duck.window.isVisible() ||
      settings.friends.outOfTheWay ||
      covered(duck.window.getBounds()),
    show: showLetter,
    hide: () => letterWindow.close(),
    envelope: (on) => {
      if (!duck.window.isDestroyed())
        duck.window.webContents.send(IPC.play, { kind: 'mail', on } satisfies PlayEvent)
    },
    wave: () => void waveBack(),
    reply: () => panel.open('friends-reply'),
    seen: (letter) => friendsNet.sendSeen(letter.from, letter.sent),
    changed: () => friendsNet.refresh(),
  })
  /** Set once everything below exists: until then the duck says nothing by itself. */
  let started = false
  // Opt-in weather (main/weather.ts): nothing is sent until a city is typed in Settings.
  let duckReady = false
  const weather = new WeatherService({
    storage,
    city: () => settings.weatherCity,
    language: () => settings.language,
    onKind: (kind) => {
      if (duckReady) duck.window.webContents.send(IPC.weather, kind)
      // Rain may call for the rain outfit (Auto-Dress, 1.2.0). The saved weather can arrive before
      // the rest of startup has run; startup ends with a dressSoon() of its own.
      if (started) dressSoon()
    },
    // "It'll rain in about 5 hours ☂️" [OK], once per rainy spell, when it is a good moment.
    onAlert: (alert) => {
      if (!started || !settings.weatherAlerts || !canTalk()) return false
      const key = `weather.alert.${alert.snow ? 'snow' : 'rain'}${alert.inHours === 1 ? '.one' : ''}`
      bubble.ask(
        t(key, { n: alert.inHours }),
        settings.names.duck,
        duck.window.getBounds(),
        settings.scale,
        [t('bubble.ok')],
        () => undefined,
      )
      return true
    },
  })
  /** Tricks on request and the duck's own (set up once the minis and progression exist). */
  let trickControl: TrickControl | undefined
  /** The Cozy Streak for the duck's config (set once progression is loaded). */
  let progressionRef: ProgressionService | undefined
  const config = (): AppConfig => ({
    scale: settings.scale,
    language: settings.language,
    loadout: settings.loadout,
    points: points.balance,
    volume: soundVolume(settings),
    decemberSnow: settings.snow,
    duck: settings.duck,
    theme: settings.theme,
    tired,
    snow: !app.isPackaged && process.env.BUDDY_SNOW === '1',
    weather: weather.kind,
    shapeClickThrough: SHAPED,
    pinState,
    tricks: trickControl?.playable ?? [],
    note: settings.stickyNote !== null,
    cursorCuriosity: settings.cursorCuriosity,
    cozyDays: progressionRef?.cozyDays ?? 0,
  })

  const duck = new DuckWindow(settings.scale)
  duckReady = true
  void weather.start()
  const panel = new PanelWindow(() => duck.bounds)
  const pill = new PillWindow()
  pill.setVisible(settings.showPointsPill)
  /** Tells every open page about a balance change (`granted` < 0 for spending). */
  // The last few earns, for Home (memory only: the ledger is the record).
  const earnLog = new EarnLog()
  const announce = (source: string, granted: number, capped = false) => {
    if (granted > 0) earnLog.add(Date.now(), source, granted, 'paid')
    const event: PointsEvent = { source, granted, balance: points.balance, capped }
    duck.window.webContents.send(IPC.points, event)
    panel.webContents?.send(IPC.points, event)
    pill.webContents?.send(IPC.points, event)
  }
  const progress = await ProgressService.load(
    storage,
    economy,
    catalog,
    {
      spend: (source, amount) => {
        if (!points.spend(source, amount)) return false
        announce(source, -amount)
        return true
      },
      grant: (source, amount) => {
        points.grant(source, amount)
        announce(source, amount)
      },
    },
    [
      settings.loadout.skin,
      settings.loadout.hat,
      settings.loadout.face,
      settings.loadout.neck,
      settings.loadout.back,
    ].flatMap((id) => (id === null ? [] : [id])),
    // The trick quests are drawn once the duck could have learned a trick (core/economy/quests.ts).
    questFeatures(isSnack, economy.levels, () => points.entries),
  )
  progress.onChange = () => panel.webContents?.send(IPC.storeChanged, progress.view())
  // Economy 2.0's long-term goals (progression.json): bond level, achievements, sets, stamps, eggs.
  const progression = await ProgressionService.load({
    storage,
    economy,
    catalog,
    progress,
    wallet: {
      spend: (source, amount) => {
        if (!points.spend(source, amount)) return false
        announce(source, -amount)
        return true
      },
      grant: (source, amount) => {
        points.grant(source, amount)
        announce(source, amount)
      },
    },
    entries: () => points.entries,
    idleSeconds: () => powerMonitor.getSystemIdleTime(),
    presets: () => savedPresets(settings.outfitPresets),
  })
  progression.onChange = () => {
    const contents = panel.webContents
    if (contents) contents.send(IPC.progressionChanged, progression.view())
  }
  progressionRef = progression
  progress.onCount = (event) => progression.count(event)
  progress.onEgg = () => progression.addEgg()
  // Data safety: anyone who switched the friend on before it became an item keeps it.
  if (settings.friendDuck) progress.grantOwned(FRIEND_ITEM)
  // 0.8.0: the full-size friend became the first mini; one that was out comes out as a mini.
  if (settings.friendDuck && settings.companions.length === 0) {
    settings = { ...settings, companions: [FRIEND_ITEM], friendDuck: false }
    await saveSettings(storage, settings)
  }
  /** The minis out now: owned, no repeats, at most `companions.max`. */
  const companionsOut = () =>
    validCompanions(catalog, economy.companions, settings.companions, progress.ownedSet)
  const companionsView = (): CompanionsView => ({
    out: companionsOut(),
    max: economy.companions.max,
    multiplier: companionMultiplier(catalog, economy.companions, companionsOut()),
    bonus: Object.fromEntries(
      catalog.items
        .filter((item) => item.slot === 'friend')
        .map((item) => [item.id, companionBonus(catalog, economy.companions, item.id)]),
    ),
  })
  /** Dresses your duck in an item the player owns. */
  /** Tells friends about a new outfit or name (set once Friends exists, further down). */
  let friendsNetChanged = () => {}
  const equip = async (slot: unknown, id: unknown) => {
    const before = settings.loadout
    const loadout = equipItem(catalog, before, slot, id, progress.ownedSet)
    if (!loadout) return undefined
    const changed = JSON.stringify(loadout) !== JSON.stringify(before)
    settings = { ...settings, loadout }
    await saveSettings(storage, settings)
    duck.window.webContents.send(IPC.loadout, loadout)
    if (changed) progress.record('equip')
    friendsNetChanged()
    return loadout
  }
  /** Minis multiply what playing with the duck pays (core/economy/companions.ts). */
  const boosted = new Set(economy.companions.boosted)
  const multiplierFor = (source: string) =>
    boosted.has(source) ? companionMultiplier(catalog, economy.companions, companionsOut()) : 1
  const earn = (source: string) => {
    if (source === 'click' || source === 'pet') progress.record(source)
    if (source === 'pet' && companionsOut().length > 0) progress.record('pet-mini')
    if (source === 'pet') play?.cozy() // a pet makes today a cozy day
    const multiplier = multiplierFor(source)
    return paid(source, points.earn(source, multiplier))
  }
  /** Logs and announces what an earn paid; returns the points granted. */
  const paid = (source: string, result: EarnResult): number => {
    if (result.reason === 'cooldown' || result.reason === 'daily-cap')
      earnLog.add(Date.now(), source, 0, result.reason)
    if (result.granted <= 0) return 0
    // Filled today's limit with this one: the duck says MAX (once, since the next pays nothing).
    // Economy 2.0: the minis raise the points, never the cap.
    const cap = economy.sources[source]?.dailyCap ?? Number.POSITIVE_INFINITY
    announce(source, result.granted, points.earnedToday(source) >= cap)
    return result.granted
  }
  /** 1.2.0's toys and keepsakes: set once everything they need exists (further down). */
  let play: PlayService | undefined
  /** 1.2.5: the floor strip on the taskbar (set up with the 1.2.0 toys, below). */
  let floorStrip: FloorService | undefined
  /** 1.2.5: Christmas carols (set up with the floor strip). */
  let carols: CarolService | undefined
  /** 1.2.5: the snowball fight (December). */
  let snowballs: SnowballFight | undefined
  /** New Year update: fireworks over the duck, and the midnight countdown. */
  let fireworks: FireworksShow | undefined
  let newYear: NewYearService | undefined
  duck.onThrown = () => progress.record('throw')
  // A throw pays for each screen edge the duck hits (economy.json `bounce`, `throws`).
  duck.maxHits = economy.throws.maxHitsPerThrow
  duck.onHit = () => {
    progress.record('bounce')
    earn('bounce')
  }
  duck.onFloat = () => progress.record('float')
  // Rain, or the umbrella hat: a thrown duck opens its umbrella and floats down.
  duck.canFloat = () => needsUmbrella(weather.kind) || settings.loadout.hat === UMBRELLA_HAT

  // Feeding: the user carries a snack (bread or a cigar) and drops or throws it, or tosses a
  // handful; the duck runs or jumps to the nearest piece, eats it, then goes for the next. Each
  // piece is paid for once finished (capped like any play), and only for a piece it actually
  // caught, so the duck page can't claim treats it was never given.
  // The break buddy (opt-in): see break-buddy.ts.
  // Rubber-duck mode: the talk box only passes cues to the duck, never what was typed.
  const talk = new TalkWindow((event) => duck.window.webContents.send(IPC.care, event))
  const busyNow = windowsBusy()
  const breaks = new BreakBuddy({
    duck,
    idleSeconds: () => powerMonitor.getSystemIdleTime(),
    // Never in the middle of a talk, and not during a focus session or Pomodoro cycle (its own
    // breaks count as breaks: see tracker.onBreak).
    busy: () => talk.isOpen || busyNow() || tracker.running,
    settings: () => settings.breaks,
    scale: () => settings.scale,
    testSeconds: breakSecondsFromEnv(),
  })
  breaks.sync()
  const snacks = new SnackPile(settings.scale, () => duck.middleX)
  let snackCaught: Snack | undefined
  snacks.onTarget = (spot) => (spot ? duck.chase(spot) : duck.stopChase())
  snacks.onEatTimeout = () => ate()
  // The ball: the duck chases and headbutts it for a few kicks; each kick pays from its own source.
  const ball = new BallPlay(settings.scale, () => duck.middleX)
  ball.onTarget = (spot) => (spot ? duck.chase(spot) : duck.stopChase())
  ball.onKick = () => {
    progress.record('kick')
    earn('ball')
    duck.window.webContents.send(IPC.care, 'ball-kick' satisfies CareEvent)
  }
  // Soap bubbles (core/toys/bubbles.ts): free, like the ball. The duck blows through its wand and
  // the bubbles get a small window of their own for one short session; each pop pays a little.
  const soap = new SoapPlay({
    canGo: () => duck.canLaunch,
    ask: () => duck.window.webContents.send(IPC.blow),
    open: (facing) => {
      const at = duck.window.getBounds()
      const area = screen.getDisplayNearestPoint({
        x: at.x + Math.round(at.width / 2),
        y: at.y + Math.round(at.height / 2),
      }).workArea
      return new SoapWindow(soapBounds(at, settings.scale, facing, area))
    },
    popped: () => {
      progress.record('bubble')
      earn('bubble')
    },
    volume: () => soundVolume(settings),
    shaped: SHAPED,
  })
  const blowBubbles = async (): Promise<SoapResult> => {
    const result = await soap.start()
    if (result === 'ok') {
      panel.closeUnlessPinned() // out of the way of the bubbles
      ball.takeAway() // one thing at a time
    }
    return result
  }
  /** From the tray (no screen of its own): a busy duck says so, if it can be seen. */
  const blowFromTray = () =>
    void blowBubbles().then((result) => {
      if (result !== 'busy' || !duck.window.isVisible() || talk.isOpen || bubble.asking) return
      bubble.say(t('soap.busy'), settings.names.duck, duck.window.getBounds(), settings.scale)
    })
  duck.onCaught = () => {
    if (ball.caught()) return
    const caught = snacks.caught()
    if (!caught) return
    const { kind, offset } = caught
    snackCaught = kind
    duck.window.webContents.send(
      IPC.fed,
      kind,
      kind === 'cigar' && heavyCough(smokeBar, Date.now()),
      offset,
    )
  }
  // Grabbed, petted or clicked mid-meal (or handed the snack while in the air): what is left
  // drops from its beak, and the duck comes back to finish it. It is paid once, when finished.
  const treatDropped = (elapsed: number) => {
    const kind = snackCaught
    if (!kind) return
    const offset = dropOffset(kind, elapsed)
    if (offset === 'eaten') {
      ate() // only the happy end was left
      return
    }
    snackCaught = undefined
    const at = duck.bounds
    snacks.dropped(
      kind,
      offset,
      { x: at.x + at.width / 2, y: at.y + at.height / 2 },
      Math.random() < 0.5 ? 1 : -1,
    )
  }
  // The Rocket Boost: paid for only once the duck can really go; every edge hit after the burst
  // pays a little back (never the whole price: economy.json `boosts.rocket`).
  const buyRocket = (): BoostResult => {
    const rocket = economy.boosts.rocket
    if (!duck.canLaunch) return { ok: false, reason: 'busy' }
    if (!points.spend('rocket', rocket.price)) return { ok: false, reason: 'short' }
    play?.stopToys()
    announce('rocket', -rocket.price)
    panel.closeUnlessPinned() // out of the way of the show
    snacks.clear()
    ball.takeAway()
    let paid = 0
    duck.launchRocket(rocketBurst(rocket, Math.random), rocket.maxHits, () => {
      paid += rocket.pointsPerHit
      points.grant('rocket', rocket.pointsPerHit)
      announce('rocket', rocket.pointsPerHit)
    })
    // Cut short by a fullscreen game or a display change: what it hadn't paid back comes back.
    duck.onRocketCut = () => {
      duck.onRocketCut = () => undefined
      const back = Math.max(0, rocket.price - paid)
      if (back === 0) return
      points.grant('rocket-refund', back)
      announce('rocket-refund', back)
    }
    progress.record('rocket')
    return { ok: true }
  }
  const feed = (kind: Snack) => {
    panel.closeUnlessPinned() // out of the way, so the snack can go anywhere
    if (kind === 'cigar' && refusesCigar(smokeBar, Date.now())) {
      duck.window.webContents.send(IPC.refused) // a full smoke bar: it needs fresh air
      return
    }
    ball.takeAway() // one thing to chase at a time
    snacks.serve(kind)
  }
  const feedHandful = () => {
    progress.record('handful')
    panel.closeUnlessPinned()
    ball.takeAway()
    snacks.handful('bread')
  }
  const throwBall = () => {
    progress.record('ball')
    panel.closeUnlessPinned()
    snacks.clear() // snacks are free: the ball replaces any still lying around
    ball.serve()
  }
  const ate = () => {
    if (snackCaught) {
      progress.record(snackCaught)
      // A coffee or a cigar: the staring duck lets it go. (Settings says just those two.)
      if (snackCaught === 'coffee' || snackCaught === 'cigar') breaks.calm()
      // A QUACK can counts as a coffee towards being tired tomorrow (December's hot chocolate doesn't).
      if ((snackCaught === 'coffee' && !isCocoaSeason(new Date())) || snackCaught === 'quack') {
        coffeeLog = recordCoffee(coffeeLog, localDayKey(Date.now()))
        saveCoffeeLog(storage, coffeeLog).catch((error) =>
          logError('Could not save the coffee count', error),
        )
      }
      if (snackCaught === 'cigar') {
        smokeBar = smoked(smokeBar, Date.now())
        saveSmokeBar(storage, smokeBar).catch((error) =>
          logError('Could not save the smoke bar', error),
        )
      }
      // Bread and seeds are real food: the duck isn't hungry for a while.
      if (snackCaught === 'bread' || snackCaught === 'seeds') {
        hunger = fedAt(hunger, Date.now())
        saveHunger(storage, hunger).catch((error) =>
          logError('Could not save the last meal', error),
        )
      }
      // Now and then a seed stays behind and grows into a flower by another day.
      if (snackCaught === 'seeds')
        garden.seedMealEaten(Date.now(), Math.random, isRainy(weather.kind))
      snackCaught = undefined
      // Every snack pays from its own source, whose cooldown is shorter than eating takes, so
      // each slice of a handful is paid (sharing `play`'s cooldown used to drop every other one).
      earn('snack')
    }
    snacks.ate()
  }
  const setPill = (shown: boolean) => {
    settings = { ...settings, showPointsPill: shown }
    pill.setVisible(shown)
    saveSettings(storage, settings).catch((error) => logError('Could not save settings', error))
  }
  // Activity tracking (opt-in) and focus sessions. A finished session pays points and counts
  // for quests whether or not tracking is on.
  const tracker = new TrackerService(
    storage,
    () => powerMonitor.getSystemIdleTime(),
    windowsForeground(),
    () => settings.tracking,
    economy.focus,
    focusMinuteMsFromEnv(),
  )
  tracker.onFocusDone = (run, bonus) => {
    // Economy 2.0: only the minutes the user was at the PC pay, up to the daily focus cap.
    const present = run.present ?? 0
    const reward = focusPointsDue(economy.focus, run, present, bonus, points.earnedToday('focus'))
    if (reward > 0) {
      points.grant('focus', reward)
      announce('focus', reward)
    }
    if (focusCounts(run, present)) {
      progress.record('focus')
      play?.cozy() // a finished focus session makes today a cozy day
    }
    // A cycle goes straight on to its break (focus-break); a single session ends with a dance.
    if (!run.cycle) duck.window.webContents.send(IPC.care, 'focus-done')
  }
  // Pomodoro breaks: the duck takes its headphones off, says so and naps; when the break is
  // over it wakes up, and the next round starts once the user is back at the PC.
  tracker.onBreak = (event, run) => {
    if (event === 'over') {
      breaks.rested() // that was a break: the break buddy's count starts over
      duck.window.webContents.send(IPC.care, 'focus-back' satisfies CareEvent)
      sayFocus(t('focus.bubble.over'))
      return
    }
    duck.window.webContents.send(IPC.care, 'focus-break' satisfies CareEvent)
    sayFocus(t('focus.bubble.break', { n: run.minutes }))
  }
  const sayFocus = (line: string) => {
    if (busyNow() || talk.isOpen || !duck.window.isVisible()) return
    bubble.say(line, settings.names.duck, duck.window.getBounds(), settings.scale)
  }
  // The duck page came back after a crash (main/revive.ts): it re-read its config; tell it the rest.
  duck.onPageBack = () => {
    duckSleeping(false) // a fresh page starts awake
    // Games were half on the page that died (and their windows went with it): end them, or main
    // would think they still run and never start them again.
    soap.end()
    play?.stopToys()
    play?.setJam(false)
    snowballs?.stop()
    fireworks?.stop()
    floorStrip?.duckBack()
    if (tracker.focusing) duck.window.webContents.send(IPC.care, 'focus-on' satisfies CareEvent)
  }
  // A session or cycle that was running when the app closed carries on (once the duck page is
  // there to put its headphones on).
  if (duck.window.webContents.isLoading())
    duck.window.webContents.once('did-finish-load', () => void tracker.resumeFocus())
  else void tracker.resumeFocus()
  // The duck wears its headphones through a session, and dances when one is finished.
  tracker.onFocusChange = (running) =>
    duck.window.webContents.send(IPC.care, running ? 'focus-on' : 'focus-off')
  // Active time pays a little (needs tracking). Derived from the day file, so restarts can't
  // lose or double-pay minutes.
  tracker.onActiveMinute = (activeMinutes) => {
    const earned = points.earnedToday('active')
    const due = activeTimePointsDue(activeMinutes, earned, economy.activeTime)
    if (due <= 0) return
    points.grant('active', due)
    announce('active', due)
  }
  tracker.activePoints = () => ({
    earned: points.earnedToday('active'),
    cap: economy.activeTime.dailyCap,
  })
  tracker.sync()
  powerMonitor.on('lock-screen', () => void tracker.pause())
  // The mini friends (companions): one small window each while out, none otherwise. They nap
  // through anything serious.
  let duckAsleep = false
  const friendDeps = {
    scale: () => settings.scale,
    floor: () => duck.floorNow,
    duckMiddle: () => duck.middleX,
    duckFacing: () => duck.facing,
    quiet: () => tracker.focusing || breaks.busy || talk.isOpen || busyNow(),
    onMeet: () => duck.window.webContents.send(IPC.care, 'friend-dance' satisfies CareEvent),
    duckAsleep: () => duckAsleep,
    grabbable: !SHAPED,
    moved: (friend: FriendWindow, decided: boolean) => checkLeapfrog(friend, decided),
    spot: (id: string) => settings.miniSpots[id],
    keep: (id: string, spot: Settings['friends']['visitorSpot']) => {
      const { [id]: _old, ...others } = settings.miniSpots
      settings = { ...settings, miniSpots: spot ? { ...others, [id]: spot } : others }
      saveSettings(storage, settings).catch((error) => logError('Could not save settings', error))
    },
    menu: (friend: FriendWindow, window: BrowserWindow) =>
      showMiniMenu(
        t,
        window,
        {
          staying: friend.staying,
          stay: () => friend.stayHere(),
          walk: () => friend.walkAgain(),
        },
        friendsAway,
      ),
  }
  let friends: FriendWindow[] = []
  // Mini leapfrog (1.2.0): two walking minis that come close (or decide what to do while close)
  // may play it, 10% each time, at most once every 3 minutes. Never while something serious goes on.
  let leapfrogAt = Number.NEGATIVE_INFINITY
  let minisClose = false
  const checkLeapfrog = (friend: FriendWindow, decided: boolean) => {
    const other = friends.find((f) => f !== friend && f.out && f.walks)
    const a = friend.spot
    const b = other?.spot
    const close = a !== undefined && b !== undefined && leapfrogClose(a, b, settings.scale)
    const fresh = close && !minisClose
    minisClose = close
    if (!other || !a || !b || !(fresh || (close && decided)) || friendDeps.quiet()) return
    const now = Date.now()
    // Dev only: BUDDY_LEAPFROG=1 plays it every time they are close (to see it without waiting).
    const always = !app.isPackaged && process.env.BUDDY_LEAPFROG === '1'
    if (!always && !mayLeapfrog(now, leapfrogAt, Math.random)) return
    if (!friend.leapOver(b.middle)) return
    other.brace(a.middle)
    leapfrogAt = now
  }
  /** Lets out the minis that should be out and sends the rest home. */
  const syncFriends = () => {
    const wanted = companionsOut()
    // Dev only: BUDDY_FRIEND=mini-ghost,mini-comet lets those out without owning them.
    if (!app.isPackaged && process.env.BUDDY_FRIEND && wanted.length === 0)
      wanted.push(
        ...process.env.BUDDY_FRIEND.split(',').map((id) => (id === '1' ? FRIEND_ITEM : id)),
      )
    for (const friend of friends) if (!wanted.includes(friend.item.id)) friend.setEnabled(false)
    friends = friends.filter((friend) => wanted.includes(friend.item.id))
    wanted.forEach((id, nth) => {
      if (friends.some((friend) => friend.item.id === id)) return
      const item = findItemById(catalog, id)
      if (item?.slot !== 'friend') return
      const friend = new FriendWindow(friendDeps, item)
      friend.setHidden(minisHidden())
      friend.setEnabled(true, nth)
      friends.push(friend)
    })
  }
  // Fullscreen apps on the duck's screen (core/care/fullscreen.ts): over a video the duck lies
  // flat out of the way (its minis go in); a game sends it, its minis, snacks and ball off the
  // screen until it's over. What happens is a setting; nothing is ever lost.
  const lookFullscreen = windowsFullscreen()
  // The same look also notices when Windows left the duck behind ordinary windows.
  const onTop = windowsOnTop()
  // Every window but the notebook, which goes behind others like any app.
  const inFront = () =>
    BrowserWindow.getAllWindows().filter((w) => w.webContents !== panel.webContents)
  const stayOnTop = onTop && new StayOnTop(onTop, inFront)
  let fullscreen: FullscreenMode = 'normal'
  /** "Hide for 1 hour" (tray) is running. */
  let awayTimer: ReturnType<typeof setTimeout> | undefined
  /** The minis are off the screen: a fullscreen app, "Hide for 1 hour", or out of the way. */
  const minisHidden = () =>
    fullscreen !== 'normal' || awayTimer !== undefined || settings.friends.outOfTheWay
  /** A screen with a fullscreen app on it (core/care/fullscreen.ts): friends keep off it. */
  let cover: Cover | undefined
  const covered = (bounds: Rectangle | undefined) =>
    cover !== undefined &&
    bounds !== undefined &&
    screen.getDisplayMatching(bounds).id === cover.screen
  const placeMinis = () => {
    for (const friend of friends) friend.setHidden(minisHidden() || covered(friend.bounds))
  }
  /** "Friends out of the way" (tray and menus): the visiting duck and the minis, until unticked. */
  const friendsAway = {
    get away() {
      return settings.friends.outOfTheWay
    },
    set: (away: boolean) => setFriendsAway(away),
  }
  const setFullscreen = (mode: FullscreenMode) => {
    if (mode === fullscreen) return
    const was = fullscreen
    fullscreen = mode
    if (was === 'hide') {
      if (!breaks.busy) duck.show() // on the break sign it comes back with the sign
      snacks.setHidden(false)
      ball.setHidden(false)
    }
    duck.setLying(mode === 'lie')
    if (mode !== 'normal') soap.end() // no bubbles over a video or a game
    if (mode !== 'normal') play?.stopToys() // P0: fishing and the laser stop too
    placeMinis()
    syncVisitor()
    if (mode === 'hide') {
      bubble.close()
      duck.hide()
      snacks.setHidden(true)
      ball.setHidden(true)
    }
  }
  const checkFullscreen = () => {
    if (!lookFullscreen) return
    const look = lookFullscreen()
    let onDuckScreen = false
    if (look.rect) {
      const window = screen.screenToDipRect(null, look.rect)
      const duckAt = duck.window.getBounds()
      const display = screen.getDisplayNearestPoint({
        x: duckAt.x + Math.round(duckAt.width / 2),
        y: duckAt.y + Math.round(duckAt.height / 2),
      })
      onDuckScreen = coversScreen(window, display.bounds)
    }
    const sample = { state: look.state, process: look.process, onDuckScreen }
    // Friends keep off a fullscreen app on any screen, not only the duck's.
    const screenOf = (rect: NonNullable<typeof look.rect>) => {
      const window = screen.screenToDipRect(null, rect)
      return screen.getAllDisplays().find((d) => coversScreen(window, d.bounds))?.id
    }
    const hides =
      fullscreenMode({ ...sample, onDuckScreen: true }, settings.fullscreen) !== 'normal'
    const id = hides && look.rect ? screenOf(look.rect) : undefined
    const held = cover
    const seen = id !== undefined && look.again ? { screen: id, window: look.again } : undefined
    cover = nextCover(cover, seen, screenOf)
    setFullscreen(fullscreenMode(sample, settings.fullscreen))
    if (cover || held) {
      placeMinis()
      syncVisitor()
    }
    // Never over a fullscreen app, on any screen.
    if (!BUSY_STATES.has(look.state)) stayOnTop?.check(Date.now())
  }
  const fullscreenTimer = lookFullscreen
    ? setInterval(checkFullscreen, FULLSCREEN_CHECK_MS)
    : undefined

  // The duck page says when it naps: the minis may come and nap next to it.
  const duckSleeping = (asleep: boolean) => {
    if (asleep && !duckAsleep) progress.record('nap')
    duckAsleep = asleep
    for (const friend of friends) friend.duckSleeping(asleep)
  }
  // Sharing a snack: when pieces lie around (a handful), a walking mini goes over and eats one on
  // its floor, never the only piece and never the one your duck is going for. It pays the same.
  snacks.onRest = () => {
    const friend = friends.find((f) => f.out && f.walks)
    if (!friend) return
    const scale = settings.scale
    const size = STAGE_SIZE * scale
    const floor = duck.floorNow
    const bottom = floor.y + size - FLOOR_INSET * scale
    const spot = snacks.reserveForFriend(
      friend.middleX,
      (piece) =>
        Math.abs(piece.floorY - bottom) <= 2 * scale &&
        piece.x >= floor.minX + size / 2 &&
        piece.x <= floor.maxX + size / 2,
    )
    if (!spot) return
    const sent = friend.fetch(spot.x, {
      arrive: () => {
        const kind = snacks.friendAte()
        if (kind) earn('snack')
        return kind !== undefined
      },
      giveUp: () => snacks.friendGaveUp(),
    })
    if (!sent) snacks.friendGaveUp()
  }
  syncFriends()
  /** The Bag lets a mini out or calls it home (main checks it is an owned mini). */
  const toggleFriend = async (id: unknown): Promise<CompanionsView> => {
    const out = companionsOut()
    const next = toggleCompanion(catalog, economy.companions, out, id, progress.ownedSet)
    if (next) {
      // Letting one out (not calling it home) counts for the quest, and ends "out of the way".
      if (next.length > out.length) {
        progress.record('friend')
        setFriendsAway(false)
      }
      settings = { ...settings, companions: next }
      await saveSettings(storage, settings)
      syncFriends()
      syncTricks() // the parade needs a mini out
    }
    return companionsView()
  }
  // A mini found in a gift or bought comes out right away, if there is room next to the duck.
  progress.onOwned = (id) => {
    if (findItemById(catalog, id)?.slot !== 'friend') return
    const out = companionsOut()
    if (out.length < economy.companions.max && !out.includes(id)) void toggleFriend(id)
  }
  // Tricks (core/anim/tricks.ts): asked for from the Journey or the tray, or done by the duck
  // itself after being happy. Each one counts for the quests; the parade brings the minis along.
  const minisOut = () => friends.filter((friend) => friend.out).length
  const tricks = new TrickControl({
    unlocks: () => progression.unlocks,
    minisOut,
    canGo: () => duck.canLaunch,
    send: (id) => duck.window.webContents.send(IPC.trick, id),
    played: (id) => {
      progress.record('trick')
      if (id !== 'parade') return
      let nth = 0
      for (const friend of friends) if (friend.parade(nth)) nth++
    },
  })
  trickControl = tricks
  /** Learned tricks or the minis out changed: the tray's Tricks menu and the duck's own list. */
  let tricksKey = `${tricks.learned.join()}|${minisOut() > 0}`
  const syncTricks = () => {
    const key = `${tricks.learned.join()}|${minisOut() > 0}`
    if (key === tricksKey) return
    tricksKey = key
    duck.window.webContents.send(IPC.tricks, tricks.playable)
    buildTray()
  }
  const progressionChanged = progression.onChange
  progression.onChange = () => {
    progressionChanged()
    syncTricks() // a trick claimed on the Journey
  }
  powerMonitor.on('suspend', () => void tracker.pause())
  // Welcome back (core/care/welcome.ts): away = locked or asleep; the duck cheers on the way back.
  powerMonitor.on('resume', () => void weather.sync()) // an hour may have gone by asleep
  let awaySince: number | undefined
  let lastWelcome = 0
  const goneAway = () => {
    awaySince ??= Date.now()
    bubble.close()
  }
  const cameBack = () => {
    const since = awaySince
    awaySince = undefined
    const now = Date.now()
    if (since === undefined || !settings.welcomeBack) return
    if (!shouldWelcome(now - since, now, lastWelcome)) return
    // Give the desktop a moment to come back, then check it's still a good time.
    setTimeout(() => {
      if (awaySince !== undefined || busyNow() || breaks.busy || talk.isOpen) return
      if (!duck.window.isVisible() || inCall() || letterWindow.open) return
      lastWelcome = Date.now()
      const line = welcomeLine(Math.random, settings.names.you, partOfDay(new Date().getHours()))
      bubble.say(
        t(line.key, line.vars),
        settings.names.duck,
        duck.window.getBounds(),
        settings.scale,
      )
      duck.window.webContents.send(IPC.care, 'welcome')
    }, WELCOME_DELAY_MS)
  }
  // A call (some app has the microphone): nothing pops up by itself.
  const micInUse = windowsInCall()
  const inCall = () => settings.quietInCalls && micInUse()
  /** A good moment for the duck to say something by itself: someone is there, nothing going on. */
  const canTalk = () =>
    !inCall() &&
    !letterWindow.open &&
    awaySince === undefined &&
    fullscreen === 'normal' &&
    !busyNow() &&
    !breaks.busy &&
    !talk.isOpen &&
    !bubble.asking &&
    !tracker.focusing &&
    duck.window.isVisible() &&
    powerMonitor.getSystemIdleTime() < HUNGER_IDLE_SECONDS
  // The flower (core/toys/garden.ts): shown in the duck window when someone is there to see it.
  // The duck sniffs it once it is free and says `sniffed`; only then is it paid, once per seed.
  // While it waits, a later check sends it again (the page ignores a flower it already has).
  const tryBloom = () => {
    if (!garden.due(Date.now()) || !canTalk()) return
    // Planted in the rain (1.2.0): it blooms with a few sparkles.
    if (garden.rainySeed) duck.window.webContents.send(IPC.play, { kind: 'sparkles' })
    duck.window.webContents.send(IPC.care, 'bloom' satisfies CareEvent)
  }
  const sniffed = () => {
    if (!garden.bloom(Date.now())) return
    progression.count('flowers')
    earn('flower')
    // Say so: a small flower that comes and goes is easy to miss (1.1.1).
    if (!duck.window.isVisible() || talk.isOpen || bubble.asking) return
    bubble.say(t('flower.bloomed'), settings.names.duck, duck.window.getBounds(), settings.scale)
  }
  // The livelier duck (core/care/livelier.ts): it asks to play, jokes, and after a long stretch
  // in one app suggests moving. Each can be switched off, and only at a good moment.
  // Dev only: BUDDY_LIVELY=1 makes its first one due at the first check.
  const lively = !app.isPackaged && process.env.BUDDY_LIVELY === '1'
  const initiative = new Initiative(lively ? 0 : Date.now(), Math.random)
  let stretchSaidAt: number | undefined
  const say = (line: string) =>
    bubble.say(line, settings.names.duck, duck.window.getBounds(), settings.scale)
  const liven = () => {
    if (!canTalk()) return
    const now = Date.now()
    const stretch = settings.longAppReminder ? tracker.appStretch : undefined
    if (stretch && stretchDue(stretch, stretchSaidAt, now)) {
      stretchSaidAt = now
      const app = stretch.app.charAt(0).toUpperCase() + stretch.app.slice(1)
      say(t('care.longApp', { app, n: stretch.minutes }))
      return
    }
    const toy = play
    const busy = !toy || toy.fishingOn || toy.laserOn || toy.jamOn
    const invite = settings.playInvites && !busy
    const start = initiative.due(now, { invite, joke: settings.jokes })
    if (!start) return
    initiative.did(start, now)
    if (start === 'joke') {
      say(t(`joke.${initiative.joke()}`))
      return
    }
    const fishing = Math.random() < 0.5
    bubble.ask(
      t(fishing ? 'invite.fishing' : 'invite.laser'),
      settings.names.duck,
      duck.window.getBounds(),
      settings.scale,
      [t('invite.play'), t('invite.later')],
      (choice) => {
        if (choice !== 0) return initiative.later(Date.now())
        const started = fishing ? toy?.startFishing() : toy?.startLaser()
        if (started === 'busy') sayBusy()
      },
    )
  }
  // Hunger (core/care/hunger.ts): only while the user is at the PC and nothing else is going on.
  setInterval(() => {
    weather.retryAlert() // rain coming, and the duck couldn't say so earlier
    progression.visit() // a new day while the app runs gets its stamp
    announceUpdate() // a new version it couldn't announce yet
    askAutoCheck()
    tryBloom() // a seed planted yesterday may be ready (this check also sees the day change)
    dressSoon() // night may have fallen (Auto-Dress)
    liven()
    const now = Date.now()
    if (!settings.hungerTalk || powerMonitor.getSystemIdleTime() >= HUNGER_IDLE_SECONDS) return
    if (awaySince !== undefined || busyNow() || breaks.busy || talk.isOpen) return
    if (tracker.focusing || !duck.window.isVisible() || inCall() || letterWindow.open) return
    const level = hungerAt(new Date(now), hunger.lastFedAt, economy.hunger)
    if (!shouldSayHungry(level, now, hunger.lastSaidAt, economy.hunger)) return
    hunger = saidAt(hunger, now)
    saveHunger(storage, hunger).catch((error) => logError('Could not save the hunger time', error))
    const line = hungerLine(level, settings.names.you)
    bubble.say(t(line.key, line.vars), settings.names.duck, duck.window.getBounds(), settings.scale)
    duck.window.webContents.send(IPC.care, 'hungry')
  }, hungerCheckMs())
  powerMonitor.on('lock-screen', goneAway)
  powerMonitor.on('suspend', goneAway)
  powerMonitor.on('unlock-screen', cameBack)
  powerMonitor.on('resume', cameBack)
  // Back at the PC (maybe the next morning): a flower may have grown. After the welcome.
  const bloomSoon = () => setTimeout(tryBloom, 2 * WELCOME_DELAY_MS)
  powerMonitor.on('unlock-screen', bloomSoon)
  powerMonitor.on('resume', bloomSoon)
  const activity = new ActivityControls(
    tracker,
    economy.focus,
    () => settings.tracking,
    async (tracking) => {
      settings = { ...settings, tracking }
      await saveSettings(storage, settings)
    },
    () => pointsPerDay(points.entries, Date.now(), 14),
    (options) => panel.showSaveDialog(options),
  )
  const flushAll = async () => {
    await Promise.all([
      points.flush(),
      progress.flush(),
      progression.flush(),
      garden.flush(),
      tracker.pause(),
    ])
  }
  // Check for updates (Settings → Updates). The daily check is opt-in; downloading and
  // installing always wait for a click.
  const updates = new UpdateService({
    autoCheck: () => settings.updates.autoCheck,
    flush: flushAll,
    onChange: (view) => {
      panel.webContents?.send(IPC.updateChanged, view)
      if (view.state === 'available' || view.state === 'ready') buildTray()
      if (view.state === 'available') announceUpdate()
      if (view.state === 'ready' && downloadAsked) askRestart()
    },
  })
  updates.sync()
  // The duck says it out loud, in the current language: "Version 0.8.1 is out! [Download]
  // [Later]", then "Ready: restart? [Restart] [Later]". Once per version, at a good moment.
  let downloadAsked = false
  let announceTries = 0
  const markAnnounced = (version: string) =>
    applySettings({ ...settings, updates: { ...settings.updates, announced: version } }).catch(
      (error) => logError('Could not save the announced version', error),
    )
  const announceUpdate = () => {
    const version = toAnnounce(updates.current, settings.updates.announced)
    if (!version || !started || !canTalk() || announceTries >= ANNOUNCE_TRIES) return
    announceTries++
    bubble.ask(
      t('update.bubble.available', { version }),
      settings.names.duck,
      duck.window.getBounds(),
      settings.scale,
      [t('update.bubble.download'), t('update.bubble.later')],
      (answer) => {
        // No answer (it timed out): try again later, a couple of times this run.
        if (answer === undefined && announceTries < ANNOUNCE_TRIES) return
        void markAnnounced(version)
        if (answer !== 0) return
        downloadAsked = true
        void updates.download()
      },
    )
  }
  const askRestart = () => {
    const version = updates.current.version
    downloadAsked = false
    if (!version || !canTalk()) return // the tray and Settings still offer the restart
    bubble.ask(
      t('update.bubble.ready', { version }),
      settings.names.duck,
      duck.window.getBounds(),
      settings.scale,
      [t('update.bubble.restart'), t('update.bubble.later')],
      (answer) => {
        if (answer === 0) void updates.install()
      },
    )
  }
  // Asked once: may the duck look for new versions when it starts? Off until the user says yes
  // (no network unless asked).
  const askAutoCheck = () => {
    if (!started || !shouldAskAutoCheck(settings.updates, updates.current.supported)) return
    if (!canTalk()) return
    bubble.ask(
      t('update.bubble.askCheck'),
      settings.names.duck,
      duck.window.getBounds(),
      settings.scale,
      [t('update.bubble.yes'), t('update.bubble.no')],
      (answer) => {
        if (answer === undefined) return // asked again next time
        applySettings({
          ...settings,
          updates: { ...settings.updates, asked: true, autoCheck: answer === 0 },
        }).catch((error) => logError('Could not save the update answer', error))
      },
    )
  }
  const trayUpdate = () => {
    const view = updates.current
    if (view.state === 'available' && view.version)
      return {
        label: t('tray.update', { version: view.version }),
        run: () => void updates.download(),
      }
    if (view.state === 'ready' && view.supported && app.isPackaged)
      return { label: t('tray.restartUpdate'), run: () => void updates.install() }
    return undefined
  }
  // "Hide for 1 hour" (tray): the duck, its minis, snacks and ball leave, then come back by
  // themselves. One timer, nothing saved: quitting meanwhile just brings it back next start.
  const setAway = (away: boolean) => {
    if (away === (awayTimer !== undefined)) return
    if (away) {
      awayTimer = setTimeout(() => setAway(false), AWAY_MS)
      bubble.close()
      soap.end()
      play?.stopToys()
      fireworks?.stop()
      duck.setAway(true)
      snacks.setHidden(true)
      ball.setHidden(true)
      for (const friend of friends) friend.setHidden(minisHidden())
    } else {
      clearTimeout(awayTimer)
      awayTimer = undefined
      duck.setAway(false, fullscreen !== 'hide' && !breaks.busy)
      if (fullscreen !== 'hide') {
        snacks.setHidden(false)
        ball.setHidden(false)
      }
      for (const friend of friends) friend.setHidden(minisHidden())
    }
    buildTray()
  }
  /** The toys in the tray and the duck's right-click menu. */
  const playMenu = () => ({
    fishing: play?.fishingOn ?? false,
    laser: play?.laserOn ?? false,
    jam: play?.jamOn ?? false,
    note: settings.stickyNote !== null,
    carols: carols?.season ?? false,
    snowballs: snowballs?.season ?? false,
    snowballsOn: snowballs?.on ?? false,
    fireworks: fireworks?.season ?? false,
    showFireworks: () => {
      if (fireworks && !fireworks.on && !fireworks.start('short')) sayBusy()
    },
    toggleSnowballs: () => {
      if (snowballs?.on) snowballs.stop()
      else if (snowballs && !snowballs.start()) sayBusy()
    },
    sing: () => {
      if (carols && !carols.singNow()) sayBusy()
    },
    toggleFishing: () => {
      if (play?.fishingOn) play.stopFishing()
      else if (play?.startFishing() === 'busy') sayBusy()
    },
    toggleLaser: () => {
      if (play?.laserOn) play.stopLaser()
      else if (play?.startLaser() === 'busy') sayBusy()
    },
    toggleJam: () => {
      if (play?.jamOn) play.setJam(false)
      else play?.setJam(true)
    },
    ask: () => {
      if (play?.ask() === 'busy') sayBusy()
    },
    holdNote: () => panel.open('play'),
    clearNote: () => void play?.clearNote(),
  })
  const sayBusy = () => {
    if (!duck.window.isVisible() || talk.isOpen || bubble.asking) return
    bubble.say(t('play.busy'), settings.names.duck, duck.window.getBounds(), settings.scale)
  }
  /** Auto-Dress, a moment later (it saves settings; never in the middle of another save). */
  const dressSoon = () =>
    setTimeout(() => {
      void play?.autoDress().catch((error) => logError('Auto-Dress failed', error))
    }, 50)
  const buildTray = () => {
    tray?.destroy()
    tray = createTray(t, {
      togglePanel: () => panel.toggle(),
      feed,
      feedHandful,
      throwBall,
      blowBubbles: blowFromTray,
      talk: () => {
        progress.record('talk')
        talk.open(duck.window.getBounds(), settings.names.duck)
      },
      // The parade waits for a mini to be out (its label says so).
      tricks: tricks.learned.map((id) => {
        const alone = id === 'parade' && minisOut() === 0
        return {
          label: alone ? t('tray.paradeAlone') : t(`trick.${id}`),
          enabled: !alone,
          run: () => void tricks.request(id),
        }
      }),
      pillShown: settings.showPointsPill,
      setPill,
      muted: settings.muted,
      setMuted: (muted) => {
        applySettings({ ...settings, muted }).catch((error) =>
          logError('Could not save settings', error),
        )
      },
      away: awayTimer !== undefined,
      setAway,
      update: trayUpdate(),
      quit: () => app.quit(),
      duckName: settings.names.duck,
      play: playMenu(),
      friends: friendsAway,
    })
  }
  /** Saves settings from the Settings screen and applies what changed right away. */
  const applySettings = async (next: Settings) => {
    const before = settings
    settings = next
    await saveSettings(storage, settings)
    if (next.language !== before.language) {
      t = createTranslator(next.language, { en, it })
      buildTray()
      if (next.showPointsPill) pill.setVisible(false) // reopened below in the new language
    } else if (
      next.showPointsPill !== before.showPointsPill || // the tray checkbox
      next.names.duck !== before.names.duck || // the tray tooltip
      next.muted !== before.muted // the tray checkbox
    )
      buildTray()
    pill.setVisible(next.showPointsPill)
    if (
      next.snow !== before.snow ||
      next.taskbarSnow !== before.taskbarSnow ||
      next.scale !== before.scale
    )
      setTimeout(() => floorStrip?.sync()) // after the duck has its new size
    if (next.scale !== before.scale) {
      play?.stopToys() // P0: a new size ends fishing and the laser
      duck.setScale(next.scale)
      snacks.setScale(next.scale)
      ball.setScale(next.scale)
      soap.end() // its window was placed for the old size
      visitor.setScale()
      for (const friend of friends) friend.setScale()
    }
    if (next.names.duck !== before.names.duck) friendsNetChanged()
    if (JSON.stringify(next.breaks) !== JSON.stringify(before.breaks)) breaks.sync()
    if (next.updates.autoCheck !== before.updates.autoCheck) updates.sync()
    if (JSON.stringify(next.fullscreen) !== JSON.stringify(before.fullscreen)) {
      cover = undefined
      checkFullscreen()
    }
    if (next.weatherCity !== before.weatherCity) await weather.sync() // so the view has the result
    if (
      next.careNudges !== before.careNudges ||
      next.appAwareProps !== before.appAwareProps ||
      next.musicHeadbob !== before.musicHeadbob ||
      next.cursorCuriosity !== before.cursorCuriosity
    )
      play?.sync()
    if (JSON.stringify(next.autoDress) !== JSON.stringify(before.autoDress)) dressSoon()
    if (
      next.scale !== before.scale ||
      soundVolume(next) !== soundVolume(before) ||
      next.snow !== before.snow ||
      JSON.stringify(next.duck) !== JSON.stringify(before.duck)
    ) {
      const prefs: DuckLivePrefs = {
        scale: next.scale,
        volume: soundVolume(next),
        duck: next.duck,
        snow: next.snow,
      }
      duck.window.webContents.send(IPC.duckPrefs, prefs)
    }
  }
  const settingsControls = new SettingsControls({
    storage,
    settings: () => settings,
    apply: applySettings,
    flush: flushAll,
    stop: () => {
      tracker.stop()
      weather.stop()
    },
    // The backups and the log go too (the log stops writing: the app exits right after).
    eraseBackups: async () => {
      await eraseBackups(app.getPath('userData'))
      eraseLog()
    },
    weather: () => weather.view(),
    saveDialog: (options) => panel.showSaveDialog(options),
  })
  /** New Year update: the year with the duck, from the points history (26 Dec – 7 Jan). */
  const recapOf = (now: Date) => {
    const year = recapYear(now)
    return year === undefined ? undefined : yearRecap(points.entries, year)
  }
  const dashboard = (): DashboardView => {
    const now = Date.now()
    const earned = earnedOn(points.entries, now)
    const bars = capBars(economy.sources, earned)
    const other = Object.fromEntries(
      Object.entries(earned).filter(([source]) => !(source in economy.sources)),
    )
    const level = hungerAt(new Date(now), hunger.lastFedAt, economy.hunger)
    return {
      bars,
      multiplier: companionMultiplier(catalog, economy.companions, companionsOut()),
      other,
      total: Object.values(earned).reduce((sum, n) => sum + n, 0),
      log: earnLog.recent,
      minis: companionsOut(),
      maxMinis: economy.companions.max,
      untilBreak: breaks.untilBreak,
      mood: duckAsleep ? 'sleepy' : level === 'fine' ? 'happy' : level,
      recap: recapOf(new Date(now)),
    }
  }
  // Friends over the relay (docs/FRIENDS.md): off, no socket, until the user turns it on.
  // What plays, from Windows' own "now playing" list, filtered to music (core/friends/music.ts).
  // Looked at only while Friends is connected and listening is shared.
  let nowPlaying: ReturnType<typeof windowsNowPlaying>
  try {
    nowPlaying = windowsNowPlaying()
  } catch (error) {
    logError('Now playing is unavailable', error)
  }
  let listening: Listening | undefined
  // A friend's duck visiting: it can be dragged anywhere, and it is off the screen whenever your
  // duck is, or something is fullscreen (never over a video or a game).
  const pinVisitor = (spot: Settings['friends']['visitorSpot']) => {
    settings = { ...settings, friends: { ...settings.friends, visitorSpot: spot } }
    saveSettings(storage, settings).catch((error) => logError('Could not save settings', error))
  }
  const visitor: VisitorWindow = new VisitorWindow({
    scale: () => settings.scale,
    duckBounds: () => duck.window.getBounds(),
    pinned: () => settings.friends.visitorSpot,
    pin: pinVisitor,
    grabbable: !SHAPED,
    moved: () => letterWindow.follow(cardHead),
    menu: (window) =>
      showVisitorMenu(
        t,
        window,
        {
          wave: () => void waveBack(),
          reply: () => panel.open('friends-reply'),
          snack: () => void shareSnack(),
          sendHome: () => void friendsNet.act({ do: 'visit', member: null }),
          ...(settings.friends.visitorSpot
            ? {
                follow: () => {
                  pinVisitor(null)
                  visitor.place()
                },
              }
            : {}),
        },
        friendsAway,
      ),
  })
  const syncVisitor = () => {
    if (duck.window.isDestroyed()) return
    const away = settings.friends.outOfTheWay || !duck.window.isVisible()
    visitor.setHidden(away || fullscreen !== 'normal' || covered(visitor.bounds))
    // A message card gets out of the way at once too (and comes back after).
    if (letters.waiting > 0) letters.look()
  }
  const setFriendsAway = (away: boolean) => {
    if (away === settings.friends.outOfTheWay) return
    settings = { ...settings, friends: { ...settings.friends, outOfTheWay: away } }
    saveSettings(storage, settings).catch((error) => logError('Could not save settings', error))
    placeMinis()
    syncVisitor()
    buildTray()
  }
  duck.window.on('show', syncVisitor)
  duck.window.on('hide', syncVisitor)
  duck.window.on('move', () => {
    visitor.duckMoved()
    // What the duck says goes where it goes.
    bubble.follow(
      () => duck.window.getBounds(),
      () => settings.scale,
    )
    letterWindow.follow(cardHead)
  })
  /** Waves at the group and says so (a wave on its own leaves no trace on your screen). */
  const waveBack = async () => {
    const result = await friendsNet.act({ do: 'wave' })
    if (!duck.window.isVisible() || talk.isOpen || bubble.asking) return
    const line = t(result.ok ? 'friends.youWaved' : 'friends.error.offline')
    bubble.say(line, settings.names.duck, duck.window.getBounds(), settings.scale)
  }
  /** The visiting duck and yours do something together (switch "Our ducks play together"). */
  const together = (kind: 'hop' | 'snack') => {
    if (!settings.friends.together || !visitor.shown || !duck.window.isVisible()) return
    visitor.perform(kind)
    const event: CareEvent = kind === 'snack' ? 'friend-snack' : 'friend-dance'
    duck.window.webContents.send(IPC.care, event)
  }
  /** A snack for two, from the visiting duck's menu: your friend gets it as a reaction. */
  const shareSnack = async () => {
    const text = `🍞 ${t('friends.react.snack')}`
    const result = await friendsNet.act({ do: 'send', text })
    if (result.ok || !duck.window.isVisible() || talk.isOpen || bubble.asking) return
    const line = t('friends.error.offline')
    bubble.say(line, settings.names.duck, duck.window.getBounds(), settings.scale)
  }
  const friendsNet = new FriendsService({
    settings: () => settings.friends,
    save: async (next) => {
      // Out of the group: nothing is left waiting. Muted: that friend's unread go.
      if (next.invite !== settings.friends.invite) letters.clear()
      for (const member of next.muted)
        if (!settings.friends.muted.includes(member)) letters.drop(member)
      settings = { ...settings, friends: next }
      await saveSettings(storage, settings)
    },
    local: () => ({
      name: settings.names.duck,
      look: settings.loadout,
      here: awaySince === undefined && powerMonitor.getSystemIdleTime() < FRIENDS_AWAY_SECONDS,
      focusing: tracker.focusing,
      // The music app is only looked at while listening is shared.
      song: settings.friends.share.music ? listening?.song : undefined,
    }),
    changed: (view) => panel.webContents?.send(IPC.friendsChanged, view),
    sent: (sent) => {
      letters.wrote(sent)
      together(isSharedSnack(sent.text) ? 'snack' : 'hop')
    },
    seenBy: (of, name) => letters.readBy(of, name || t('friends.someone')),
    today: () => letters.today(),
    message: (from, text, sent, held) => {
      if (visitor.visiting === from.member) together(isSharedSnack(text) ? 'snack' : 'hop')
      // It waits until you click it (letters.ts). Switched off: it passes by in a bubble.
      // Those that waited on the server arrive together, so they always wait for a click.
      if (settings.friends.keepMessages || held)
        return letters.receive({
          from: from.member,
          name: from.name,
          ...(text ? { text } : {}),
          sent,
        })
      // Passing by counts as read.
      if (visitor.shown || canTalk()) friendsNet.sendSeen(from.member, sent)
      // Over the visitor when it is that friend, else in your duck's bubble.
      if (visitor.shown && visitor.visiting === from.member)
        return visitor.say(text ?? t('friends.waved'))
      if (!canTalk()) return
      bubble.say(
        text ?? t('friends.waved'),
        from.name || t('friends.someone'),
        duck.window.getBounds(),
        settings.scale,
      )
    },
    visit: (friend) => {
      syncVisitor()
      visitor.show(friend)
      syncVisitor() // a new window may stand where something is fullscreen
    },
    refresh: async () => {
      if (!settings.friends.share.music || !nowPlaying) {
        listening = undefined
        return
      }
      listening = await nowPlaying()
        .then(listeningTo)
        .catch((error) => {
          logWarn(`Now playing failed: ${String(error)}`)
          return undefined
        })
    },
    log: (text, error) => logWarn(`${text}: ${String(error)}`),
  })
  friendsNetChanged = () => friendsNet.localChanged()
  // 1.2.5 (Christmas): the floor strip on the taskbar: snow with the duck's trail, snowmen, the
  // laser dot (main/floor.ts). Its window exists only while there is something to draw.
  const floor = new FloorService({
    duck,
    settings: () => settings,
    devSnow: !app.isPackaged && process.env.BUDDY_SNOW === '1',
    sendDuck: (event) => {
      const contents = duck.window.webContents
      if (!contents.isDestroyed()) contents.send(IPC.play, event)
    },
    quiet: () => fullscreen !== 'normal' || busyNow() || breaks.busy || talk.isOpen,
    rollSoon: !app.isPackaged && process.env.BUDDY_SNOWMAN === '1',
  })
  floorStrip = floor
  snowballs = new SnowballFight({
    duck,
    devSnow: !app.isPackaged && process.env.BUDDY_SNOW === '1',
    sendDuck: (event) => {
      const contents = duck.window.webContents
      if (!contents.isDestroyed()) contents.send(IPC.play, event)
    },
    quiet: () => fullscreen !== 'normal' || busyNow() || breaks.busy || talk.isOpen,
  })
  carols = new CarolService({
    settings: () => settings,
    devSnow: !app.isPackaged && process.env.BUDDY_SNOW === '1',
    sendDuck: (event) => {
      const contents = duck.window.webContents
      if (!contents.isDestroyed()) contents.send(IPC.play, event)
    },
    canSing: () =>
      duck.window.isVisible() &&
      !duck.busyMoving &&
      !bubble.asking &&
      fullscreen === 'normal' &&
      !busyNow() &&
      !breaks.busy &&
      !talk.isOpen &&
      !tracker.focusing,
    say: (text) => {
      if (!duck.window.isVisible() || bubble.asking) return
      bubble.say(text, settings.names.duck, duck.window.getBounds(), settings.scale)
    },
    soon: !app.isPackaged && process.env.BUDDY_CAROL === '1',
  })
  // New Year update: fireworks over the duck (Play menu on 31 Dec and 1 Jan) and the countdown
  // to midnight on New Year's Eve, then Auld Lang Syne (main/fireworks.ts, main/new-year.ts).
  const devNewYear = !app.isPackaged && process.env.BUDDY_NEWYEAR === '1'
  const show = new FireworksShow({
    duck,
    devNewYear,
    sendDuck: (event) => {
      const contents = duck.window.webContents
      if (!contents.isDestroyed()) contents.send(IPC.play, event)
    },
    quiet: () => fullscreen !== 'normal' || busyNow() || breaks.busy || talk.isOpen,
  })
  fireworks = show
  const songs = carols
  newYear = new NewYearService({
    settings: () => settings,
    canCheer: () =>
      duck.window.isVisible() &&
      fullscreen === 'normal' &&
      !busyNow() &&
      !breaks.busy &&
      !talk.isOpen &&
      !bubble.asking &&
      !tracker.focusing,
    say: (text) => bubble.say(text, settings.names.duck, duck.window.getBounds(), settings.scale),
    hush: () => bubble.close(),
    cheer: (year) => t('newYear.cheer', { year }),
    fireworks: (after) => show.start('midnight', after),
    sing: () => void songs.singThis(AULD_LANG_SYNE),
    soon: devNewYear,
    log: logInfo,
  })
  // 1.2.0 ("Cozy & Playful"): fishing, the laser, the jam, Ask the Duck, the note, presets and
  // Auto-Dress, care nudges, the Cozy Streak (main/play.ts). Main owns every roll and cap.
  const playService = new PlayService({
    laserDot: (x) => floor.setLaserDot(x),
    duck,
    bubble,
    catalog,
    economy,
    progression,
    settings: () => settings,
    applySettings,
    wear: async (loadout) => {
      settings = { ...settings, loadout }
      await saveSettings(storage, settings)
      duck.window.webContents.send(IPC.loadout, loadout)
      friendsNetChanged()
    },
    owned: () => progress.ownedSet,
    t: (key, vars) => t(key, vars),
    earnAmount: (source, amount) => paid(source, points.earnAmount(source, amount)),
    earn: (source) => earn(source),
    record: (event) => progress.record(event),
    count: (stat) => progression.count(stat),
    canTalk: () => canTalk(),
    quiet: () => fullscreen !== 'normal' || busyNow() || breaks.busy || talk.isOpen,
    focusWork: () => tracker.focusing,
    idleSeconds: () => powerMonitor.getSystemIdleTime(),
    raining: () => isRainy(weather.kind),
    minisCheer: () => {
      for (const friend of friends) if (friend.cheer()) return
    },
    plantSeed: (raining) => garden.plantSeed(Date.now(), raining),
    clearToys: () => {
      snacks.clear()
      ball.takeAway()
      soap.end()
    },
    closePanel: () => panel.closeUnlessPinned(),
    panelChanged: (view) => panel.webContents?.send(IPC.playView, view),
    currentApp: () => tracker.currentApp,
    musicPlaying: async () => {
      if (!nowPlaying) return undefined
      return listeningTo(await nowPlaying()) !== undefined
    },
    focus: {
      left: () => tracker.focusLeft,
      togglePause: () => tracker.togglePause(),
      extend: (minutes) => tracker.extendFocus(minutes),
    },
    duckName: () => settings.names.duck,
    scale: () => settings.scale,
  })
  play = playService
  // Picked up mid-song: the carol stops (as the 1.2.0 toys do).
  const grabbed = duck.onGrab
  duck.onGrab = () => {
    grabbed()
    carols?.stop()
    snowballs?.stop()
    fireworks?.stop()
  }
  ball.bestCombo = progression.bestKeepyUppy
  // Keepy-uppy: every airborne hit counts (main/ball-play.ts); the duck shows the combo.
  ball.onCombo = (combo, newBest) => {
    progression.keepyUppy(combo)
    if (combo === 5) progress.record('combo-5')
    if (combo === 10) progress.record('combo-10')
    if (combo === COMBO_JETPACK) progression.count('combo-15')
    const party = newBest && combo >= COMBO_PARTY_FROM
    duck.window.webContents.send(IPC.play, { kind: 'combo', combo, party })
  }
  // An airborne ball coming down by the duck's head gets headbutted back up (when it can).
  ball.headZone = () => {
    if (!duck.canLaunch || duck.busyMoving || playService.fishingOn || playService.laserOn)
      return undefined
    const at = duck.window.getBounds()
    const scale = settings.scale
    return {
      x: duck.middleX,
      top: at.y + 2 * scale,
      bottom: at.y + 22 * scale,
      reach: 16 * scale,
    }
  }
  // Asleep, the connection may have died without a word: look at it at once.
  powerMonitor.on('resume', () => friendsNet.wake())
  powerMonitor.on('unlock-screen', () => friendsNet.wake())
  // Messages left unread last time.
  setTimeout(() => letters.look(), WELCOME_DELAY_MS)

  registerIpc({
    dashboard,
    friendsNet,
    visitor,
    letters,
    letterWindow,
    friendOf: (sender) => friends.find((friend) => friend.owns(sender)),
    config,
    equip,
    companions: companionsView,
    toggleCompanion: toggleFriend,
    buyRocket,
    tricks,
    earn,
    feed,
    feedHandful,
    throwBall,
    blowBubbles,
    soap,
    smokeBar: () => {
      const now = Date.now()
      return {
        level: Math.round(levelAt(smokeBar, now)),
        refuses: refusesCigar(smokeBar, now),
        okInMs: msUntilCigarOk(smokeBar, now),
      }
    },
    ate,
    treatDropped,
    duckSleeping,
    sniffed,
    duck,
    panel,
    pill,
    snacks,
    ball,
    progress,
    progression,
    activity,
    settings: settingsControls,
    breaks,
    talk,
    updates,
    bubble,
    play: playService,
    floor,
    duckMenu: () => showDuckMenu(t, duck.window, () => panel.toggle(), playMenu(), friendsAway),
    visitAsked: () => setFriendsAway(false),
  })

  buildTray()
  started = true
  playService.sync()
  dressSoon()
  friendsNet.sync()
  // First run: three tips, one bubble each. Ignoring one ends them (no nagging).
  const tip = (index: number) => {
    const key = FIRST_RUN_TIPS[index]
    if (!key || !canTalk()) return
    const last = index === FIRST_RUN_TIPS.length - 1
    bubble.ask(
      t(key, { name: settings.names.duck }),
      settings.names.duck,
      duck.window.getBounds(),
      settings.scale,
      [t(last ? 'bubble.ok' : 'tip.next')],
      (answer) => {
        if (answer !== undefined && !last) tip(index + 1)
      },
    )
  }
  if (firstRun || (!app.isPackaged && process.env.BUDDY_FIRST_RUN === '1'))
    setTimeout(() => tip(0), FIRST_TIP_DELAY_MS)
  logInfo('Started')
  // A little after start (not in the middle of the welcome): the one-time update question.
  setTimeout(askAutoCheck, ASK_UPDATES_DELAY_MS)
  setTimeout(tryBloom, BLOOM_START_DELAY_MS)
  // Dev only: open the talk box at start, for probes (the tray can't be clicked from a script).
  if (!app.isPackaged && process.env.BUDDY_OPEN_TALK === '1')
    setTimeout(() => talk.open(duck.window.getBounds(), settings.names.duck), 3000)
  // Dev only: soap bubbles every few seconds (`BUDDY_BUBBLES`), skipped while the duck is busy.
  const bubblesEvery = bubblesEveryMsFromEnv()
  if (bubblesEvery) setInterval(() => void blowBubbles(), bubblesEvery)
  app.on('second-instance', () => panel.open())
  app.on('before-quit', () => {
    clearInterval(fullscreenTimer)
    // One failing step (a tray that won't go on some Linux desktop) mustn't skip the others.
    const steps = [
      () => tray?.destroy(),
      () => bubble.close(),
      () => talk.close(),
      () => {
        for (const friend of friends) friend.setEnabled(false)
      },
      () => ball.takeAway(),
      () => soap.stop(),
      () => floor.close(),
      () => carols?.close(),
      () => snowballs?.stop(),
      () => fireworks?.stop(),
      () => newYear?.close(),
      () => play?.stop(),
      () => weather.stop(),
      () => progression.stop(),
      () => tricks.stop(),
      () => friendsNet.stop(),
      () => visitor.close(),
    ]
    for (const step of steps) {
      try {
        step()
      } catch (error) {
        logError('Closing down failed', error)
      }
    }
  })
  // Write any batched points before the app goes away.
  // The quit must always finish: a copy left running with no windows and no tray still holds the
  // single-instance lock, and then the duck "won't start any more" (issue #5, Ubuntu). So a
  // throwing stop can't cancel it, and a save that hangs gets QUIT_DEADLINE_MS before a hard exit.
  let flushed = false
  let quitting = false
  app.on('will-quit', (event) => {
    if (flushed) return
    event.preventDefault()
    if (quitting) return
    quitting = true
    for (const stop of [() => tracker.stop(), () => breaks.stop(), () => updates.stop()]) {
      try {
        stop()
      } catch (error) {
        logError('Stopping before quit failed', error)
      }
    }
    // Not cleared: it also covers the second app.quit() below being held up. If the app is gone
    // by then, so is the timer.
    setTimeout(() => {
      logWarn('Quitting took too long: exiting anyway')
      app.exit(0)
    }, QUIT_DEADLINE_MS)
    flushAll()
      .catch((error) => logError('Saving before quit failed', error))
      .finally(() => {
        flushed = true
        logInfo('Quit')
        app.quit()
      })
  })
}

// Saves live in %APPDATA%\desktop-buddy in every build. Pinned, because an installed build is
// named "DesktopBuddy" (productName) and Electron would otherwise move them to a new folder.
app.setPath('userData', join(app.getPath('appData'), 'desktop-buddy'))

// Dev-only: `BUDDY_DATA_DIR` keeps test runs away from the real saves (points, items, quests).
// It also gets its own single-instance lock, so a test app can run next to the real one.
if (!app.isPackaged && process.env.BUDDY_DATA_DIR)
  app.setPath('userData', process.env.BUDDY_DATA_DIR)

// Dev-only experiment: `BUDDY_NO_GPU=1` draws without the GPU, to measure what the walk costs.
if (!app.isPackaged && process.env.BUDDY_NO_GPU === '1') app.disableHardwareAcceleration()

// Every page runs in one renderer process instead of one each: a page costs ~20-25 MB less
// (docs/ARCHITECTURE.md). They are all our own local pages, still sandboxed and isolated from Node.
// The price: a crash takes every page at once, so every window recovers or closes (main/revive.ts).
// Dev-only: `BUDDY_MANY_PROCESSES=1` goes back to one each, to compare.
if (app.isPackaged || process.env.BUDDY_MANY_PROCESSES !== '1')
  app.commandLine.appendSwitch('process-per-site')

// The local log (main/log.ts): lifecycle and errors only, in <userData>/logs.
initLog(app.getPath('userData'))
logInfo(
  `DesktopBuddy ${app.getVersion()} starting (${process.platform} ${process.arch}, Electron ${process.versions.electron})`,
)
// Logged, and the app carries on (as it would after Electron's own error box).
process.on('uncaughtException', (error) => logError('Uncaught exception', error))
process.on('unhandledRejection', (reason) => logError('Unhandled promise rejection', reason))
// Which page only (from its URL), never what it showed.
app.on('render-process-gone', (_event, contents, details) => {
  if (details.reason === 'clean-exit') return
  const page = pageOfUrl(contents.getURL())
  logWarn(`The ${page} page went away: ${details.reason} (exit code ${details.exitCode})`)
})
app.on('child-process-gone', (_event, details) => {
  if (details.reason === 'clean-exit') return
  const name = details.name ?? details.serviceName ?? ''
  logWarn(
    `A ${details.type} process ${name} went away: ${details.reason} (exit code ${details.exitCode})`,
  )
})

app.setAppUserModelId('dev.desktopbuddy.app')

// Linux: run on X11 (XWayland on Wayland desktops such as Fedora's and Ubuntu's). Under native
// Wayland an app can't place its own windows, keep them on top or read the cursor, which the duck
// needs. Electron chooses its Ozone platform before the main script runs, so appendSwitch() is too
// late (Electron 45 still starts on Wayland, where the GPU process can crash on some drivers).
// The .deb/.rpm menu entry and the autostart file already pass the switch; anything else (a
// terminal, an AppImage, a 1.0.0 autostart file) restarts once with it on the command line.
let restartingOnX11 = false
if (
  process.platform === 'linux' &&
  !process.env.BUDDY_WAYLAND &&
  (process.env.WAYLAND_DISPLAY || process.env.XDG_SESSION_TYPE === 'wayland') &&
  !process.argv.includes(X11_SWITCH) &&
  !process.env.BUDDY_X11_RELAUNCHED
) {
  if (app.isPackaged) {
    logInfo('Wayland session: restarting on X11')
    restartingOnX11 = true
    process.env.BUDDY_X11_RELAUNCHED = '1' // the new copy inherits it, so this can't loop
    app.relaunch({
      // An AppImage's own files vanish when this copy exits (its mount goes), so restart the
      // .AppImage file itself, which mounts afresh.
      execPath: process.env.APPIMAGE || process.execPath,
      args: [...process.argv.slice(1), X11_SWITCH],
    })
    app.exit(0)
  } else {
    // A relaunched dev copy would escape electron-vite and keep the single-instance lock.
    logWarn('Wayland session: run `npm run dev:x11` so the duck can place its windows')
  }
}

// app.exit() returns before this copy is gone: it must not take the lock or start the duck.
if (restartingOnX11) {
  // the X11 copy takes over
} else if (app.requestSingleInstanceLock()) {
  start().catch((error) => {
    logError('DesktopBuddy failed to start', error)
    // Not a silent exit: say so, plainly, and where the details are. (English: the settings,
    // and so the language, may be what failed.)
    const where = logPath()
    dialog.showErrorBox(
      'DesktopBuddy could not start',
      'Something went wrong while the duck was starting, so it has closed.\n\n' +
        'Your points, items and settings are still saved on this PC.' +
        (where ? `\n\nDetails are in the log file:\n${where}` : ''),
    )
    app.exit(1)
  })
} else {
  app.quit()
}
