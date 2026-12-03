/**
 * Snowball fight (1.3.0, December): for FIGHT_MS the duck throws a snowball at the cursor every
 * THROW_EVERY_MS. Each one flies in an arc from its beak to where the cursor was, then bursts
 * into a puff of flakes there. Click-through all the way: it never gets in the way. Pure timing
 * and geometry; main moves the ball's little window.
 */

/** How long a fight lasts. */
export const FIGHT_MS = 20_000
/** One throw this often. */
export const THROW_EVERY_MS = 2600
/** The ball's flight, start to splat. */
export const FLIGHT_MS = 650
/** The splat's three frames, this long each. */
export const BURST_STEP_MS = 120
export const BURST_FRAMES = 3
/** The ball's little window (logical px): room for the 11×11 burst. */
export const SNOWBALL_STAGE = 11
/** The cursor has to be this far from the duck (screen px at scale 1) for a throw. */
export const MIN_THROW_PX = 40
/** The arc's peak above the straight line: this much, plus a share of the distance. */
export const ARC_BASE_PX = 30
export const ARC_SHARE = 0.25

export interface ScreenPoint {
  readonly x: number
  readonly y: number
}

/** Where the ball is `t` (0..1) along its flight from `from` to `to` (screen px). */
export function arcAt(from: ScreenPoint, to: ScreenPoint, t: number, scale: number): ScreenPoint {
  const k = Math.min(1, Math.max(0, t))
  const distance = Math.hypot(to.x - from.x, to.y - from.y)
  const peak = ARC_BASE_PX * scale + distance * ARC_SHARE
  return {
    x: from.x + (to.x - from.x) * k,
    y: from.y + (to.y - from.y) * k - 4 * peak * k * (1 - k),
  }
}

/** Whether the cursor is far enough from the duck's beak to throw at. */
export function worthThrowing(from: ScreenPoint, cursor: ScreenPoint, scale: number): boolean {
  return Math.hypot(cursor.x - from.x, cursor.y - from.y) >= MIN_THROW_PX * scale
}
