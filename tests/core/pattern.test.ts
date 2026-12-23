import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseCatalog } from '../../src/core/catalog/catalog'
import { PATTERN_KINDS, skinFrame } from '../../src/core/sprite/pattern'
import { parsePxl, pxlToSprite } from '../../src/core/sprite/pxl'

const doc = parsePxl(readFileSync(join(__dirname, '../../assets/src/ducks/duck.pxl'), 'utf8'))
const duck = pxlToSprite(doc)
const catalog = parseCatalog(
  JSON.parse(readFileSync(join(__dirname, '../../assets/economy/catalog.json'), 'utf8')),
)
const skins = catalog.items.filter((item) => item.slot === 'skin')
const idle = duck.frames.find((frame) => frame.name === 'idle')
if (!idle) throw new Error('no idle frame')

/** Pixels that differ between two frames of the same size. */
function changed(a: Uint8ClampedArray, b: Uint8ClampedArray): number[] {
  const at: number[] = []
  for (let i = 0; i < a.length; i += 4)
    if ([0, 1, 2, 3].some((c) => a[i + c] !== b[i + c])) at.push(i / 4)
  return at
}

describe('skin patterns', () => {
  it('every kind paints something on the standing duck', () => {
    for (const kind of PATTERN_KINDS) {
      const painted = skinFrame(idle, doc.palette, { pattern: { kind, ink: '#010203' } })
      expect(changed(idle.data, painted.data).length, kind).toBeGreaterThan(0)
    }
  })

  it('never paints the outline, the eye, the beak or the empty space', () => {
    const untouchable = ['K', 'E', 'I', 'O', 'D'].map((key) => doc.palette[key]?.toLowerCase())
    const hex = (i: number) =>
      `#${[0, 1, 2].map((c) => (idle.data[i * 4 + c] ?? 0).toString(16).padStart(2, '0')).join('')}`
    for (const kind of PATTERN_KINDS) {
      const painted = skinFrame(idle, doc.palette, { pattern: { kind, ink: '#010203' } })
      for (const i of changed(idle.data, painted.data)) {
        expect(idle.data[i * 4 + 3], kind).toBe(255)
        expect(untouchable, kind).not.toContain(hex(i))
      }
    }
  })

  it('no two skins look alike', () => {
    const seen = new Map<string, string>()
    for (const skin of skins) {
      const look = Buffer.from(skinFrame(idle, doc.palette, skin).data).toString('base64')
      expect(seen.get(look), `${skin.id} looks like`).toBeUndefined()
      seen.set(look, skin.id)
    }
  })

  it('a skin with a pattern differs from its colors alone', () => {
    for (const skin of skins.filter((item) => item.pattern)) {
      for (const frame of duck.frames) {
        const plain = skinFrame(frame, doc.palette, { palette: skin.palette })
        const painted = skinFrame(frame, doc.palette, skin)
        // Turned away or head down, a small mark may be out of sight; standing, it never is.
        if (frame.name === 'idle') {
          expect(changed(plain.data, painted.data).length, skin.id).toBeGreaterThan(1)
        }
      }
    }
  })
})
