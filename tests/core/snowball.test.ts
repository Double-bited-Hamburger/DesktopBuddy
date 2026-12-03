import { describe, expect, it } from 'vitest'
import { ARC_BASE_PX, arcAt, MIN_THROW_PX, worthThrowing } from '../../src/core/toys/snowball'

describe('snowball fight', () => {
  const from = { x: 100, y: 500 }
  const to = { x: 500, y: 500 }

  it('flies in an arc from the beak to the cursor', () => {
    expect(arcAt(from, to, 0, 3)).toEqual(from)
    expect(arcAt(from, to, 1, 3)).toEqual(to)
    const middle = arcAt(from, to, 0.5, 3)
    expect(middle.x).toBe(300)
    // Higher on screen (smaller y) than the line, by the peak.
    expect(middle.y).toBeCloseTo(500 - (ARC_BASE_PX * 3 + 400 * 0.25), 5)
    // Clamped outside 0..1.
    expect(arcAt(from, to, 2, 3)).toEqual(to)
  })

  it('only throws at a cursor far enough away', () => {
    expect(worthThrowing(from, { x: 100 + MIN_THROW_PX * 3 - 1, y: 500 }, 3)).toBe(false)
    expect(worthThrowing(from, { x: 100 + MIN_THROW_PX * 3, y: 500 }, 3)).toBe(true)
  })
})
