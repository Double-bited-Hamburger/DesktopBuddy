import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Follower, HOLD_RETRY_MS, standOn } from '../../src/main/follow'

const AREA = { x: 0, y: 0, width: 1920, height: 1040 }
const SIZE = { width: 240, height: 100 }

describe('a bubble on the duck', () => {
  it('stands centered over the head, its tail pointing down at it', () => {
    expect(standOn({ x: 960, y: 900 }, SIZE, AREA)).toEqual({ x: 840, y: 800, tail: 120 })
  })

  it('stays on the screen, the tail still pointing at the duck', () => {
    expect(standOn({ x: 30, y: 900 }, SIZE, AREA)).toEqual({ x: 0, y: 800, tail: 30 })
    expect(standOn({ x: 1900, y: 900 }, SIZE, AREA)).toEqual({ x: 1680, y: 800, tail: 220 })
    expect(standOn({ x: 960, y: 20 }, SIZE, AREA).y).toBe(0)
  })
})

describe('following the duck', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  const box = { x: 100, y: 100, width: 200, height: 80 }

  it('moves at once when the pointer is elsewhere, or there is nothing to click', () => {
    const move = vi.fn()
    new Follower(() => ({ x: 900, y: 900 })).follow(() => box, move)
    new Follower(() => ({ x: 150, y: 120 })).follow(() => undefined, move)
    expect(move).toHaveBeenCalledTimes(2)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('holds still under the pointer, and goes once it has left', () => {
    let cursor = { x: 150, y: 120 }
    const move = vi.fn()
    new Follower(() => cursor).follow(() => box, move)
    vi.advanceTimersByTime(HOLD_RETRY_MS * 3)
    expect(move).not.toHaveBeenCalled()
    cursor = { x: 900, y: 900 }
    vi.advanceTimersByTime(HOLD_RETRY_MS)
    expect(move).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('forgets a held move when stopped', () => {
    const move = vi.fn()
    const follower = new Follower(() => ({ x: 150, y: 120 }))
    follower.follow(() => box, move)
    follower.stop()
    expect(vi.getTimerCount()).toBe(0)
  })
})
