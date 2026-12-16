/**
 * New Year update: on New Year's Eve the duck counts down the last ten seconds before midnight
 * in its speech bubble, then cheers the new year in with fireworks and Auld Lang Syne. Fireworks
 * are also in the Play menu on New Year's Eve and New Year's Day. All local time; pure timing
 * here, main owns the one timer that waits for the night.
 */

/** The countdown starts this many seconds before midnight. */
export const COUNTDOWN_S = 10
/** Started a little late (the PC woke up just after midnight): still cheer, for this long. */
export const CHEER_GRACE_MS = 60_000
/**
 * "Happy New Year!" stays up this long, then the bubble closes and the fireworks go up: the two
 * windows are never open together (1.2.6: together they took the app to ~180 MB).
 */
export const CHEER_MS = 3000
/** Waiting for the night, main checks the clock at least this often (sleep can skew a timer). */
export const NEW_YEAR_CHECK_MS = 60 * 60_000

/** New Year's Eve or New Year's Day (local): fireworks in the Play menu. */
export function isNewYearSeason(now: Date): boolean {
  const month = now.getMonth()
  const day = now.getDate()
  return (month === 11 && day === 31) || (month === 0 && day === 1)
}

/** The midnight a countdown at `now` leads to: the coming 1 January, or the one just gone. */
function nearestMidnight(now: Date): Date {
  const passed = new Date(now.getFullYear(), 0, 1)
  if (now.getTime() - passed.getTime() < CHEER_GRACE_MS) return passed
  return new Date(now.getFullYear() + 1, 0, 1)
}

/**
 * Milliseconds until the next countdown starts (COUNTDOWN_S before midnight on 31 December), or
 * 0 when it is on now: inside the countdown, or less than CHEER_GRACE_MS past midnight.
 */
export function msUntilCountdown(now: Date): number {
  const midnight = nearestMidnight(now).getTime()
  const start = midnight - COUNTDOWN_S * 1000
  return Math.max(0, start - now.getTime())
}

/** The year that midnight begins (the one to wish a happy new year for). */
export function newYearOf(now: Date): number {
  return nearestMidnight(now).getFullYear()
}

export interface CountdownStep {
  /** Milliseconds from `now`. */
  readonly at: number
  /** The number to show, or 0 for "Happy New Year!". */
  readonly n: number
}

/**
 * The countdown from `now`: one step per whole second left (at most COUNTDOWN_S), then the cheer
 * at midnight. Started late, it only has the seconds that are left; after midnight, just the cheer.
 */
export function countdownSteps(now: Date): CountdownStep[] {
  const left = nearestMidnight(now).getTime() - now.getTime()
  if (left <= 0) return [{ at: 0, n: 0 }]
  const steps: CountdownStep[] = []
  for (let n = Math.min(COUNTDOWN_S, Math.ceil(left / 1000)); n >= 1; n--)
    steps.push({ at: Math.max(0, left - n * 1000), n })
  steps.push({ at: left, n: 0 })
  return steps
}
