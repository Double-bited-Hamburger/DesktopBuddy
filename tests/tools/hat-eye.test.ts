import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { NO_OUTFIT_POSES } from '../../src/core/anim/clips'
import { parsePxl } from '../../src/core/sprite/pxl'

/**
 * 1.3.0: hats sat over the duck's eye (the owner noticed). No hat may paint over an eye pixel
 * (E or I) on any duck frame it is worn on, except the ones that hide the whole head on purpose.
 */
const COVERS_EYE_ON_PURPOSE = new Set(['demon-hunter-helmet', 'stealth-box'])

const SRC = join(__dirname, '../../assets/src')
const duck = parsePxl(readFileSync(join(SRC, 'ducks/duck.pxl'), 'utf8'))

/** Every duck frame a hat is drawn on, with its head anchor and its eye pixels. */
const frames = duck.frames
  .filter((frame) => !NO_OUTFIT_POSES.has(frame.name))
  .map((frame) => {
    const eye: { x: number; y: number }[] = []
    frame.rows.forEach((row, y) => {
      ;[...row].forEach((key, x) => {
        if (key === 'E' || key === 'I') eye.push({ x, y })
      })
    })
    return { name: frame.name, head: frame.anchors.head ?? duck.anchors.head, eye }
  })

describe('hats leave the eye alone', () => {
  const hats = readdirSync(join(SRC, 'hats')).filter((file) => file.endsWith('.pxl'))

  it.each(hats)('%s', (file) => {
    const hat = parsePxl(readFileSync(join(SRC, 'hats', file), 'utf8'))
    if (COVERS_EYE_ON_PURPOSE.has(hat.name)) return
    const covered: string[] = []
    for (const look of hat.frames) {
      const anchor = look.anchors.head ?? hat.anchors.head
      if (!anchor) continue
      for (const frame of frames) {
        if (!frame.head) continue
        const dx = frame.head.x - anchor.x
        const dy = frame.head.y - anchor.y
        for (const { x, y } of frame.eye) {
          const key = look.rows[y - dy]?.[x - dx]
          if (key !== undefined && key !== '.') covered.push(`${look.name} on ${frame.name}`)
        }
      }
    }
    expect([...new Set(covered)]).toEqual([])
  })
})
