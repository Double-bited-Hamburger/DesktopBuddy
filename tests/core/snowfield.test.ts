import { describe, expect, it } from 'vitest'
import {
  JUMP_PX,
  SETTLE_MS,
  SNOW_BASE_MAX,
  SNOW_BASE_MIN,
  SNOW_MAX_PX,
  Snowfield,
} from '../../src/core/toys/snowfield'
import { sequence } from '../helpers'

const field = () => new Snowfield(200, sequence([0.3, 0.7, 0.1, 0.9]), 0)
const at = (snow: Snowfield, x: number) => snow.heights()[x] ?? -1
/** Walks from `from` to `to` in 2 px steps, like the duck's walk. */
const walk = (snow: Snowfield, from: number, to: number, now = 0) => {
  let changed = false
  const step = to > from ? 2 : -2
  for (let x = from; step > 0 ? x <= to : x >= to; x += step)
    changed = snow.tread(x, now) || changed
  return changed
}

describe('snow on the taskbar', () => {
  it('starts with a thin, uneven fallen layer everywhere', () => {
    const snow = field()
    for (const h of snow.heights()) {
      expect(h).toBeGreaterThanOrEqual(SNOW_BASE_MIN)
      expect(h).toBeLessThanOrEqual(SNOW_BASE_MAX)
    }
  })

  it('leaves a trail behind the walking duck, deeper the more it walks there', () => {
    const snow = field()
    const before = at(snow, 50)
    expect(walk(snow, 40, 70)).toBe(true)
    // Walking right, the trail is left FEET_HALF px behind its middle: none ahead of it yet.
    expect(at(snow, 50)).toBeGreaterThan(before)
    expect(at(snow, 70 + 2)).toBeLessThanOrEqual(SNOW_BASE_MAX)
    for (let pass = 0; pass < 10; pass++) {
      walk(snow, 70, 40)
      walk(snow, 40, 70)
    }
    expect(at(snow, 55)).toBe(SNOW_MAX_PX)
    // Never deeper than the cap, anywhere.
    expect(Math.max(...snow.heights())).toBe(SNOW_MAX_PX)
    // Far from where it walked, only the fallen layer.
    expect(at(snow, 150)).toBeLessThanOrEqual(SNOW_BASE_MAX)
  })

  it('leaves no trail across a jump (a throw, a fall)', () => {
    const snow = field()
    const before = Array.from(snow.heights())
    snow.tread(10, 0)
    expect(snow.tread(10 + JUMP_PX + 1, 0)).toBe(false)
    expect(Array.from(snow.heights())).toEqual(before)
  })

  it('standing still adds nothing', () => {
    const snow = field()
    snow.tread(60, 0)
    const before = Array.from(snow.heights())
    for (let i = 0; i < 50; i++) expect(snow.tread(60, 0)).toBe(false)
    expect(Array.from(snow.heights())).toEqual(before)
  })

  it('settles back to the fallen layer over time', () => {
    const snow = field()
    const fallen = Array.from(snow.heights())
    for (let pass = 0; pass < 10; pass++) {
      walk(snow, 40, 70)
      walk(snow, 70, 40)
    }
    expect(snow.settle(SETTLE_MS - 1)).toBe(false)
    expect(snow.settle(SETTLE_MS * SNOW_MAX_PX)).toBe(true)
    expect(Array.from(snow.heights())).toEqual(fallen)
  })
})
