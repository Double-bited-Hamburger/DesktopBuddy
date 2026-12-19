import type { FloorBounds } from './stage'
import { DUCK_FRAME_SIZE, DUCK_ORIGIN, floorBounds } from './stage'
import type { Rect } from './types'

/** Screen x of the duck's middle for a duck window at `x`. */
export function duckCenterX(x: number, scale: number): number {
  return x + (DUCK_ORIGIN.x + DUCK_FRAME_SIZE / 2) * scale
}

function overlapsVertically(a: Rect, b: Rect): boolean {
  return a.y < b.y + b.height && b.y < a.y + a.height
}

/**
 * The work areas the duck can walk over from `centerX`, left to right: the one under it (when
 * displays are stacked, the one whose floor is nearest `nearY`) and every one joined edge to edge.
 */
function joinedAreas(
  areas: readonly Rect[],
  centerX: number,
  scale: number,
  nearY: number,
): { readonly home: Rect; readonly chain: readonly Rect[] } | undefined {
  const under = areas.filter((a) => centerX >= a.x && centerX < a.x + a.width)
  const distance = (a: Rect) => Math.abs(floorBounds(a, scale).y - nearY)
  const home = under.reduce<Rect | undefined>(
    (best, a) => (best === undefined || distance(a) < distance(best) ? a : best),
    undefined,
  )
  if (!home) return undefined

  const chain = [home]
  for (let left = home; ; ) {
    const next = areas.find((a) => a.x + a.width === left.x && overlapsVertically(a, left))
    if (!next) break
    chain.unshift(next)
    left = next
  }
  for (let right = home; ; ) {
    const next = areas.find((a) => a.x === right.x + right.width && overlapsVertically(a, right))
    if (!next) break
    chain.push(next)
    right = next
  }
  return { home, chain }
}

/**
 * The floor under a duck whose middle is at `centerX`, given every display's work area.
 * `y` is the floor of the work area under the duck (when displays are stacked, the one whose floor
 * is nearest `nearY`). The walkable x range spans every work area joined edge to edge with it, so
 * the duck walks from one monitor onto the next instead of turning around at the seam.
 * Undefined when no work area is under the duck.
 */
export function floorAt(
  areas: readonly Rect[],
  centerX: number,
  scale: number,
  nearY: number,
): FloorBounds | undefined {
  const joined = joinedAreas(areas, centerX, scale, nearY)
  if (!joined) return undefined
  const { home, chain } = joined
  return {
    minX: floorBounds(chain[0] ?? home, scale).minX,
    maxX: floorBounds(chain.at(-1) ?? home, scale).maxX,
    y: floorBounds(home, scale).y,
  }
}

/** A strip of floor on one display, sitting on its taskbar (the snow, the laser dot). */
export interface FloorStrip extends Rect {
  /** The same display at the same size and duck scale has the same key. */
  readonly key: string
  /** Width in whole logical px. */
  readonly columns: number
  /** Where the display ends (up to one logical px past the strip's last column). */
  readonly right: number
}

/**
 * One strip per display the duck can walk over from `centerX`, left to right, `rows` logical px
 * tall. Never one strip across displays: each has its own taskbar height, and its own DPI.
 */
export function floorStrips(
  areas: readonly Rect[],
  centerX: number,
  scale: number,
  nearY: number,
  rows: number,
): FloorStrip[] {
  const chain = joinedAreas(areas, centerX, scale, nearY)?.chain ?? []
  return chain.map((a) => {
    const columns = Math.floor(a.width / scale)
    const height = rows * scale
    const bottom = a.y + a.height
    return {
      key: `${a.x},${bottom},${columns},${scale}`,
      x: a.x,
      y: bottom - height,
      width: columns * scale,
      height,
      columns,
      right: a.x + a.width,
    }
  })
}

/** The strip whose display is at screen x `x`. */
export function stripUnder(strips: readonly FloorStrip[], x: number): FloorStrip | undefined {
  return strips.find((s) => x >= s.x && x < s.right)
}

/**
 * Edge-peek (1.2.0): whether the floor's edge at screen x `edgeX` on `side` is an outer edge of
 * the desktop, with no display joined there (a seam between two monitors never counts). `y` is a
 * height on the floor's display, to tell side-by-side displays from stacked ones.
 */
export function isOuterEdge(
  areas: readonly Rect[],
  edgeX: number,
  side: -1 | 1,
  y: number,
): boolean {
  const probe = side === 1 ? edgeX + 1 : edgeX - 2
  return !areas.some((a) => probe >= a.x && probe < a.x + a.width && y >= a.y && y < a.y + a.height)
}
