import type { Rng } from '../types'

/**
 * Snow on the taskbar (1.3.0): a strip of fallen snow along the whole floor, a column of logical
 * (sprite) px each. It is already there (a thin, uneven layer), and the duck leaves a trail of
 * fresh snow behind it as it walks, the way a snow golem does: the more it walks over a spot, the
 * deeper the snow there, up to SNOW_MAX_PX. Left alone, a deep trail settles back towards the
 * fallen layer, a pixel at a time. Pure: the shell feeds it the duck's position and the time,
 * and draws `heights()` only when they changed.
 */

/** The snow never gets deeper than this (logical px). */
export const SNOW_MAX_PX = 6
/** The fallen layer is this deep, give or take a pixel. */
export const SNOW_BASE_MIN = 2
export const SNOW_BASE_MAX = 3
/** Each time the duck's middle passes over a column, it gains this much snow. */
export const TREAD_GAIN = 0.5
/** A trail above the fallen layer settles by 1 px this often. */
export const SETTLE_MS = 10 * 60_000
/** The duck's feet are this wide around its middle (logical px each side): the trail's width. */
export const FEET_HALF = 4
/** Moved further than this between two treads: a jump (thrown, fell, another monitor), no trail. */
export const JUMP_PX = 24
/** The floor strip's height (logical px): room for the deepest snow and a snowman on it. */
export const FLOOR_STRIP_PX = 18

export class Snowfield {
  /** The fallen layer, per column. */
  private readonly base: Uint8Array
  /** The snow now, per column (fractional: a pass adds half a pixel). */
  private readonly depth: Float32Array
  private lastColumn: number | undefined
  private settledAt: number

  constructor(width: number, rng: Rng, now: number) {
    const columns = Math.max(1, Math.floor(width))
    this.base = new Uint8Array(columns)
    this.depth = new Float32Array(columns)
    // Gentle drifts: the layer changes height only every few columns, never by more than 1 px.
    let level = SNOW_BASE_MIN + Math.floor(rng() * (SNOW_BASE_MAX - SNOW_BASE_MIN + 1))
    let run = 0
    for (let x = 0; x < columns; x++) {
      if (run <= 0) {
        run = 6 + Math.floor(rng() * 18)
        const step = rng() < 0.5 ? -1 : 1
        level = Math.min(SNOW_BASE_MAX, Math.max(SNOW_BASE_MIN, level + step))
      }
      run--
      this.base[x] = level
      this.depth[x] = level
    }
    this.settledAt = now
  }

  get width(): number {
    return this.base.length
  }

  /**
   * The duck's middle is at column `column` (logical px from the strip's left edge), standing on
   * the floor. Every column its middle moved across since last time gets fresh snow, spread over
   * its feet. Returns true when the snow changed (the strip needs a redraw).
   */
  tread(column: number, now: number): boolean {
    let changed = this.settle(now)
    const to = Math.round(column)
    const from = this.lastColumn
    this.lastColumn = to
    if (from === undefined || from === to) return changed
    // A jump (a throw, a fall, another monitor): no trail across the gap.
    if (Math.abs(to - from) > JUMP_PX) return changed
    const step = to > from ? 1 : -1
    // The snow is left behind it, under its trailing foot: one pass per column per crossing.
    for (let x = from + step; x !== to + step; x += step) {
      const f = x - step * FEET_HALF
      if (f < 0 || f >= this.depth.length) continue
      const depth = this.depth[f] ?? 0
      const base = this.base[f] ?? SNOW_BASE_MIN
      const next = Math.min(SNOW_MAX_PX, Math.max(depth + TREAD_GAIN, base + 1))
      this.depth[f] = next
      if (Math.floor(next) !== Math.floor(depth)) changed = true
    }
    return changed
  }

  /** The duck left the floor (held, flying): the next tread starts a new trail. */
  lift(): void {
    this.lastColumn = undefined
  }

  /** Lets deep snow settle back towards the fallen layer. Returns true when anything changed. */
  settle(now: number): boolean {
    const steps = Math.floor((now - this.settledAt) / SETTLE_MS)
    if (steps <= 0) return false
    this.settledAt += steps * SETTLE_MS
    let changed = false
    for (let x = 0; x < this.depth.length; x++) {
      const base = this.base[x] ?? SNOW_BASE_MIN
      const depth = this.depth[x] ?? base
      if (depth <= base) continue
      const next = Math.max(base, depth - steps)
      if (Math.floor(next) !== Math.floor(depth)) changed = true
      this.depth[x] = next
    }
    return changed
  }

  /**
   * Whole-pixel heights to draw, one per column. A column is never more than 1 px lower than a
   * neighbour minus 1, so the trail has soft shoulders instead of cliffs.
   */
  heights(): Uint8Array {
    const raw = this.depth
    const out = new Uint8Array(raw.length)
    for (let x = 0; x < raw.length; x++) {
      const own = Math.floor(raw[x] ?? 0)
      const left = Math.floor(raw[x - 1] ?? 0) - 1
      const right = Math.floor(raw[x + 1] ?? 0) - 1
      out[x] = Math.min(SNOW_MAX_PX, Math.max(own, left, right, 0))
    }
    return out
  }
}
