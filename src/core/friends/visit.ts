import type { Rect } from '../types'

/**
 * Where a friend's visiting duck stands (docs/FRIENDS.md): beside yours, or where you dragged it.
 * A spot is the duck's own middle and feet, so it stays put when the duck size changes.
 */
export interface Spot {
  readonly x: number
  readonly y: number
}

/** A window around a standing duck: `size` is the drawn duck, the rest holds its texts. */
export interface VisitorSize {
  readonly size: number
  readonly width: number
  readonly height: number
}

export interface VisitorPlace {
  readonly bounds: Rect
  /** The duck's offset from the window's middle: at a screen's edge the texts stay on screen. */
  readonly shift: number
  /** Where it really stands, after keeping it on a screen. */
  readonly spot: Spot
}

/** A press that moved less than this is a click, not a drag (screen px). */
export const DRAG_SLOP_PX = 4

/** Beside your duck on its right, or on its left near the screen's right edge. */
export function spotBeside(duck: Rect, area: Rect, visitor: VisitorSize): Spot {
  const half = visitor.size / 2
  const right = duck.x + duck.width + half
  // The whole window has to fit on the right, texts included.
  const fits = right + visitor.width / 2 <= area.x + area.width
  return { x: Math.round(fits ? right : duck.x - half), y: duck.y + duck.height }
}

/** How far a point is from a rectangle (0 inside). */
function distance(spot: Spot, area: Rect): number {
  const dx = Math.max(area.x - spot.x, 0, spot.x - (area.x + area.width))
  const dy = Math.max(area.y - spot.y, 0, spot.y - (area.y + area.height))
  return dx * dx + dy * dy
}

const clamp = (value: number, min: number, max: number) =>
  Math.round(Math.max(min, Math.min(value, max)))

/**
 * The window for a duck at `spot`, kept on the nearest screen (`areas`: every screen's work area,
 * at least one). A spot saved on a monitor that is gone comes back on one that is there.
 */
export function placeStanding(
  spot: Spot,
  areas: readonly Rect[],
  visitor: VisitorSize,
): VisitorPlace {
  const { size, width, height } = visitor
  // Feet on a screen's bottom edge count as on it (and not on the screen below).
  const inside = { x: spot.x, y: spot.y - 1 }
  let area = areas[0] as Rect
  for (const other of areas) if (distance(inside, other) < distance(inside, area)) area = other
  const x = clamp(spot.x, area.x + size / 2, area.x + area.width - size / 2)
  const y = clamp(spot.y, area.y + height, area.y + area.height)
  const left = clamp(x - width / 2, area.x, area.x + area.width - width)
  return {
    bounds: { x: left, y: y - height, width, height },
    shift: x - Math.round(left + width / 2),
    spot: { x, y },
  }
}
