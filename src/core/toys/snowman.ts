import type { Rng } from '../types'

/**
 * The snowman (1.2.5): with snow on the taskbar, now and then the duck pushes a snowball along
 * it while it walks. The ball grows with the distance; once it is big enough a little snowman
 * stands on the snow there, until it is clicked (a puff of snow) or it melts hours later. Pure:
 * main feeds it distances and the time.
 */

/** Walking this far (logical px) with the ball builds the snowman; the ball grows in 4 sizes. */
export const ROLL_PX = 60
export const ROLL_SIZES = 4
/** A roll that never finishes (the duck stopped walking) is left as a snowman after this long. */
export const ROLL_MAX_MS = 3 * 60_000
/** Between two rolls, at random. */
export const ROLL_EVERY_MS: readonly [number, number] = [20 * 60_000, 40 * 60_000]
/** The first roll of a session comes sooner. */
export const FIRST_ROLL_MS: readonly [number, number] = [3 * 60_000, 8 * 60_000]
/** No more snowmen than this on one strip (the oldest melts first). */
export const MAX_SNOWMEN = 3
/** Two snowmen stand at least this far apart (logical px between their middles). */
export const SNOWMAN_GAP = 16
/** A snowman melts away after this long. */
export const SNOWMAN_MS = 2 * 60 * 60_000
/** It waves while the duck walks by this close (logical px between middles). */
export const WAVE_RANGE = 14
/** The ball is this far in front of the duck's middle (logical px): where the snowman stands. */
export const BALL_AHEAD_PX = 22

export interface Snowman {
  /** Its middle column on the strip. */
  readonly x: number
  readonly since: number
}

/** The ball's size (1–4) after rolling `distance` px, and whether the snowman is done. */
export function rollSize(distance: number): { size: 1 | 2 | 3 | 4; done: boolean } {
  const step = Math.floor((Math.max(0, distance) / ROLL_PX) * ROLL_SIZES) + 1
  const size = Math.min(ROLL_SIZES, step) as 1 | 2 | 3 | 4
  return { size, done: distance >= ROLL_PX }
}

/** When the next roll may start. */
export function nextRollAt(now: number, rng: Rng, first = false): number {
  const [min, max] = first ? FIRST_ROLL_MS : ROLL_EVERY_MS
  return now + min + Math.floor(rng() * (max - min))
}

/**
 * Stands a new snowman at column `x` (kept inside `width`). One too close to another replaces
 * it; past MAX_SNOWMEN the oldest melts. Melted ones (older than SNOWMAN_MS) are dropped too.
 */
export function placeSnowman(
  snowmen: readonly Snowman[],
  x: number,
  width: number,
  now: number,
): Snowman[] {
  const at = Math.min(Math.max(Math.round(x), 6), Math.max(6, width - 7))
  const kept = meltSnowmen(snowmen, now).filter((man) => Math.abs(man.x - at) >= SNOWMAN_GAP)
  const all = [...kept, { x: at, since: now }]
  return all.slice(Math.max(0, all.length - MAX_SNOWMEN))
}

/** The snowmen still standing at `now`. */
export function meltSnowmen(snowmen: readonly Snowman[], now: number): Snowman[] {
  return snowmen.filter((man) => now - man.since < SNOWMAN_MS)
}

/** Whether a snowman waves at the duck (its middle at column `duck`, or undefined: not there). */
export function waves(man: Snowman, duck: number | undefined): boolean {
  return duck !== undefined && Math.abs(man.x - duck) <= WAVE_RANGE
}
