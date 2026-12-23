import type { MinuteBucket } from '../tracker/activity'
import type { Rng } from '../types'

/**
 * The livelier duck: now and then it asks to play, or tells a small joke; and after a long stretch
 * in one app it suggests a stretch. Each has its own switch, and main only asks at a good moment.
 */

const MIN = 60_000
/** How long until the next time: [at least, at most] minutes. */
const INVITE_GAP = [90, 180] as const
const JOKE_GAP = [60, 150] as const
/** The first of each comes sooner, never right at the start. */
const FIRST_INVITE = [30, 75] as const
const FIRST_JOKE = [20, 60] as const
/** "Later" means later. */
const LATER_GAP = [180, 300] as const
/** At least this long between any two things it starts. */
export const QUIET_MIN = 20
export const JOKES = 10

export type Start = 'invite' | 'joke'

export class Initiative {
  private readonly rng: Rng
  private inviteAt: number
  private jokeAt: number
  private lastAt = Number.NEGATIVE_INFINITY

  constructor(now: number, rng: Rng) {
    this.rng = rng
    this.inviteAt = now + this.minutes(FIRST_INVITE)
    this.jokeAt = now + this.minutes(FIRST_JOKE)
  }

  private minutes([low, high]: readonly [number, number]): number {
    return (low + this.rng() * (high - low)) * MIN
  }

  /** What it would start now, if anything (one at a time; an invite comes first). */
  due(now: number, on: { invite: boolean; joke: boolean }): Start | undefined {
    if (now - this.lastAt < QUIET_MIN * MIN) return undefined
    if (on.invite && now >= this.inviteAt) return 'invite'
    if (on.joke && now >= this.jokeAt) return 'joke'
    return undefined
  }

  /** It did it: the next of that kind is a while away. */
  did(start: Start, now: number): void {
    this.lastAt = now
    if (start === 'invite') this.inviteAt = now + this.minutes(INVITE_GAP)
    else this.jokeAt = now + this.minutes(JOKE_GAP)
  }

  later(now: number): void {
    this.inviteAt = now + this.minutes(LATER_GAP)
  }

  joke(): number {
    return Math.floor(this.rng() * JOKES)
  }
}

/** A reminder after this long in one app, and at most once an hour. */
export const LONG_APP_MIN = 90
const AGAIN_MIN = 60
/** A detour this long (another app, or away) ends the stretch. */
const DETOUR_MIN = 5

export interface AppStretch {
  readonly app: string
  readonly minutes: number
}

/**
 * The app you have been in up to `now` (minute of the day), and for how long. Short detours don't
 * break the stretch; `DETOUR_MIN` minutes without it do.
 */
export function appStretch(buckets: readonly MinuteBucket[], now: number): AppStretch | undefined {
  const last = buckets.at(-1)
  if (!last?.app || !last.active || now - last.minute > DETOUR_MIN) return undefined
  let start = last.minute
  for (let i = buckets.length - 2; i >= 0; i--) {
    const bucket = buckets[i] as MinuteBucket
    if (bucket.app !== last.app || !bucket.active) continue
    if (start - bucket.minute > DETOUR_MIN + 1) break
    start = bucket.minute
  }
  return { app: last.app, minutes: last.minute - start + 1 }
}

export function stretchDue(
  stretch: AppStretch | undefined,
  saidAt: number | undefined,
  now: number,
): boolean {
  if (!stretch || stretch.minutes < LONG_APP_MIN) return false
  return saidAt === undefined || now - saidAt >= AGAIN_MIN * MIN
}
