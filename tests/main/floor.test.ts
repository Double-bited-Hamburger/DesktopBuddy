import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { floorAt } from '../../src/core/floor'
import { SettingsSchema } from '../../src/core/settings/settings'
import type { FloorView } from '../../src/shared/ipc'

/** Every strip window opened: its bounds, what it was last sent, and whether it is still open. */
interface FakeStrip {
  readonly bounds: { x: number; y: number; width: number; height: number }
  readonly contents: object
  view: FloorView | undefined
  sends: number
  alive: boolean
  clicks: boolean
}
const opened: FakeStrip[] = []
vi.mock('../../src/main/floor-window', () => ({
  FloorWindow: class {
    readonly contents = {}
    view: FloorView | undefined
    sends = 0
    alive = true
    clicks = false
    constructor(readonly bounds: FakeStrip['bounds']) {
      opened.push(this)
    }
    show(): void {}
    takeClicks(on: boolean): void {
      this.clicks = on
    }
    send(view: FloorView): void {
      this.sends++
      this.view = view
    }
    close(): void {
      this.alive = false
    }
  },
}))
const { FloorService } = await import('../../src/main/floor')
type Deps = ConstructorParameters<typeof FloorService>[0]

const SCALE = 2
// The owner's desk: a 150% laptop screen left of a 100% monitor with a lower taskbar.
const laptop = { x: -1707, y: 0, width: 1707, height: 1019 }
const monitor = { x: 0, y: 0, width: 2560, height: 1392 }

function setup(taskbarSnow = true, snowmen = false) {
  const areas = [monitor, laptop]
  const duck = {
    pixelScale: SCALE,
    displayAreas: areas,
    middleX: 200,
    standing: true,
    walking: true,
    facing: -1,
    onPlaced: (): void => {},
    window: { on: () => undefined, isVisible: () => true },
    get floorNow() {
      return floorAt(areas, duck.middleX, SCALE, 0)
    },
  }
  const service = new FloorService({
    duck: duck as unknown as Deps['duck'],
    settings: () => SettingsSchema.parse({ version: 1, snow: true, taskbarSnow }),
    devSnow: true,
    rng: () => 0.5,
    sendDuck: () => undefined,
    quiet: () => !snowmen,
    rollSoon: snowmen,
  })
  const walkTo = (x: number) => {
    const step = x > duck.middleX ? SCALE : -SCALE
    while (Math.abs(x - duck.middleX) >= SCALE) {
      duck.middleX += step
      duck.onPlaced()
    }
    vi.advanceTimersByTime(1000) // the next redraw
  }
  return { duck, service, walkTo }
}

const strips = () => opened.filter((s) => s.alive)
const on = (x: number) => strips().find((s) => s.bounds.x === x)
const deepest = (s: FakeStrip | undefined) => Math.max(...(s?.view?.snow ?? []))

describe('FloorService on two screens', () => {
  beforeEach(() => {
    opened.length = 0
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('lays the snow on each taskbar, not at one height across both', () => {
    setup()
    expect(strips().map((s) => s.bounds.y + s.bounds.height)).toEqual([1019, 1392])
    for (const s of strips()) expect(s.view?.snow).toHaveLength(s.bounds.width / SCALE)
  })

  it('keeps each trail on the screen it was walked on', () => {
    const { walkTo } = setup()
    walkTo(100)
    expect(deepest(on(0))).toBeGreaterThan(3)
    expect(deepest(on(-1707))).toBe(3)
    walkTo(-100)
    expect(deepest(on(-1707))).toBeGreaterThan(3)
    expect(strips()).toHaveLength(2) // the same two windows, not new ones
    expect(opened).toHaveLength(2)
  })

  // The strip is a screen-wide see-through window: redrawing it was most of the walk's CPU.
  it('redraws a walked-on strip at most once a second', () => {
    const { duck } = setup()
    const strip = on(0)
    const before = strip?.sends ?? 0
    for (let step = 0; step < 18; step++) {
      duck.middleX += 6 * SCALE
      duck.onPlaced()
      vi.advanceTimersByTime(167) // the duck moves 6 times a second
    }
    const redraws = (strip?.sends ?? 0) - before
    expect(redraws).toBeGreaterThanOrEqual(2)
    expect(redraws).toBeLessThanOrEqual(3)
  })

  // The ball leaves the duck as the snowman is built: waiting a second would show neither.
  it('shows a new snowman at once', () => {
    const { duck } = setup(true, true)
    let steps = 0
    while ((on(0)?.view?.snowmen.length ?? 0) === 0 && steps < 1000) {
      duck.middleX += SCALE
      duck.onPlaced() // no time passes
      steps++
    }
    expect(on(0)?.view?.snowmen).toHaveLength(1)
  })

  it('draws the laser dot on the screen it is on', () => {
    const { service } = setup()
    service.setLaserDot(-1707 + 50 * SCALE)
    expect(on(-1707)?.view?.dot).toBe(50)
    expect(on(0)?.view?.dot).toBeNull()
    service.setLaserDot(30 * SCALE)
    expect(on(-1707)?.view?.dot).toBeNull()
    expect(on(0)?.view?.dot).toBe(30)
    service.setLaserDot(undefined)
    expect(on(0)?.view?.dot).toBeNull()
  })

  it('opens only the strip with the dot when there is no snow, and closes it after', () => {
    const { service } = setup(false)
    expect(strips()).toHaveLength(0)
    service.setLaserDot(100)
    expect(strips().map((s) => s.bounds.x)).toEqual([0])
    service.setLaserDot(undefined)
    expect(strips()).toHaveLength(0)
  })

  it('listens to the strips pages only', () => {
    const { service } = setup()
    const strip = on(-1707)
    service.hover({} as never, true)
    expect(strips().some((s) => s.clicks)).toBe(false)
    service.hover(strip?.contents as never, true)
    expect(strip?.clicks).toBe(true)
    service.hover(strip?.contents as never, false)
    expect(strip?.clicks).toBe(false)
  })
})
