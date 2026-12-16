import type { Settings } from '../core/settings/settings'
import type { CountdownStep } from '../core/toys/new-year'
import {
  CHEER_GRACE_MS,
  CHEER_MS,
  COUNTDOWN_S,
  countdownSteps,
  msUntilCountdown,
  NEW_YEAR_CHECK_MS,
  newYearOf,
} from '../core/toys/new-year'

export interface NewYearDeps {
  readonly settings: () => Settings
  /** The duck is on screen, someone is there and nothing serious is on. */
  readonly canCheer: () => boolean
  /** A line in the speech bubble over the duck. */
  readonly say: (text: string) => void
  /** Closes the speech bubble. */
  readonly hush: () => void
  /** "Happy New Year!" for the year starting. */
  readonly cheer: (year: number) => string
  /** The midnight fireworks; `after` runs when they are over. False when they can't now. */
  readonly fireworks: (after: () => void) => boolean
  /** Auld Lang Syne, words and all. */
  readonly sing: () => void
  /** Dev only (`BUDDY_NEWYEAR=1`): a countdown a few seconds after start, whatever the date. */
  readonly soon?: boolean
  /** Why a night passed quietly (the log). */
  readonly log?: (text: string) => void
}

/**
 * The New Year countdown (New Year update): one timer waits for 23:59:50 on 31 December (checked
 * at least hourly, as sleep can skew a long timer), then the duck counts down in its bubble,
 * cheers at midnight, the fireworks go up and it sings Auld Lang Syne. With the switch off, or
 * a call, a fullscreen app or nobody there, the night passes quietly.
 */
export class NewYearService {
  private readonly deps: NewYearDeps
  private waitTimer: ReturnType<typeof setTimeout> | undefined
  private stepTimers: ReturnType<typeof setTimeout>[] = []

  constructor(deps: NewYearDeps) {
    this.deps = deps
    if (deps.soon) this.waitTimer = setTimeout(() => this.begin(true), 15_000)
    else this.schedule()
  }

  close(): void {
    clearTimeout(this.waitTimer)
    this.waitTimer = undefined
    for (const timer of this.stepTimers) clearTimeout(timer)
    this.stepTimers = []
  }

  private schedule(): void {
    clearTimeout(this.waitTimer)
    const ms = msUntilCountdown(new Date())
    if (ms > NEW_YEAR_CHECK_MS)
      this.waitTimer = setTimeout(() => this.schedule(), NEW_YEAR_CHECK_MS)
    else this.waitTimer = setTimeout(() => this.begin(false), ms)
  }

  private begin(dev: boolean): void {
    // Past this midnight's cheer, the next check finds next year's night.
    this.waitTimer = setTimeout(() => this.schedule(), COUNTDOWN_S * 1000 + CHEER_GRACE_MS + 1000)
    if (!this.deps.settings().newYear) return
    if (!this.deps.canCheer()) {
      this.deps.log?.('New Year countdown skipped: the duck is busy or away')
      return
    }
    const now = new Date()
    const steps: CountdownStep[] = dev
      ? Array.from({ length: COUNTDOWN_S + 1 }, (_, i) => ({ at: i * 1000, n: COUNTDOWN_S - i }))
      : countdownSteps(now)
    const year = dev ? now.getFullYear() + 1 : newYearOf(now)
    this.stepTimers = steps.map((step) => setTimeout(() => this.step(step.n, year), step.at))
  }

  private step(n: number, year: number): void {
    if (!this.deps.canCheer()) return
    if (n > 0) {
      this.deps.say(`${n}…`)
      return
    }
    this.stepTimers = []
    this.deps.say(this.deps.cheer(year))
    this.deps.log?.(`New Year: welcome, ${year}`)
    // The cheer first, then the fireworks once its bubble is closed (one window at a time).
    this.stepTimers = [
      setTimeout(() => {
        this.stepTimers = []
        if (!this.deps.canCheer()) return
        this.deps.hush()
        this.deps.fireworks(() => {
          if (this.deps.canCheer()) this.deps.sing()
        })
      }, CHEER_MS),
    ]
  }
}
