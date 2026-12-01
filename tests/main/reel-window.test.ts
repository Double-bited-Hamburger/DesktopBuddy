import { describe, expect, it, vi } from 'vitest'

// reel-window.ts imports Electron for the window itself; only the placement math is tested here.
vi.mock('electron', () => ({ BrowserWindow: class {}, screen: {} }))
vi.mock('../../src/main/pages', () => ({ loadPage: () => Promise.resolve(), webPreferences: {} }))

const { REEL_SIZE, reelBounds } = await import('../../src/main/reel-window')

const AREA = { x: 0, y: 0, width: 1920, height: 1040 }

describe('the fishing button over the duck', () => {
  it('sits centered over the duck, just above its head', () => {
    const duck = { x: 900, y: 900, width: 120, height: 120 }
    const b = reelBounds(duck, 3, AREA)
    expect(b.x + b.width / 2).toBe(960)
    expect(b.y + b.height).toBeLessThanOrEqual(duck.y + 10 * 3)
    expect(b.width).toBe(REEL_SIZE.width)
  })

  it('stays inside the screen when the duck is at an edge', () => {
    const left = reelBounds({ x: -40, y: 900, width: 120, height: 120 }, 3, AREA)
    expect(left.x).toBe(0)
    const right = reelBounds({ x: 1880, y: 900, width: 120, height: 120 }, 3, AREA)
    expect(right.x + right.width).toBe(1920)
    const top = reelBounds({ x: 500, y: -50, width: 120, height: 120 }, 3, AREA)
    expect(top.y).toBe(0)
  })
})
