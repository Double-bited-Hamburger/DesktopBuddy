import { type AppStretch, appStretch } from '../core/care/livelier'
import { localDayKey } from '../core/economy/ledger'
import { loadSave } from '../core/economy/save'
import type { StorageAdapter } from '../core/storage/storage'
import type { DayActivity } from '../core/tracker/activity'
import {
  ACTIVITY_KEY_PATTERN,
  activityKey,
  addDays,
  bucketsOf,
  DayActivitySchema,
  emptyDay,
  MinuteBucketer,
  minuteOfDay,
  recordMinute,
  recordSession,
} from '../core/tracker/activity'
import type { FocusConfig } from '../core/tracker/focus'
import { presentNow } from '../core/tracker/focus'
import type { FocusRun } from '../core/tracker/pomodoro'
import {
  afterPhase,
  extendRun,
  FocusRunSchema,
  nextRound,
  pauseRun,
  phaseEndsAt,
  phaseLeftMs,
  resumeRun,
  setBonus,
  startRun,
  unpauseRun,
} from '../core/tracker/pomodoro'
import type { AppHistory } from '../core/tracker/screen-time'
import { activeMinutesOf, appHistory, screenTimeOfDay } from '../core/tracker/screen-time'
import type { Categories, DaySummary } from '../core/tracker/summary'
import { meetsStreak, streakOf, summarizeDay, topApps } from '../core/tracker/summary'
import { focusHeatmap, weekTotals } from '../core/tracker/week-stats'
import type { ScreenTimeView, TodayView, TrackerStats } from '../shared/ipc'
import type { ForegroundSource } from './foreground'
import { logError } from './log'

/** One sample every 5 s while tracking is on: 12 per minute bucket. */
const SAMPLE_MS = 5000
/** No input for a minute = idle. */
const IDLE_AFTER_SECONDS = 60
/** Day files are written at most this often (and on pause/quit). */
const SAVE_DELAY_MS = 30_000
const STATS_DAYS = 7
/** The focus-hours map looks this far back (4 of each weekday). */
const HEAT_DAYS = 28
/** The running focus session or Pomodoro cycle, so a restart picks it up again. */
const FOCUS_STATE_KEY = 'focus-state'
/** After a Pomodoro break: how often to look whether the user is back at the PC. */
const BACK_CHECK_MS = 5000
/** Nobody came back for this long after a break: the cycle ends. */
const GIVE_UP_WAITING_MS = 2 * 60 * 60_000

export interface TrackingSettings {
  readonly enabled: boolean
  readonly ignore: readonly string[]
  readonly categories: Categories
}

/**
 * The opt-in activity tracker plus focus sessions. While tracking is off it has no timer at all
 * (a running focus session has one timeout). Samples become minute buckets in `activity-<date>`
 * files; nothing else is kept, and nothing leaves the machine.
 */
export class TrackerService {
  private readonly storage: StorageAdapter
  private readonly idleSeconds: () => number
  private readonly foreground: ForegroundSource
  /** The app in front at the last sample (app-aware props, 1.2.0). Memory only. */
  private lastApp: string | undefined
  private readonly settings: () => TrackingSettings
  private readonly focusConfig: FocusConfig
  private readonly bucketer = new MinuteBucketer(IDLE_AFTER_SECONDS)
  private sampleTimer: ReturnType<typeof setInterval> | undefined
  private saveTimer: ReturnType<typeof setTimeout> | undefined
  private focusTimer: ReturnType<typeof setTimeout> | undefined
  private backTimer: ReturnType<typeof setInterval> | undefined
  /** During focus time only: one presence check per focus minute (economy 2.0). */
  private presenceTimer: ReturnType<typeof setInterval> | undefined
  /** The running focus round's minutes checked and minutes the user was there. */
  private presence = { checked: 0, present: 0 }
  private run: FocusRun | undefined
  /** One minute of focus time (shorter only for dev probes: BUDDY_FOCUS_SECONDS). */
  private readonly minuteMs: number
  /** The day file being written to (loaded lazily). */
  private today: DayActivity | undefined
  private saving: Promise<void> = Promise.resolve()
  /**
   * A focus round ran to the end; `bonus` is extra for completing a full Pomodoro set. The run
   * carries `checked` / `present`: only the minutes the user was at the PC pay.
   */
  onFocusDone: (run: FocusRun, bonus: number) => void = () => undefined
  /** Focus time started or ended (a break, Stop, or the end), however it ended. */
  onFocusChange: (running: boolean) => void = () => undefined
  /** A Pomodoro break started, or ended (`over`: the next round waits for the user). */
  onBreak: (event: 'start' | 'over', run: FocusRun) => void = () => undefined
  /** An active minute went into today's file; the count is today's total so far. */
  onActiveMinute: (activeMinutes: number) => void = () => undefined
  /** Points for active time so far today (kept by main, shown on Today). */
  activePoints: () => TodayView['activePoints'] = () => ({ earned: 0, cap: 0 })

  constructor(
    storage: StorageAdapter,
    idleSeconds: () => number,
    foreground: ForegroundSource,
    settings: () => TrackingSettings,
    focusConfig: FocusConfig,
    minuteMs = 60_000,
  ) {
    this.minuteMs = minuteMs
    this.storage = storage
    this.idleSeconds = idleSeconds
    this.foreground = foreground
    this.settings = settings
    this.focusConfig = focusConfig
  }

  /** Starts or stops sampling to match the setting. */
  sync(): void {
    const on = this.settings().enabled
    if (on && !this.sampleTimer) {
      this.sampleTimer = setInterval(() => void this.sample(), SAMPLE_MS)
      void this.sample()
    } else if (!on && this.sampleTimer) {
      clearInterval(this.sampleTimer)
      this.sampleTimer = undefined
      void this.finishMinute()
    }
  }

  /** The screen locked or the machine is going to sleep: close the current minute now. */
  pause(): Promise<void> {
    return this.finishMinute()
  }

  private async sample(): Promise<void> {
    const now = Date.now()
    const idle = this.idleSeconds()
    // Only ask for the app while the user is actually there; an idle minute needs no name.
    let app = idle < IDLE_AFTER_SECONDS ? await this.foreground.current() : undefined
    if (app !== undefined && this.settings().ignore.includes(app.toLowerCase())) app = undefined
    if (!this.settings().enabled) return // turned off while waiting for the app name
    this.lastApp = app?.toLowerCase()
    const day = localDayKey(now)
    if (this.today && this.today.day !== day) await this.finishMinute() // midnight
    const done = this.bucketer.add(minuteOfDay(now), { app, idleSeconds: idle })
    if (done) {
      await this.write(day, (activity) => recordMinute(activity, done))
      if (done.active && this.today) this.onActiveMinute(activeMinutesOf(this.today))
    }
  }

  private async finishMinute(): Promise<void> {
    const done = this.bucketer.flush()
    if (done)
      await this.write(this.today?.day ?? localDayKey(Date.now()), (a) => recordMinute(a, done))
    await this.flush()
  }

  private async load(day: number): Promise<DayActivity> {
    if (this.today?.day === day) return this.today
    if (this.today) await this.flush() // the old day goes to disk before switching
    this.today =
      (await loadSave(this.storage, activityKey(day), DayActivitySchema, Date.now())) ??
      emptyDay(day)
    return this.today
  }

  private async write(day: number, change: (activity: DayActivity) => DayActivity): Promise<void> {
    this.today = change(await this.load(day))
    if (this.saveTimer === undefined)
      this.saveTimer = setTimeout(() => {
        this.saveTimer = undefined
        void this.save()
      }, SAVE_DELAY_MS)
  }

  /** Writes the current day now (on pause, day change and quit). */
  flush(): Promise<void> {
    clearTimeout(this.saveTimer)
    this.saveTimer = undefined
    return this.save()
  }

  private save(): Promise<void> {
    const activity = this.today
    if (!activity) return this.saving
    this.saving = this.saving
      .then(() => this.storage.write(activityKey(activity.day), activity))
      .catch((error) => logError('Could not save activity', error))
    return this.saving
  }

  private async summary(day: number): Promise<DaySummary> {
    const activity =
      this.today?.day === day
        ? this.today
        : ((await loadSave(this.storage, activityKey(day), DayActivitySchema, Date.now())) ??
          emptyDay(day))
    return summarizeDay(activity, this.settings().categories)
  }

  private async activityOf(day: number): Promise<DayActivity> {
    if (this.today?.day === day) return this.today
    return (
      (await loadSave(this.storage, activityKey(day), DayActivitySchema, Date.now())) ??
      emptyDay(day)
    )
  }

  async screenTimeView(day: number): Promise<ScreenTimeView> {
    const tracking = this.settings()
    const stored = (await this.storage.list())
      .filter((key) => ACTIVITY_KEY_PATTERN.test(key))
      .map((key) => Number(key.slice('activity-'.length).replaceAll('-', '')))
    const before = await Promise.all(
      Array.from({ length: STATS_DAYS }, (_, i) => this.activityOf(addDays(day, i - STATS_DAYS))),
    )
    const totals = before.map(activeMinutesOf).filter((minutes) => minutes > 0)
    return {
      ...screenTimeOfDay(await this.activityOf(day), tracking.categories),
      enabled: tracking.enabled,
      today: localDayKey(Date.now()),
      firstDay: stored.length > 0 ? Math.min(...stored) : undefined,
      average:
        totals.length > 0
          ? Math.round(totals.reduce((sum, minutes) => sum + minutes, 0) / totals.length)
          : undefined,
    }
  }

  async appHistoryView(app: string): Promise<AppHistory> {
    const today = localDayKey(Date.now())
    const days = await Promise.all(
      Array.from({ length: STATS_DAYS }, (_, i) =>
        this.activityOf(addDays(today, i - STATS_DAYS + 1)),
      ),
    )
    return appHistory(days, app)
  }

  async todayView(): Promise<TodayView> {
    const tracking = this.settings()
    return {
      enabled: tracking.enabled,
      appNames: this.foreground.available,
      summary: await this.summary(localDayKey(Date.now())),
      ignore: [...tracking.ignore],
      focus: this.run && this.focusView(this.run),
      sessionsToday: (await this.activityOf(localDayKey(Date.now()))).sessions.map(
        ([start, minutes, label]) => ({ start, minutes, ...(label ? { label } : {}) }),
      ),
      focusLengths: this.focusConfig.lengths,
      pointsPerMinute: this.focusConfig.pointsPerMinute,
      cycleBonus: {
        points: this.focusConfig.cycle.bonus,
        rounds: this.focusConfig.cycle.longEvery,
      },
      activePoints: this.activePoints(),
    }
  }

  async statsView(): Promise<TrackerStats> {
    const today = localDayKey(Date.now())
    // Four weeks, oldest first: this week is the last 7, the one before it the 7 before that.
    const days = await Promise.all(
      Array.from({ length: HEAT_DAYS }, (_, i) => this.summary(addDays(today, i - HEAT_DAYS + 1))),
    )
    const week = days.slice(-STATS_DAYS)
    // Streaks look at every stored day (a few KB each, read only while Stats is open).
    const met = new Set<number>()
    for (const key of await this.storage.list()) {
      if (!ACTIVITY_KEY_PATTERN.test(key)) continue
      const day = Number(key.slice('activity-'.length).replaceAll('-', ''))
      if (meetsStreak(await this.summary(day))) met.add(day)
    }
    return {
      days: week.map(({ day, activeMinutes, focusMinutes, sessions }) => ({
        day,
        activeMinutes,
        focusMinutes,
        sessions,
      })),
      streak: streakOf(met, today),
      topApps: topApps(week, 5),
      lastWeek: weekTotals(days.slice(-2 * STATS_DAYS, -STATS_DAYS)),
      heat: focusHeatmap(days),
    }
  }

  /** Starts a focus session, or a Pomodoro cycle (with `cycle`), replacing one that is running. */
  startFocus(minutes: number, options: { cycle?: boolean; label?: string } = {}): void {
    this.stopFocus()
    this.begin(startRun(minutes, Date.now(), options.cycle === true, options.label))
    this.onFocusChange(true)
  }

  /** Stop: ends the session or the whole cycle (an unfinished round pays nothing). */
  stopFocus(): void {
    const was = this.run
    this.clearFocusTimers()
    this.run = undefined
    if (!was) return
    void this.saveRun()
    if (was.phase === 'focus') this.onFocusChange(false)
  }

  /**
   * The duck's mini-bar (1.2.0): pause or resume the focus phase. The time paused is added back,
   * so nothing is lost and nothing is paid for minutes away. False when no focus is running.
   */
  togglePause(): boolean {
    const run = this.run
    if (run?.phase !== 'focus') return false
    const now = Date.now()
    const current: FocusRun = { ...run, ...this.presence }
    this.begin(run.pausedAt === undefined ? pauseRun(current, now) : unpauseRun(current, now))
    return true
  }

  /** +5m from the duck's mini-bar: the focus phase runs `minutes` longer. */
  extendFocus(minutes: number): boolean {
    const run = this.run
    if (run?.phase !== 'focus') return false
    this.begin(extendRun({ ...run, ...this.presence }, minutes))
    return true
  }

  /** The running focus phase for the mini-bar: time left and whether it is paused. */
  get focusLeft(): { readonly ms: number; readonly paused: boolean } | undefined {
    const run = this.run
    if (run?.phase !== 'focus') return undefined
    return {
      ms: phaseLeftMs(run, Date.now(), this.minuteMs) ?? 0,
      paused: run.pausedAt !== undefined,
    }
  }

  /** The app in front at the last sample (lowercase process name), while tracking is on. */
  get currentApp(): string | undefined {
    return this.settings().enabled ? this.lastApp : undefined
  }

  /** The app you have been in for a while (core/care/livelier.ts), while tracking is on. */
  get appStretch(): AppStretch | undefined {
    if (!this.settings().enabled || !this.today) return undefined
    return appStretch(bucketsOf(this.today), minuteOfDay(Date.now()))
  }

  /** Focus time is running (headphones on). */
  get focusing(): boolean {
    return this.run?.phase === 'focus'
  }

  /** A focus session or cycle is going, including its breaks. */
  get running(): boolean {
    return this.run !== undefined
  }

  /** On start: picks up a session or cycle that was running when the app closed. */
  async resumeFocus(): Promise<void> {
    let saved: FocusRun | undefined
    try {
      const parsed = FocusRunSchema.safeParse(await this.storage.read(FOCUS_STATE_KEY))
      saved = parsed.success ? parsed.data : undefined
    } catch {
      saved = undefined
    }
    const run = saved && resumeRun(saved, Date.now(), this.minuteMs)
    if (!run) {
      if (saved) void this.saveRun() // ended while the app was closed: forget it
      return
    }
    this.begin(run)
    if (run.phase === 'focus') this.onFocusChange(true)
  }

  private begin(run: FocusRun): void {
    this.clearFocusTimers()
    this.run = run
    this.presence = { checked: run.checked ?? 0, present: run.present ?? 0 }
    void this.saveRun()
    const end = phaseEndsAt(run, this.minuteMs)
    if (run.pausedAt !== undefined) return // paused: no clock runs until it is resumed
    if (run.phase === 'focus')
      this.presenceTimer = setInterval(() => this.checkMinute(run), this.minuteMs)
    if (end !== undefined) {
      this.focusTimer = setTimeout(() => void this.phaseEnded(run), Math.max(0, end - Date.now()))
      return
    }
    // After a break: the next round starts once the user is back at the PC.
    this.backTimer = setInterval(() => this.checkBack(run), BACK_CHECK_MS)
  }

  /**
   * A focus minute ended: was the user there? Only the system idle time is read (no keys, no
   * window titles); minutes the app was closed are never checked, so they don't pay.
   */
  private checkMinute(run: FocusRun): void {
    if (this.run !== run || run.phase !== 'focus' || this.presence.checked >= run.minutes) return
    const present = presentNow(this.focusConfig, this.idleSeconds())
    this.presence = {
      checked: this.presence.checked + 1,
      present: this.presence.present + (present ? 1 : 0),
    }
    void this.saveRun()
  }

  private async phaseEnded(run: FocusRun): Promise<void> {
    if (this.run !== run) return
    // The last minute's check may not have fired yet (both timers end together).
    if (run.phase === 'focus' && this.presence.checked < run.minutes) this.checkMinute(run)
    const done: FocusRun = { ...run, ...this.presence }
    this.clearFocusTimers()
    const now = Date.now()
    if (run.phase === 'focus') {
      await this.write(localDayKey(run.startedAt), (activity) =>
        recordSession(activity, minuteOfDay(run.startedAt), run.minutes, run.label),
      )
      await this.flush()
    }
    const next = afterPhase(run, this.focusConfig.cycle, now)
    this.run = undefined
    if (run.phase === 'focus') {
      this.onFocusChange(false)
      this.onFocusDone(done, setBonus(run, this.focusConfig.cycle))
    }
    if (!next) {
      void this.saveRun()
      return
    }
    this.begin(next)
    if (next.phase === 'waiting') this.onBreak('over', next)
    else if (next.phase !== 'focus') this.onBreak('start', next)
  }

  private checkBack(run: FocusRun): void {
    if (this.run !== run) return
    const now = Date.now()
    if (now - run.startedAt >= GIVE_UP_WAITING_MS) {
      this.stopFocus()
      return
    }
    if (this.idleSeconds() >= IDLE_AFTER_SECONDS) return
    this.begin(nextRound(run, now))
    this.onFocusChange(true)
  }

  private clearFocusTimers(): void {
    clearTimeout(this.focusTimer)
    clearInterval(this.backTimer)
    clearInterval(this.presenceTimer)
    this.focusTimer = undefined
    this.backTimer = undefined
    this.presenceTimer = undefined
  }

  private saveRun(): Promise<void> {
    const run = this.run
    const write = run
      ? this.storage.write(
          FOCUS_STATE_KEY,
          run.phase === 'focus' ? { ...run, ...this.presence } : run,
        )
      : this.storage.remove(FOCUS_STATE_KEY)
    return write.catch((error) => logError('Could not save the focus session', error))
  }

  /** The run as the Today screen shows it (its end time is real, even with dev-short minutes). */
  private focusView(run: FocusRun): NonNullable<TodayView['focus']> {
    return {
      phase: run.phase,
      round: run.round,
      cycle: run.cycle,
      startedAt: run.startedAt,
      minutes: run.minutes,
      focusMinutes: run.focusMinutes,
      endsAt: phaseEndsAt(run, this.minuteMs),
      ...(run.label ? { label: run.label } : {}),
      ...(run.pausedAt !== undefined ? { paused: true } : {}),
    }
  }

  /** Deletes every activity file (and what is in memory). Focus sessions in them go too. */
  async erase(): Promise<number> {
    this.stopFocus() // its label goes too (and the saved run with it)
    clearTimeout(this.saveTimer)
    this.saveTimer = undefined
    this.bucketer.flush()
    this.today = undefined
    await this.saving
    const keys = (await this.storage.list()).filter((key) => ACTIVITY_KEY_PATTERN.test(key))
    await Promise.all(keys.map((key) => this.storage.remove(key)))
    return keys.length
  }

  /** Every stored day, as saved, for the user's own export. */
  async exportAll(): Promise<DayActivity[]> {
    await this.flush()
    const days: DayActivity[] = []
    for (const key of (await this.storage.list())
      .filter((k) => ACTIVITY_KEY_PATTERN.test(k))
      .sort()) {
      const activity = await loadSave(this.storage, key, DayActivitySchema, Date.now())
      if (activity) days.push(activity)
    }
    return days
  }

  /** On quit: timers stop, but a running session stays saved and resumes on the next start. */
  stop(): void {
    clearInterval(this.sampleTimer)
    this.sampleTimer = undefined
    this.clearFocusTimers()
    this.foreground.stop()
  }
}
