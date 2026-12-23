/**
 * The duck's windows are "always on top", but Windows sometimes leaves such windows (its own
 * taskbar too) behind ordinary ones, and the duck is out of sight until it restarts. Main looks
 * every couple of seconds whether that happened and brings them back (main/stay-on-top.ts).
 */

/** One window in front of one of ours. */
export interface WindowLook {
  readonly visible: boolean
  readonly topmost: boolean
  /** Visible on paper only (another virtual desktop, a suspended Store app). */
  readonly cloaked: boolean
}

/** Whether an ordinary window is in front: above an always-on-top one that should never be. */
export function isCovered(above: Iterable<WindowLook>): boolean {
  for (const window of above) {
    if (window.visible && !window.topmost && !window.cloaked) return true
  }
  return false
}

/** Tries in a row before slowing down. */
export const RAISE_TRIES = 3
/** After that, one try this often: while Windows won't have it, trying harder doesn't help. */
export const RAISE_AGAIN_MS = 30_000

/** Decides when to raise, so a window that can't be raised isn't pushed every two seconds. */
export class RaiseGuard {
  private tries = 0
  private last = 0

  shouldRaise(covered: boolean, now: number): boolean {
    if (!covered) {
      this.tries = 0
      return false
    }
    if (this.tries >= RAISE_TRIES && now - this.last < RAISE_AGAIN_MS) return false
    this.tries++
    this.last = now
    return true
  }
}
