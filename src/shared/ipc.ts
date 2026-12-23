import type { TrickId } from '../core/anim/tricks'
import type { AppContextKind } from '../core/behavior/app-context'
import type { FishingPhase } from '../core/behavior/fishing'
import type { LaserPose } from '../core/behavior/laser'
import type { BehaviorState } from '../core/behavior/machine'
import type { DayForecast, RainAlert } from '../core/care/forecast'
import type { FriendState } from '../core/care/friend'
import type { WeatherKind } from '../core/care/weather'
import type { Rarity, Slot } from '../core/catalog/catalog'
import type { OutfitPreset } from '../core/catalog/presets'
import type { AchievementView } from '../core/economy/achievements'
import type { CapBar, EarnLogEntry } from '../core/economy/earn-log'
import type { MiniChance } from '../core/economy/eggs'
import type { RarityChance } from '../core/economy/gifts'
import type { LevelProgress } from '../core/economy/levels'
import type { QuestView } from '../core/economy/quests'
import type { Reward } from '../core/economy/rewards'
import type { AlbumSetView } from '../core/economy/sets'
import type { YearRecap } from '../core/economy/year-recap'
import type { FriendsAction } from '../core/friends/actions'
import type {
  Breaks,
  DuckPrefs,
  Names,
  Settings,
  SettingsPatch,
  Theme,
} from '../core/settings/settings'
import type { BubblePlan } from '../core/toys/bubbles'
import type { ShowKind } from '../core/toys/fireworks'
import type { Snack } from '../core/toys/snacks'
import type { AppHistory, ScreenTimeDay } from '../core/tracker/screen-time'
import type { Category, DaySummary, Streak } from '../core/tracker/summary'
import type { WeekTotals } from '../core/tracker/week-stats'
import type { Rect } from '../core/types'

/** Channel names shared by main, preload and renderers. */
export const IPC = {
  getConfig: 'buddy:get-config',
  setIgnoreMouse: 'duck:set-ignore-mouse',
  duckShape: 'duck:shape',
  dragStart: 'duck:drag-start',
  dragMove: 'duck:drag-move',
  dragEnd: 'duck:drag-end',
  walk: 'duck:walk',
  turned: 'duck:turned',
  fall: 'duck:fall',
  rocket: 'duck:rocket',
  lie: 'duck:lie',
  buyBoost: 'panel:buy-boost',
  doTrick: 'panel:do-trick',
  trick: 'duck:trick',
  trickPlayed: 'duck:trick-played',
  tricks: 'duck:tricks',
  openPanel: 'duck:open-panel',
  panelClose: 'panel:close',
  panelSetPinned: 'panel:set-pinned',
  equip: 'panel:equip',
  loadout: 'duck:loadout',
  earn: 'duck:earn',
  points: 'buddy:points',
  feed: 'panel:feed',
  feedHandful: 'panel:feed-handful',
  throwBall: 'panel:throw-ball',
  fed: 'duck:fed',
  refused: 'duck:refused',
  ate: 'duck:ate',
  treatDropped: 'duck:treat-dropped',
  duckSleep: 'duck:sleep',
  sniffed: 'duck:sniffed',
  chase: 'duck:chase',
  snackClick: 'snack:click',
  store: 'panel:store',
  storeChanged: 'panel:store-changed',
  openGift: 'panel:open-gift',
  buyFeatured: 'panel:buy-featured',
  claimSeasonal: 'panel:claim-seasonal',
  claimQuest: 'panel:claim-quest',
  progression: 'panel:progression',
  progressionChanged: 'panel:progression-changed',
  claimReward: 'panel:claim-reward',
  hatchEgg: 'panel:hatch-egg',
  friendsView: 'panel:friends-view',
  friendsDo: 'panel:friends-do',
  friendsChanged: 'panel:friends-changed',
  activityToday: 'panel:activity-today',
  activityStats: 'panel:activity-stats',
  activityScreenTime: 'panel:activity-screen-time',
  activityAppHistory: 'panel:activity-app-history',
  activitySetEnabled: 'panel:activity-set-enabled',
  activitySetCategory: 'panel:activity-set-category',
  activitySetIgnored: 'panel:activity-set-ignored',
  activityErase: 'panel:activity-erase',
  activityExport: 'panel:activity-export',
  focusStart: 'panel:focus-start',
  focusStop: 'panel:focus-stop',
  duckPrefs: 'duck:prefs',
  settingsGet: 'panel:settings-get',
  settingsSet: 'panel:settings-set',
  settingsSetAutostart: 'panel:settings-set-autostart',
  settingsExport: 'panel:settings-export',
  settingsErase: 'panel:settings-erase',
  care: 'duck:care',
  weather: 'duck:weather',
  friendState: 'friend:state',
  visitorShow: 'visitor:show',
  visitorHover: 'visitor:hover',
  visitorGrab: 'visitor:grab',
  visitorDrop: 'visitor:drop',
  visitorMenu: 'visitor:menu',
  friendHover: 'friend:hover',
  friendGrab: 'friend:grab',
  friendDrop: 'friend:drop',
  friendMenu: 'friend:menu',
  companions: 'panel:companions',
  dashboard: 'panel:dashboard',
  toggleCompanion: 'panel:toggle-companion',
  smokeBar: 'panel:smoke-bar',
  signAnswer: 'sign:answer',
  bubbleAnswer: 'bubble:answer',
  talkTyped: 'talk:typed',
  talkLine: 'talk:line',
  talkDone: 'talk:done',
  updateGet: 'panel:update-get',
  updateCheck: 'panel:update-check',
  updateDownload: 'panel:update-download',
  updateInstall: 'panel:update-install',
  updateChanged: 'panel:update-changed',
  blowBubbles: 'panel:blow-bubbles',
  blow: 'duck:blow',
  blowAnswer: 'duck:blow-answer',
  soapPlan: 'soap:plan',
  soapPop: 'soap:pop',
  soapHover: 'soap:hover',
  soapShape: 'soap:shape',
  // 1.2.5 (Christmas): the floor strip along the taskbar (snow, the laser dot, snowmen).
  /** Main → floor page: what to draw (FloorView). */
  floorView: 'floor:view',
  /** Floor page → main: the cursor is over a snowman (true) or left it. */
  floorHover: 'floor:hover',
  /** Floor page → main: a snowman was clicked (its index in the view). */
  floorPop: 'floor:pop',
  /** Main → snowball page: it landed, splat (true), or a new ball is in the air (false). */
  snowballBurst: 'snowball:burst',
  // 1.2.0 ("Cozy & Playful"): main owns every roll, window, cap and cooldown.
  fishingStart: 'toy:fishing-start',
  fishingReel: 'toy:fishing-reel',
  /** The fishing button (reel page) was pressed. */
  reelCatch: 'reel:catch',
  /** Main → reel page: a fish is biting (true) or not. */
  reelBite: 'reel:bite',
  fishingCancel: 'toy:fishing-cancel',
  laserToggle: 'toy:laser-toggle',
  jamToggle: 'toy:jam-toggle',
  jamTap: 'toy:jam-tap',
  askDuck: 'toy:ask-duck',
  noteSet: 'note:set',
  noteClear: 'note:clear',
  noteCopy: 'note:copy',
  focusQuickAction: 'focus:quick-action',
  debugComplete: 'debug:complete',
  debugPreviewSpecs: 'debug:preview-specs',
  presetSave: 'panel:preset-save',
  presetWear: 'panel:preset-wear',
  playView: 'panel:play-view',
  panelGo: 'panel:go',
  play: 'duck:play',
  duckHover: 'duck:hover',
  /** The duck was clicked while a friend's message waits. */
  duckMail: 'duck:mail',
  letterSize: 'letter:size',
  letterPick: 'letter:pick',
  duckMenu: 'duck:menu',
  bubbleHover: 'bubble:hover',
} as const

/** The toys and moments of 1.2.0, as main tells the duck page (it only draws them). */
export type PlayEvent =
  /** A friend's message waits: an envelope on the duck. */
  | { readonly kind: 'mail'; readonly on: boolean }
  | { readonly kind: 'fish'; readonly phase: FishingPhase; readonly item: string | null }
  | { readonly kind: 'fish-off' }
  | {
      readonly kind: 'laser'
      readonly pose: LaserPose
      readonly facing: 1 | -1
      readonly dot: boolean
    }
  | { readonly kind: 'laser-off' }
  | { readonly kind: 'jam'; readonly on: boolean }
  | { readonly kind: 'think' }
  /** A keepy-uppy hit: the combo so far, and whether it's a new best worth a party. */
  | { readonly kind: 'combo'; readonly combo: number; readonly party: boolean }
  /** Peeking past an outer screen edge (on), or back (off: it turns and walks back). */
  | { readonly kind: 'peek'; readonly on: boolean }
  | { readonly kind: 'care'; readonly nudge: 'water' | 'stretch' }
  | { readonly kind: 'context'; readonly app: AppContextKind }
  | { readonly kind: 'music'; readonly on: boolean }
  /** Rubber-duck debug: the dev specs on (render only, never saved), and a nod per step. */
  | { readonly kind: 'specs'; readonly on: boolean }
  | { readonly kind: 'nod' }
  /** A note in its beak (or not), and a happy nod when it's done. */
  | { readonly kind: 'note'; readonly on: boolean; readonly done?: boolean }
  | { readonly kind: 'cozy'; readonly days: number }
  /** A flower planted in the rain is about to bloom: a few sparkles round it. */
  | { readonly kind: 'sparkles' }
  /** Prefs from Settings that only the page uses. */
  | { readonly kind: 'curiosity'; readonly on: boolean }
  /** 1.2.5: a snowball thrown towards `facing` (the duck winds up and throws), and its splat. */
  | { readonly kind: 'throw'; readonly facing: 1 | -1 }
  | { readonly kind: 'snowball-hit' }
  /** 1.2.5: a Christmas carol starts (its id in core/sound/carols.ts), or stops (null). */
  | { readonly kind: 'carol'; readonly id: string | null }
  /** 1.2.5: the snowball it pushes along the snow (1–4, growing), or none (0). */
  | { readonly kind: 'snowball'; readonly size: 0 | 1 | 2 | 3 | 4 }
  /** New Year update: fireworks start over the duck (the pops follow the seed), or stop early. */
  | { readonly kind: 'fireworks'; readonly seed: number; readonly show: ShowKind }
  | { readonly kind: 'fireworks-off' }

/** 1.2.5: what the floor strip along the taskbar draws (all in logical px from its left). */
export interface FloorView {
  /** The duck's pixel scale (the strip is drawn at it). */
  readonly scale: number
  /** The snow's depth per column; empty when the taskbar snow is off. */
  readonly snow: readonly number[]
  /** The laser dot's column while the game is on and the duck isn't on it, else null. */
  readonly dot: number | null
  /** Snowmen standing on the snow: their middle column. */
  readonly snowmen: readonly { readonly x: number; readonly wave: boolean }[]
  /** A snowman that was just knocked over: its middle column (a burst of snow). */
  readonly burst: number | null
}

/** What the panel shows of the 1.2.0 toys and keepsakes. */
export interface PlayView {
  readonly fishing: boolean
  readonly laser: boolean
  readonly jam: boolean
  readonly note: string | null
  readonly presets: readonly (OutfitPreset | null)[]
  readonly autoDress: Settings['autoDress']
  /** Fisherman's Log: catches by id, and the table with its odds (no hidden odds). */
  readonly fishingLog: Readonly<Record<string, number>>
  readonly catches: readonly {
    readonly id: string
    readonly percent: number
    readonly points: number
  }[]
  readonly bestKeepyUppy: number
  readonly cozyDays: number
  /** App-aware props need Windows (and activity tracking). */
  readonly appAwareAvailable: boolean
}

/** Starting a toy from the panel or the tray. */
export type ToyResult = 'ok' | 'busy'

/** What a renderer needs to know at startup. */
export interface AppConfig {
  readonly scale: number
  readonly language: Settings['language']
  readonly loadout: Loadout
  /** Points balance right now (updates arrive through `onPoints`). */
  readonly points: number
  /** Sound volume, 0 = silent. */
  readonly volume: number
  /** What the duck does on its own. */
  readonly duck: DuckPrefs
  readonly theme: Theme
  /** Too many coffees yesterday: the duck starts the day tired (core/toys/coffee.ts). */
  readonly tired: boolean
  /** Dev only: snow even when it isn't December (`BUDDY_SNOW=1`). */
  readonly snow: boolean
  /** The Settings switch: snow in December (off: never). */
  readonly decemberSnow: boolean
  /**
   * Linux: click-through works by shaping the duck window to its pixels (`duck.setShape`), since
   * mouse forwarding is Windows/macOS only. False on Windows, which uses `setIgnoreMouse`.
   */
  readonly shapeClickThrough: boolean
  /** Opt-in weather right now (rain or snow: the umbrella); undefined when off or unknown. */
  readonly weather?: WeatherKind
  /** Dev-only (`BUDDY_PIN_STATE`, unpackaged builds): keep the duck in one state, for perf runs. */
  readonly pinState?: BehaviorState
  /**
   * The tricks the duck may do by itself after being happy: the ones learned (the parade only
   * while a mini is out). Updates arrive through `duck.onTricks`.
   */
  readonly tricks: readonly TrickId[]
  /** 1.2.0: a note in its beak, the cursor-curiosity switch, the Cozy Streak days. */
  readonly note?: boolean
  readonly cursorCuriosity?: boolean
  readonly cozyDays?: number
}

/** What the duck wears: catalog ids (see assets/economy/catalog.json). */
export type Loadout = Settings['loadout']

/** Where the Friends connection stands. */
export type FriendsConnection =
  | 'off'
  | 'no-relay'
  | 'no-room'
  | 'connecting'
  | 'online'
  | 'offline'
  | 'full'

/** One friend's duck, as shown on the Friends screen. */
export interface FriendView {
  readonly member: string
  readonly name: string
  readonly look?: Loadout
  /** 'offline': its app is not connected; 'unknown': it shares no presence. */
  readonly presence: 'here' | 'away' | 'offline' | 'unknown'
  readonly focusing: boolean
  readonly music?: { readonly song?: string }
  readonly muted: boolean
  readonly visiting: boolean
  readonly lastMessage?: { readonly text?: string; readonly wave?: boolean; readonly at: number }
}

/** One of today's messages (no text = a wave). */
export type FriendsLine =
  | {
      readonly mine: true
      readonly sent: number
      readonly text?: string
      readonly delivered: boolean
      readonly later?: boolean
      readonly seenBy: readonly string[]
    }
  | { readonly mine: false; readonly sent: number; readonly name: string; readonly text?: string }

export interface FriendsView {
  readonly enabled: boolean
  /** The relay address set by the user (empty = the built-in one). */
  readonly relay: string
  readonly defaultRelay: string
  /** The room's invite code (empty = in no room). */
  readonly invite: string
  readonly connection: FriendsConnection
  readonly share: Settings['friends']['share']
  readonly keepMessages: boolean
  readonly together: boolean
  readonly friends: readonly FriendView[]
  readonly maxMembers: number
  /** Today's messages both ways, oldest first. */
  readonly today: readonly FriendsLine[]
  /** What friends see of you now (only while connected). */
  readonly seen?: {
    readonly presence?: 'here' | 'away'
    readonly focusing?: boolean
    readonly music?: { readonly song?: string }
  }
}

/** What the visiting duck's page draws. */
export interface VisitorView {
  /** Something it does now; `n` changes each time, so the page plays it once. */
  readonly act?: { readonly kind: 'hop' | 'snack'; readonly n: number }
  readonly name: string
  readonly look: Loadout
  readonly music?: { readonly song?: string }
  /** Away from their PC (or offline): it sits. */
  readonly away: boolean
  /** A message, shown for a few seconds. */
  readonly say?: string
  /** The duck's offset from the window's middle (px), at a screen's edge. */
  readonly shift?: number
}

export type FriendsResult =
  | { readonly ok: true; readonly view: FriendsView }
  | {
      readonly ok: false
      readonly reason: 'code' | 'relay' | 'offline' | 'empty'
      readonly view: FriendsView
    }

/** What the duck page may ask to earn for. Throws (`play`) are detected by main itself. */
/** The mini friends out with your duck (Bag, Friends tab), and what they add to the points. */
export interface CompanionsView {
  /** The minis out now (item ids, at most `max`). */
  readonly out: readonly string[]
  readonly max: number
  /** What playing with the duck pays now: 1 + every bonus. */
  readonly multiplier: number
  /** Each mini's own bonus (0.5 = +50%), by item id. */
  readonly bonus: Readonly<Record<string, number>>
}

export type EarnSource = 'click' | 'pet'
export const EARN_SOURCES: readonly EarnSource[] = ['click', 'pet']

/**
 * Home's points corner: what each capped source paid today against its limit (raised by the
 * minis), what came from elsewhere, and the last few earns with why some paid nothing.
 */
export interface DashboardView {
  readonly bars: readonly CapBar[]
  /** What the minis out multiply play by (1 = none). */
  readonly multiplier: number
  /** Today's points from the sources without a daily limit (quests, focus, active time…). */
  readonly other: Readonly<Record<string, number>>
  /** Everything earned today. */
  readonly total: number
  readonly log: readonly EarnLogEntry[]
  /** The minis out now (item ids), and how many may be. */
  readonly minis: readonly string[]
  readonly maxMinis: number
  /** Time at the PC before the next break sign (ms); absent when breaks are off. */
  readonly untilBreak?: number
  readonly mood: 'happy' | 'sleepy' | 'peckish' | 'hungry'
  /** New Year update: the year with the duck, from 26 December to 7 January (if it had any). */
  readonly recap?: YearRecap
}

/** Points news: `granted` points just came from `source`; `balance` is the new total. */
export interface PointsEvent {
  readonly source: string
  readonly granted: number
  readonly balance: number
  /** This earn just filled today's limit for the source (the duck shows MAX once). */
  readonly capped?: boolean
}

/** A gift box as the Store shows it: price, the real odds, and how far off the guarantee is. */
export interface BoxView {
  readonly id: string
  readonly price: number
  readonly odds: readonly RarityChance[]
  readonly pity: { readonly rarity: Rarity; readonly left: number }
  /** The longer guarantee for the top rarity (royal: exotic within N opens), if the box has one. */
  readonly jackpot?: { readonly rarity: Rarity; readonly left: number }
  /** Chance (0..1) that an open also holds an egg. */
  readonly egg?: number
  /** Items of the rolled rarity you don't own yet come first. */
  readonly newFirst?: boolean
}

/** Everything the Store, Quests and Bag screens need. Main sends a fresh one on every change. */
export interface StoreView {
  /** Catalog ids the player owns (the Bag shows the rest as locked). */
  readonly owned: readonly string[]
  readonly boxes: readonly BoxView[]
  /** The free gift opens this box; ready from `readyAt` (epoch ms, 0 = now). */
  readonly freeGift: { readonly box: string; readonly readyAt: number }
  /** The first item on today's shelf (kept for older screens: use `shelf`). */
  readonly featured?: { readonly id: string; readonly price: number }
  /** Today's shelf: one common–uncommon, one rare and one epic item, at fixed prices. */
  readonly shelf: readonly { readonly id: string; readonly price: number }[]
  /** This month's free seasonal item (the Christmas skin in December), while not owned. */
  readonly seasonal?: { readonly id: string; readonly item: string }
  /** The Rocket Boost: its price and what each edge hit pays, up to `maxHits` hits. */
  readonly rocket: {
    readonly price: number
    readonly pointsPerHit: number
    readonly maxHits: number
  }
  readonly quests: readonly QuestView[]
}

/** What came out of a gift box. A duplicate is paid back as `refund` points. */
export type GiftResult =
  | {
      readonly ok: true
      readonly item: string
      readonly rarity: Rarity
      readonly duplicate: boolean
      readonly refund: number
      /** The pity guarantee decided this one. */
      readonly pity: boolean
      /** The box also held an egg (it is warming up now). */
      readonly egg?: boolean
    }
  | { readonly ok: false; readonly reason: 'points' | 'not-ready' }

export type BuyResult =
  | { readonly ok: true; readonly item: string }
  | { readonly ok: false; readonly reason: 'points' | 'owned' }

/** What can be claimed on the progression screens (economy 2.0). */
export type RewardKind = 'level' | 'achievement' | 'set' | 'stamps' | 'early-bird'

/** What a claim paid out. */
export type ClaimResult =
  | {
      readonly ok: true
      readonly points: number
      /** Boxes the reward opened, as the Store shows an open. */
      readonly gifts: readonly Extract<GiftResult, { ok: true }>[]
      readonly eggs: number
      /** An exclusive item or `trick:<name>` (an item arrives once an update adds it). */
      readonly unlock?: string
    }
  | { readonly ok: false; readonly reason: 'not-ready' | 'claimed' | 'unknown' }

export type HatchResult =
  | { readonly ok: true; readonly item?: string; readonly points: number }
  | { readonly ok: false; readonly reason: 'not-ready' | 'unknown' }

/** Bond level, achievements, album sets, stamp card, eggs and the early-bird gift. */
export interface ProgressionView {
  readonly level: LevelProgress
  /** Every level's reward: reached (claimable) or not, and claimed. */
  readonly levels: readonly {
    readonly level: number
    readonly xp: number
    readonly reward: Reward
    readonly reached: boolean
    readonly claimed: boolean
  }[]
  readonly achievements: readonly AchievementView[]
  readonly sets: readonly AlbumSetView[]
  readonly stamps: {
    /** Stamps so far (lifetime; one per day the app was opened). */
    readonly count: number
    readonly every: number
    /** Full cards not claimed yet. */
    readonly claimable: number
    /** The reward of the next card to claim (or to fill). */
    readonly next: Reward
  }
  readonly eggs: {
    readonly list: readonly {
      readonly id: number
      readonly minutes: number
      readonly ready: boolean
    }[]
    readonly hatchMinutes: number
    /** What an egg would hatch into now, with the exact chances (empty: every mini owned). */
    readonly odds: readonly MiniChance[]
    /** Paid instead when every mini is owned. */
    readonly allOwnedPoints: number
  }
  /** For players from before 1.0.0. */
  readonly earlyBird: {
    readonly eligible: boolean
    readonly claimed: boolean
    readonly reward: Reward
  }
  /** Exclusive items and tricks claimed so far. */
  readonly unlocks: readonly string[]
  /** Lifetime counters (pets, naps, focus sessions…). */
  readonly counters: Readonly<Record<string, number>>
}

/** The Today screen: tracking state, today's summary and the focus session. */
export interface TodayView {
  /** Activity tracking is on (opt-in). */
  readonly enabled: boolean
  /** The tracker can name apps; without it only active / idle / break time is recorded. */
  readonly appNames: boolean
  readonly summary: DaySummary
  /** Lowercase process names that are never recorded. */
  readonly ignore: readonly string[]
  /** A running focus session or Pomodoro cycle (works with tracking off too). */
  readonly focus?: {
    readonly phase: 'focus' | 'break' | 'long-break' | 'waiting'
    /** Which focus round (from 1); during a break, the round just finished. */
    readonly round: number
    readonly cycle: boolean
    readonly startedAt: number
    /** This phase's length. */
    readonly minutes: number
    /** The focus length the user picked. */
    readonly focusMinutes: number
    /** When this phase ends; none while waiting for the user to come back. */
    readonly endsAt?: number
    readonly label?: string
    /** Paused from the duck's mini-bar (1.2.0). */
    readonly paused?: boolean
  }
  /** Focus sessions finished today, oldest first (start = minute of the day). */
  readonly sessionsToday: readonly {
    readonly start: number
    readonly minutes: number
    readonly label?: string
  }[]
  /** Points for finishing a whole Pomodoro set, and how many rounds that is. */
  readonly cycleBonus: { readonly points: number; readonly rounds: number }
  readonly focusLengths: readonly number[]
  readonly pointsPerMinute: number
  /** Points for active time so far today, out of the daily cap. */
  readonly activePoints: { readonly earned: number; readonly cap: number }
}

/** The Stats screen: the last 7 days (oldest first), streaks and the week's top apps. */
export interface StatsView {
  readonly days: readonly {
    readonly day: number
    readonly activeMinutes: number
    readonly focusMinutes: number
    readonly sessions: number
  }[]
  readonly streak: Streak
  readonly topApps: readonly {
    readonly app: string
    readonly minutes: number
    readonly category: Category
  }[]
  /** The 7 days before these, summed (week against week). */
  readonly lastWeek: WeekTotals
  /** Focus minutes by weekday (Monday first) and hour, over the last 4 weeks. */
  readonly heat: readonly (readonly number[])[]
  /** Tracking is on (with it off, Stats shows a short card instead of empty charts). */
  readonly enabled: boolean
  /** Points earned per day, the last 14 days, oldest first (from the points history). */
  readonly points: readonly { readonly day: number; readonly points: number }[]
}

/** What the tracker itself knows for Stats (the rest is added by ActivityControls). */
export type TrackerStats = Omit<StatsView, 'enabled' | 'points'>

/** The Screen time tab: one day. */
export interface ScreenTimeView extends ScreenTimeDay {
  /** Tracking is on (with it off, old days still show but nothing new is added). */
  readonly enabled: boolean
  readonly today: number
  /** The oldest saved day, or undefined with none. */
  readonly firstDay?: number
  /** Mean active minutes of the 7 days before this one, counting days with any data. */
  readonly average?: number
}

/** What the duck page needs to know when the Settings screen changes something. */
export interface DuckLivePrefs {
  /** Pixel scale now in effect (the window was resized by main). */
  readonly scale: number
  /** What sounds play at (0 while muted). */
  readonly volume: number
  readonly duck: DuckPrefs
  /** Snow in December. */
  readonly snow: boolean
}

/** The Settings screen. Every change applies right away. */
export interface SettingsView {
  readonly scale: number
  readonly language: Settings['language']
  readonly volume: number
  readonly muted: boolean
  readonly snow: boolean
  /** 1.2.5: fallen snow along the taskbar in December, with the duck's trail. */
  readonly taskbarSnow: boolean
  /** 1.2.5: Christmas carols now and then in December. */
  readonly carols: boolean
  /** New Year update: the midnight countdown, fireworks and Auld Lang Syne. */
  readonly newYear: boolean
  readonly showPointsPill: boolean
  readonly theme: Theme
  readonly duck: DuckPrefs
  /** The break buddy (opt-in). */
  readonly breaks: Breaks
  /** The daily update check (opt-in). */
  readonly updates: Settings['updates']
  readonly names: Names
  readonly welcomeBack: boolean
  readonly quietInCalls: boolean
  readonly playInvites: boolean
  readonly jokes: boolean
  readonly longAppReminder: boolean
  readonly hungerTalk: boolean
  readonly weather: WeatherView
  /** The duck says when rain or snow is coming. */
  readonly weatherAlerts: boolean
  /** Fullscreen video: lie flat / leave / stay; games and other fullscreen apps: leave / stay. */
  readonly fullscreen: { readonly video: 'lie' | 'hide' | 'show'; readonly games: 'hide' | 'show' }
  /** Start with Windows. Only offered in an installed build (`available`). */
  readonly autostart: { readonly available: boolean; readonly enabled: boolean }
  readonly appVersion: string
  /** 1.2.0 */
  readonly careNudges: boolean
  readonly careNudgeMinutes: 45 | 60
  readonly appAwareProps: boolean
  /** App-aware props work on Windows only for now. */
  readonly appAwareAvailable: boolean
  readonly musicHeadbob: boolean
  readonly cursorCuriosity: boolean
  readonly autoDress: Settings['autoDress']
}

/**
 * The break buddy's news for the duck page: stare (break time, the user is still here), nag (a
 * soft quack: still typing), welcome (back from a real break) or calm (it lets it go for now).
 * Rubber-duck mode (core/care/listen.ts): listen (the talk box opened), scribble (a key was
 * pressed), nod (a line was finished) and listened (the box closed). Never any of the text.
 * bloom: a seed left behind grew into a flower; the duck sniffs it once it is free, then says
 * `sniffed`.
 */
export type CareEvent =
  | 'stare'
  | 'nag'
  | 'welcome'
  | 'calm'
  | 'listen'
  | 'scribble'
  | 'nod'
  | 'listened'
  | 'focus-on'
  | 'focus-off'
  | 'focus-done'
  | 'hungry'
  | 'friend-dance'
  /** A snack shared with a friend's visiting duck. */
  | 'friend-snack'
  | 'ball-kick'
  | 'focus-break'
  | 'focus-back'
  | 'bloom'
export const CARE_EVENTS: readonly CareEvent[] = [
  'stare',
  'nag',
  'welcome',
  'calm',
  'listen',
  'scribble',
  'nod',
  'listened',
  'focus-on',
  'focus-off',
  'focus-done',
  'hungry',
  'friend-dance',
  'friend-snack',
  'ball-kick',
  'focus-break',
  'focus-back',
  'bloom',
]

/** The weather line in Settings. */
export interface WeatherView {
  /** The city typed in Settings ('' = off). */
  readonly city: string
  readonly state: 'off' | 'checking' | 'ok' | 'notFound' | 'offline'
  /** The place Open-Meteo found ("Roma, Italia"). */
  readonly place?: string
  readonly kind?: WeatherKind
  /** When the weather was last read (epoch ms). */
  readonly checkedAt?: number
  /** The next days from today on (Home screen). */
  readonly days?: readonly DayForecast[]
  /** Rain or snow due in the next hours, while it's dry now. */
  readonly next?: RainAlert
  /** While it rains or snows now: when it stops (epoch ms), if the forecast reaches that far. */
  readonly raining?: { readonly stopsAt?: number; readonly snow: boolean }
}

export const WEATHER_KINDS: readonly WeatherKind[] = [
  'clear',
  'cloudy',
  'fog',
  'rain',
  'snow',
  'storm',
]

/** The break sign's buttons: "I'm finishing right now" or "☕ Just 10 more minutes". */
export type SignChoice = 'finish' | 'later'

/**
 * "Check for updates" (main/updates.ts): idle (not checked yet), checking, latest (up to date),
 * available (`version` can be downloaded), downloading (`percent`), ready (restart to install) or
 * error (offline, GitHub unreachable; try again).
 */
export interface UpdateView {
  /** Only an installed build can update itself. */
  readonly supported: boolean
  /** The version running now. */
  readonly current: string
  readonly state: 'idle' | 'checking' | 'latest' | 'available' | 'downloading' | 'ready' | 'error'
  readonly version?: string
  readonly percent?: number
  /** When GitHub last answered (epoch ms). */
  readonly checkedAt?: number
}

/** The smoke bar for the panel: 0..100, and whether (and how long) the duck refuses cigars. */
export interface SmokeBarView {
  readonly level: number
  readonly refuses: boolean
  /** Milliseconds until it takes a cigar again (0 when it would now). */
  readonly okInMs: number
}

/** Running after a snack (1 / -1, the way it faces), or 0 when the chase is called off. */
export type ChaseDirection = 1 | -1 | 0

/** Facing while walking; 0 = stand still. */
export type WalkDirection = 1 | -1 | 0

/** Main's flight news: took off (thrown, dropped, walked off a ledge), landed, or landed hard. */
/**
 * The Rocket Boost's show, for the duck page: the shocked stare, the lift-off, the burst, the cool
 * float down with sunglasses; `end` when it was cut short (grabbed).
 */
export type RocketPhase = 'shock' | 'lift' | 'boom' | 'cool' | 'end'
export const ROCKET_PHASES: readonly RocketPhase[] = ['shock', 'lift', 'boom', 'cool', 'end']

/** Buying a boost: done, too few points, or the duck can't go now (held, flying, on the sign). */
export type BoostResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'short' | 'busy' }

/**
 * Asking for a trick: it plays, it isn't learned yet, or the duck can't now (held, flying, eating,
 * on the sign, hidden, already doing one; a parade with no mini out).
 */
export type TrickResult = 'ok' | 'locked' | 'busy'
/** The duck page's answer to `duck.onTrick` (or news of a trick it started by itself: `ok`). */
export type TrickAnswer = Exclude<TrickResult, 'locked'>

/** Starting soap bubbles: on their way, or the duck can't now (held, eating, on a break…). */
export type SoapResult = 'ok' | 'busy'

/** What the soap page draws: this session's bubbles (core/toys/bubbles.ts). */
export interface SoapView {
  readonly plan: BubblePlan
  /** The way the duck faces: the bubbles float off in front of its beak. */
  readonly facing: 1 | -1
  /** How far into the session it is already (0 on the first load), ms. */
  readonly atMs: number
  /** Sound volume for the pop, 0 = silent. */
  readonly volume: number
  /** Linux: click-through by shaping the window (`soap.setShape`), as for the duck. */
  readonly shaped: boolean
}

/** A flight: it starts, maybe opens an umbrella (`float`) on the way down, then lands or hurts. */
export type FallEvent = 'start' | 'float' | 'land' | 'hurt'
export const FALL_EVENTS: readonly FallEvent[] = ['start', 'float', 'land', 'hurt']

/** The only surface the renderers get (exposed as `window.buddy` by the preload script). */
export interface BuddyApi {
  getConfig(): Promise<AppConfig>
  /** Points were earned or spent. Returns an unsubscribe function. */
  onPoints(listener: (event: PointsEvent) => void): () => void
  duck: {
    /** Click-through: true lets mouse events pass to the window underneath. */
    setIgnoreMouse(ignore: boolean): void
    /** Linux click-through: the window only exists over these rectangles (window px). */
    setShape(rects: readonly Rect[]): void
    dragStart(): void
    dragMove(): void
    dragEnd(): void
    /**
     * Starts (1 / -1) or stops (0) walking. Main owns the step timer, so a walking duck costs no
     * per-step IPC or renderer wakeups. Dragging stops the walk; send it again afterwards.
     * `stride` races (after a drink) at the same step rate, with bigger steps.
     */
    walk(direction: WalkDirection, stride?: number): void
    /** Main turned the duck around at an edge of the floor. Returns an unsubscribe function. */
    onTurned(listener: (direction: 1 | -1) => void): () => void
    /**
     * The duck took off ('start': thrown, dropped in mid-air, or walked off a taller monitor) or
     * came to rest ('land', or 'hurt' after a hard landing). Walking is paused while airborne;
     * send `walk` again after landing.
     */
    onFall(listener: (event: FallEvent) => void): () => void
    /** The Rocket Boost's show, phase by phase (main moves the window). */
    onRocket(listener: (phase: RocketPhase) => void): () => void
    /** A fullscreen video on its screen: lie flat out of the way (true) or get up (false). */
    onLie(listener: (lying: boolean) => void): () => void
    /**
     * Do this learned trick now (main checked the unlock): answer with `trickPlayed`, 'ok' if it
     * started, 'busy' if it can't now. Returns an unsubscribe function.
     */
    onTrick(listener: (id: TrickId) => void): () => void
    /** The tricks it may do by itself changed (one learned, a mini out or home). */
    onTricks(listener: (ids: readonly TrickId[]) => void): () => void
    /** A trick started ('ok', also one it chose itself after being happy) or couldn't ('busy'). */
    trickPlayed(id: TrickId, answer: TrickAnswer): void
    /** Volume or behavior switches changed in Settings. Returns an unsubscribe function. */
    onPrefs(listener: (prefs: DuckLivePrefs) => void): () => void
    /** The opt-in weather changed (undefined: off or unknown). Returns an unsubscribe function. */
    onWeather(listener: (kind: WeatherKind | undefined) => void): () => void
    /** The break buddy: stare, nag, welcome back or calm down. Returns an unsubscribe function. */
    onCare(listener: (event: CareEvent) => void): () => void
    /** The loadout changed (equipped from the Bag): redraw with the new outfit. */
    onLoadout(listener: (loadout: Loadout) => void): () => void
    /** Run after a snack (main moves the window), or stop (0). */
    onChase(listener: (direction: ChaseDirection) => void): () => void
    /**
     * The duck reached the snack: eat the bread / smoke the cigar, then call `ate`. `heavy`: a
     * cigar on a high smoke bar, so a hard cough with dizzy stars follows. `offset`: a half-eaten
     * piece picked up again resumes this far into its meal (core/toys/meal.ts), else 0.
     */
    onFed(listener: (snack: Snack, heavy: boolean, offset: number) => void): () => void
    /** A cigar was offered with a full smoke bar: the duck turns it down. */
    onRefused(listener: () => void): () => void
    /** The snack is finished. Main pays `snack` points once per snack the duck actually caught. */
    ate(): void
    /**
     * The meal was cut short (grabbed, petted, clicked): the piece drops with what is left of it
     * and the duck finishes it later. `elapsed`: ms into the meal's timeline.
     */
    treatDropped(elapsed: number): void
    /** The duck fell asleep (true) or woke up: the friend duck may nap next to it. */
    sleeping(asleep: boolean): void
    /**
     * The duck sniffed the flower main sent with the `bloom` care event (core/toys/garden.ts).
     * Main pays the one-time `flower` source only if a planted seed was really due.
     */
    sniffed(): void
    /**
     * Blow soap bubbles now (main checked the duck is on screen and free): answer with
     * `blowAnswer`, 'ok' and the way it faces if it started, 'busy' if it can't now.
     */
    onBlow(listener: () => void): () => void
    blowAnswer(answer: SoapResult, facing: 1 | -1): void
    /**
     * Asks for points for a click or a pet. Main applies the cooldowns and daily caps from
     * economy.json and answers through `onPoints` only when something was granted.
     */
    earn(source: EarnSource): void
    openPanel(): void
    /** 1.2.0: fishing, the laser, the jam, notes… as main tells it. Returns unsubscribe. */
    onPlay(listener: (event: PlayEvent) => void): () => void
    /** Right-clicked: main shows the duck's menu (Open panel, the toys, the note). */
    menu(): void
    /** Clicked while fishing: main judges whether a fish was biting. */
    fishingReel(): void
    /** A click during the Quack Jam (main keeps the jam alive and lets a mini answer). */
    jamTap(): void
    /** The cursor rests on the duck (true) or left it: the note or focus bubble opens. */
    hover(over: boolean): void
    /** Clicked while a message waits: open it. */
    mail(): void
  }
  panel: {
    close(): void
    setPinned(pinned: boolean): void
    /**
     * Wears `id` in `slot` (null takes the hat or glasses off). Main checks the id against the
     * catalog, saves it and tells the duck. Resolves to the loadout now in effect.
     */
    equip(slot: Slot, id: string | null): Promise<Loadout>
    /** The mini friends out now and the points bonus they give. */
    companions(): Promise<CompanionsView>
    /** Today's points by source, limits, and the last earns (Home). */
    dashboard(): Promise<DashboardView>
    /** Lets a mini out, or calls it home (at most `max` out). Main checks it is owned. */
    toggleCompanion(id: string): Promise<CompanionsView>
    /** Puts a snack in the user's hand, to drop or throw for the duck. */
    feed(snack: Snack): void
    /** Tosses a handful of bread pieces from the cursor; the duck eats them one by one. */
    feedHandful(): void
    /** Puts the ball in the user's hand; the duck chases and headbutts it once it lands. */
    throwBall(): void
    /** The duck blows soap bubbles to pop (free, like the ball); 'busy' when it can't now. */
    blowBubbles(): Promise<SoapResult>
    /** How full the duck's smoke bar is (core/toys/smoke-bar.ts). */
    smokeBar(): Promise<SmokeBarView>
    /** Store, quests and what the player owns. */
    store(): Promise<StoreView>
    /** Something in the store view changed (quest progress, a purchase). Returns unsubscribe. */
    onStore(listener: (view: StoreView) => void): () => void
    /** Opens a gift box by id, or the free gift ('free'). Main charges and rolls. */
    openGift(box: string): Promise<GiftResult>
    /** Buys an item on today's shelf at its fixed price (the first one without an id). */
    buyFeatured(id?: string): Promise<BuyResult>
    /** Takes this month's free seasonal item. */
    claimSeasonal(): Promise<BuyResult>
    /** Buys a boost (the rocket) and sets it off right away; nothing is spent if it can't go. */
    buyBoost(id: 'rocket'): Promise<BoostResult>
    /** Asks the duck for a trick it has learned (main checks the unlock and that it can now). */
    doTrick(id: TrickId): Promise<TrickResult>
    /** Claims a finished quest; resolves to the points paid (0 if it couldn't be claimed). */
    claimQuest(id: string): Promise<number>
    /** Bond level, achievements, album sets, stamps, eggs (economy 2.0). */
    progression(): Promise<ProgressionView>
    /** The progression view changed. Returns unsubscribe. */
    onProgression(listener: (view: ProgressionView) => void): () => void
    /**
     * Claims a reward: a level (`id` = the level number), an achievement or album set (its id),
     * the next full stamp card or the early-bird gift (no id). Main checks it is due.
     */
    claimReward(kind: RewardKind, id?: string | number): Promise<ClaimResult>
    /** Hatches a ready egg into a mini (by the odds shown). */
    hatchEgg(id: number): Promise<HatchResult>
    /** Main asks the open panel to show a screen (the duck menu's Hold a Note…). */
    onGo(listener: (screen: string) => void): () => void
    /** 1.2.0 toys, the note, outfit presets and the debug walkthrough. */
    play: {
      view(): Promise<PlayView>
      /** The play view changed (a catch, the note, a toy on or off). Returns unsubscribe. */
      onChange(listener: (view: PlayView) => void): () => void
      fishing(on: boolean): Promise<ToyResult>
      laser(on: boolean): Promise<ToyResult>
      jam(on: boolean): Promise<ToyResult>
      ask(): Promise<ToyResult>
      /** Hands the duck a note (null or empty: takes it back). */
      setNote(text: string | null): Promise<PlayView>
      clearNote(): Promise<PlayView>
      /** Saves what the duck wears now as preset `index` (0–4). */
      savePreset(index: number, name?: string): Promise<PlayView>
      /** Wears preset `index`; unowned items in it are left off. */
      wearPreset(index: number): Promise<Loadout>
      /** The walkthrough is done: counted, and the Markdown copied if given. */
      debugComplete(markdown?: string): Promise<void>
      /** The walkthrough card is open: the duck wears dev specs (never saved) and nods. */
      previewSpecs(active: boolean): void
    }
    /** Friends (opt-in, docs/FRIENDS.md). */
    friends: {
      view(): Promise<FriendsView>
      do(action: FriendsAction): Promise<FriendsResult>
      /** The view changed (a friend's status, the connection). Returns unsubscribe. */
      onChange(listener: (view: FriendsView) => void): () => void
    }
    /** Opt-in activity tracking and focus sessions (Today / Stats). */
    activity: {
      today(): Promise<TodayView>
      stats(): Promise<StatsView>
      /** One day's screen time; `day` is a yyyymmdd key, today or earlier. */
      screenTime(day: number): Promise<ScreenTimeView>
      /** One app over the last 7 days. */
      appHistory(app: string): Promise<AppHistory>
      setEnabled(enabled: boolean): Promise<TodayView>
      /** Overrides an app's category (by process name). */
      setCategory(app: string, category: Category): Promise<TodayView>
      /** Never records this app again (or stops ignoring it). */
      setIgnored(app: string, ignored: boolean): Promise<TodayView>
      /** Deletes every stored day; resolves to how many day files were removed. */
      erase(): Promise<number>
      /** Asks where to save a JSON copy of all activity; false if the user cancelled. */
      export(): Promise<boolean>
      /** A session, or a Pomodoro cycle with `cycle`; `label` is what the user works on. */
      startFocus(minutes: number, options?: { cycle?: boolean; label?: string }): Promise<TodayView>
      stopFocus(): Promise<TodayView>
    }
    /** The Settings screen. Main validates every patch. */
    settings: {
      get(): Promise<SettingsView>
      /** Changes some settings; resolves to the view now in effect. */
      set(patch: SettingsPatch): Promise<SettingsView>
      setAutostart(enabled: boolean): Promise<SettingsView>
      /** Asks where to save a JSON copy of every save file; false if the user cancelled. */
      exportAll(): Promise<boolean>
      /** Deletes every save file (points, items, quests, activity, settings) and restarts. */
      eraseAll(): Promise<void>
    }
    /** Check for updates, download, and restart into the new version. */
    updates: {
      get(): Promise<UpdateView>
      check(): Promise<UpdateView>
      download(): Promise<UpdateView>
      /** Saves everything, closes the app and runs the downloaded installer. */
      install(): Promise<void>
      /** Progress and results. Returns an unsubscribe function. */
      onChange(listener: (view: UpdateView) => void): () => void
    }
  }
  sign: {
    /** A button on the break sign was pressed. */
    answer(choice: SignChoice): void
  }
  /** The duck's speech bubble, when it asks something ("It'll rain in 5 hours" [OK]). */
  bubble: {
    /** The button with this index was pressed. */
    answer(choice: number): void
    /** The cursor is over the bubble (keeps a hover bubble open). */
    hover(over: boolean): void
  }
  /** The fishing button over the duck ("Catch this mf!"), only while fishing. */
  reel: {
    /** The button was pressed: main judges whether a fish was biting. */
    catch(): void
    /** A fish starts (true) or stops (false) biting. Returns an unsubscribe. */
    onBite(listener: (biting: boolean) => void): () => void
  }
  /** The talk box (rubber-duck mode). Only *that* something was typed is sent, never the text. */
  talk: {
    /** A key was pressed (the page sends this at most every TYPING_EVERY_MS). */
    typed(): void
    /** A line was finished (Enter). */
    line(): void
    /** "Thanks, duck": close the box. */
    done(): void
  }
  /** A mini friend's page draws what it hears, and says when the mouse picks it up. */
  friend: {
    onState(listener: (state: FriendState, direction: 1 | -1) => void): () => void
    /** The cursor is over the mini's own pixels (true) or left them: only then it takes clicks. */
    hover(over: boolean): void
    /** Picked up with the mouse, and let go (main moves the window and drops it on a floor). */
    grab(): void
    drop(): void
    /** Right-clicked: its menu (Stay here / Walk again). */
    menu(): void
  }
  /** A friend's message card (Friends): how tall it is, and the button pressed. */
  letter: {
    size(height: number): void
    pick(choice: 'wave' | 'reply' | 'ok'): void
  }
  /** A friend's visiting duck (Friends): its page draws what main sends. */
  visitor: {
    onShow(listener: (view: VisitorView, scale: number) => void): () => void
    /** The cursor is over the visiting duck (or its name), or left it. */
    hover(over: boolean): void
    /** Picked up with the mouse; `drop` without moving opens its menu. */
    grab(): void
    drop(): void
    /** Right-clicked. */
    menu(): void
  }
  /** The soap bubbles' page (core/toys/bubbles.ts): one short session at a time. */
  soap: {
    /** This session's bubbles (rejects when the window isn't the live session's). */
    plan(): Promise<SoapView>
    /** A bubble was clicked: main checks it is there and pays the `bubble` source. */
    pop(index: number): void
    /** The cursor is over a bubble (true) or left them: only then the window takes clicks. */
    hover(over: boolean): void
    /** Linux click-through: the window only exists over these rectangles (window px). */
    setShape(rects: readonly Rect[]): void
  }
  snack: {
    /** The carried snack was clicked: drop/throw it, or pick it up again if it lies around. */
    click(): void
  }
  /** 1.2.5: the floor strip along the taskbar (snow, the laser dot, snowmen). */
  floor: {
    onView(listener: (view: FloorView) => void): () => void
    /** The cursor is over a snowman (true) or left them: only then the strip takes clicks. */
    hover(over: boolean): void
    /** A snowman was clicked. */
    pop(index: number): void
  }
  /** 1.2.5: a thrown snowball's page. */
  snowball: {
    onBurst(listener: (burst: boolean) => void): () => void
  }
}

declare global {
  interface Window {
    buddy: BuddyApi
  }
}
