import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { NO_FACE_POSES, NO_OUTFIT_POSES } from '../../src/core/anim/clips'
import { BEAK_DOWN_POSES, resolveCosmeticOverlays } from '../../src/core/sprite/cosmetics'
import { parsePxl } from '../../src/core/sprite/pxl'
import { DUCK_ORIGIN, STAGE_SIZE } from '../../src/core/stage'

/**
 * New Year update: the party horn stuck out past the duck's window when it pecked or bowed (the
 * beak points down at the edge there), and most of it was cut off. Every face item, with the
 * frame the duck would really draw (core/sprite/cosmetics.ts), must stay whole on the stage on
 * every duck frame it is worn on.
 *
 * Known and older: the moustache loses a few pixels on the beak-down frames. Listed here with
 * the most it may lose, so it can't get worse and the test fails once it is fixed.
 */
const KNOWN_CLIPS: Readonly<Record<string, number>> = { moustache: 9 }

const SRC = join(__dirname, '../../assets/src')
const duck = parsePxl(readFileSync(join(SRC, 'ducks/duck.pxl'), 'utf8'))
const worn = duck.frames.filter(
  (frame) => !NO_OUTFIT_POSES.has(frame.name) && !NO_FACE_POSES.has(frame.name),
)

describe('face items stay on the stage', () => {
  const faces = readdirSync(join(SRC, 'faces')).filter((file) => file.endsWith('.pxl'))

  it.each(faces)('%s', (file) => {
    const item = parsePxl(readFileSync(join(SRC, 'faces', file), 'utf8'))
    let worst = 0
    const clipped: string[] = []
    for (const frame of worn) {
      const face = frame.anchors.face ?? duck.anchors.face
      if (!face) continue
      const name = resolveCosmeticOverlays({
        state: 'idle',
        pose: frame.name,
        nowMs: 0,
        moving: 'still',
        airborne: false,
        raining: false,
        sinceWakeMs: -1,
        items: { face: item.name },
      }).face
      const look = item.frames.find((f) => f.name === name) ?? item.frames[0]
      if (!look) continue
      const anchor = look.anchors.face ?? item.anchors.face
      if (!anchor) continue
      let off = 0
      look.rows.forEach((row, y) => {
        ;[...row].forEach((key, x) => {
          if (key === '.') return
          const sx = DUCK_ORIGIN.x + face.x - anchor.x + x
          const sy = DUCK_ORIGIN.y + face.y - anchor.y + y
          if (sx < 0 || sy < 0 || sx >= STAGE_SIZE || sy >= STAGE_SIZE) off++
        })
      })
      if (off > 0) clipped.push(`${frame.name}: ${off} px`)
      worst = Math.max(worst, off)
    }
    const allowed = KNOWN_CLIPS[item.name]
    if (allowed === undefined) expect(clipped).toEqual([])
    else {
      expect(worst).toBeGreaterThan(0)
      expect(worst).toBeLessThanOrEqual(allowed)
    }
  })

  it('takes the party horn out on every beak-down frame the duck has', () => {
    for (const pose of BEAK_DOWN_POSES) expect(duck.frames.some((f) => f.name === pose)).toBe(true)
  })
})
