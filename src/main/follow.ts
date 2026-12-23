// Where a bubble or message card stands over a duck, and when it moves with it. No Electron here.

interface Point {
  readonly x: number
  readonly y: number
}

interface Box extends Point {
  readonly width: number
  readonly height: number
}

/**
 * A window of `size` standing on a duck's head: centred over it and kept on the screen (`area`).
 * `tail` is where its little tail points, in px from its left edge.
 */
export function standOn(
  head: Point,
  size: { readonly width: number; readonly height: number },
  area: Box,
): Point & { readonly tail: number } {
  const max = area.x + area.width - size.width
  const x = Math.round(Math.min(Math.max(head.x - size.width / 2, area.x), max))
  const y = Math.round(Math.max(area.y, head.y - size.height))
  return { x, y, tail: Math.round(head.x - x) }
}

/** The pointer this close to a window counts as on it. */
const NEAR_PX = 12
export const HOLD_RETRY_MS = 400

const near = (point: Point, box: Box): boolean =>
  point.x >= box.x - NEAR_PX &&
  point.x <= box.x + box.width + NEAR_PX &&
  point.y >= box.y - NEAR_PX &&
  point.y <= box.y + box.height + NEAR_PX

/**
 * Moves a window along with its duck, but not from under the pointer: buttons must stay put to be
 * clicked. While the pointer is on it, it looks again shortly (a timer only for that long).
 */
export class Follower {
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(private readonly cursor: () => Point) {}

  /** `window`: its bounds now, if it has buttons to hold still for; `move`: go to the duck. */
  follow(window: () => Box | undefined, move: () => void): void {
    this.stop()
    const box = window()
    if (box && near(this.cursor(), box)) {
      this.timer = setTimeout(() => this.follow(window, move), HOLD_RETRY_MS)
      return
    }
    move()
  }

  stop(): void {
    clearTimeout(this.timer)
    this.timer = undefined
  }
}
