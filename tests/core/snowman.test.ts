import { describe, expect, it } from 'vitest'
import {
  FIRST_ROLL_MS,
  MAX_SNOWMEN,
  meltSnowmen,
  nextRollAt,
  placeSnowman,
  ROLL_EVERY_MS,
  ROLL_PX,
  rollSize,
  SNOWMAN_GAP,
  SNOWMAN_MS,
  waves,
} from '../../src/core/toys/snowman'

describe('the snowman', () => {
  it('grows the ball in four sizes, and is done after ROLL_PX', () => {
    expect(rollSize(0)).toEqual({ size: 1, done: false })
    expect(rollSize(ROLL_PX / 2).size).toBe(3)
    expect(rollSize(ROLL_PX - 1)).toEqual({ size: 4, done: false })
    expect(rollSize(ROLL_PX)).toEqual({ size: 4, done: true })
    expect(rollSize(ROLL_PX * 5)).toEqual({ size: 4, done: true })
  })

  it('rolls again after a while, the first one sooner', () => {
    expect(nextRollAt(0, () => 0)).toBe(ROLL_EVERY_MS[0])
    expect(nextRollAt(0, () => 0.999)).toBeLessThan(ROLL_EVERY_MS[1])
    expect(nextRollAt(0, () => 0, true)).toBe(FIRST_ROLL_MS[0])
  })

  it('keeps snowmen apart, at most MAX_SNOWMEN, the oldest melting first', () => {
    let men = placeSnowman([], 100, 500, 0)
    men = placeSnowman(men, 100 + SNOWMAN_GAP - 1, 500, 1) // too close: replaces it
    expect(men).toEqual([{ x: 100 + SNOWMAN_GAP - 1, since: 1 }])
    for (let i = 0; i < 5; i++) men = placeSnowman(men, 200 + i * 40, 500, 10 + i)
    expect(men).toHaveLength(MAX_SNOWMEN)
    expect(men.map((m) => m.since)).toEqual([12, 13, 14])
  })

  it('stays inside the strip', () => {
    expect(placeSnowman([], -50, 300, 0)[0]?.x).toBe(6)
    expect(placeSnowman([], 999, 300, 0)[0]?.x).toBe(293)
  })

  it('melts after SNOWMAN_MS', () => {
    const men = placeSnowman([], 100, 500, 0)
    expect(meltSnowmen(men, SNOWMAN_MS - 1)).toHaveLength(1)
    expect(meltSnowmen(men, SNOWMAN_MS)).toHaveLength(0)
  })

  it('waves at the duck walking by', () => {
    const man = { x: 100, since: 0 }
    expect(waves(man, 110)).toBe(true)
    expect(waves(man, 150)).toBe(false)
    expect(waves(man, undefined)).toBe(false)
  })
})
