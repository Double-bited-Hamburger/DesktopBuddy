import { seeded } from '../../core/economy/quests'
import type { ShowKind } from '../../core/toys/fireworks'
import {
  FIREWORK_PALETTE,
  FIREWORKS_H,
  FIREWORKS_STEP_MS,
  FIREWORKS_W,
  firePixels,
  planShow,
} from '../../core/toys/fireworks'

/** "#ffc83d" → [255, 200, 61]. */
function rgb(hex: string): readonly [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

// A New Year fireworks show (src/main/fireworks.ts): main opens this click-through window over
// the duck with the show's seed in the hash, and destroys it when the show is over. The page
// draws one frame per FIREWORKS_STEP_MS at stage size; CSS scales it up with hard pixels.
function main(): void {
  const [seedText = '0', kindText = 'short'] = location.hash.slice(1).split(':')
  const kind: ShowKind = kindText === 'midnight' ? 'midnight' : 'short'
  const show = planShow(seeded(Number(seedText) || 0), kind)
  const canvas = document.getElementById('fireworks') as HTMLCanvasElement
  canvas.width = FIREWORKS_W
  canvas.height = FIREWORKS_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas is unavailable')
  const colours = FIREWORK_PALETTE.map(rgb)
  const image = ctx.createImageData(FIREWORKS_W, FIREWORKS_H)
  const start = performance.now()
  const draw = () => {
    const t = performance.now() - start
    image.data.fill(0)
    for (const p of firePixels(show, t)) {
      const [r, g, b] = colours[p.c] ?? [255, 255, 255]
      const i = (p.y * FIREWORKS_W + p.x) * 4
      image.data[i] = r
      image.data[i + 1] = g
      image.data[i + 2] = b
      image.data[i + 3] = 255
    }
    ctx.putImageData(image, 0, 0)
    if (t >= show.endsAt) clearInterval(timer)
  }
  const timer = setInterval(draw, FIREWORKS_STEP_MS)
  draw()
}

main()
