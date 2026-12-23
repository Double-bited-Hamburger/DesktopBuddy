import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import en from '../../assets/i18n/en.json'
import itStrings from '../../assets/i18n/it.json'
import { buildFont, parseFont } from '../../tools/lib/font'

const source = readFileSync(join(__dirname, '../../assets/src/font/duck-pixel.txt'), 'utf8')

/** Every string in a translation file. */
function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  return value && typeof value === 'object' ? Object.values(value).flatMap(strings) : []
}

describe('the pixel font', () => {
  it('draws every letter the two languages use (emoji come from the system)', () => {
    const glyphs = parseFont(source)
    const used = new Set([...strings(en), ...strings(itStrings)].join(''))
    const pictures = /[\p{Extended_Pictographic}\p{Variation_Selector}]/u
    const missing = [...used].filter((c) => c !== ' ' && !glyphs.has(c) && !pictures.test(c))
    expect(missing).toEqual([])
  })

  it('builds a TrueType file with a valid overall checksum', () => {
    const font = buildFont(source)
    expect(font.readUInt32BE(0)).toBe(0x10000)
    let sum = 0
    for (let i = 0; i < font.length; i += 4) sum = (sum + font.readUInt32BE(i)) >>> 0
    expect(sum).toBe(0xb1b0afba)
  })

  it('rejects a letter taller than the line', () => {
    expect(() => parseFont(`glyph A\n${'#\n'.repeat(10)}`)).toThrow(/too tall/)
  })
})
