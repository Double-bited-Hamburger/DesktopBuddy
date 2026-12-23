/**
 * Places the bubble and its tail: the tail points at `at` (px from the window's left edge) and the
 * bubble, centred in its window, shifts just enough to keep the tail under itself. At a screen's
 * edge the duck is far from the window's middle, and a short bubble would leave the tail behind.
 */
export function pointTail(at: number): void {
  const bubble = document.querySelector<HTMLElement>('.bubble')
  const tail = document.getElementById('tail')
  if (!bubble || !tail) return
  const width = window.innerWidth
  const point = Math.max(14, Math.min(width - 14, at))
  tail.style.left = `${point - 6}px`
  const centred = (width - bubble.offsetWidth) / 2
  const left = Math.min(point - 14, Math.max(point + 14 - bubble.offsetWidth, centred))
  const kept = Math.max(4, Math.min(width - 4 - bubble.offsetWidth, left))
  bubble.style.transform = `translateX(${Math.round(kept - centred)}px)`
}
