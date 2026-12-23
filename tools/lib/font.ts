/**
 * Builds a small TrueType font from a glyph drawing (assets/src/font/*.txt), so the panel's
 * pixel font is our own art like the sprites. Every ink pixel becomes part of a rectangle.
 */

/** Font units per drawn pixel; the em is 10 pixels, so `font-size: 20px` doubles each pixel. */
const PX = 100
const EM = 10 * PX
/** Room above and below the baseline: a capital with an accent, and a descender. */
const ASCENT = 9
const DESCENT = 2
/** Advance of the space, in pixels; other glyphs advance by their width + 1. */
const SPACE = 4

export interface Glyph {
  /** Rows top to bottom. */
  readonly rows: readonly string[]
  /** How many of the last rows hang below the baseline. */
  readonly down: number
}

export function parseFont(source: string): Map<string, Glyph> {
  const glyphs = new Map<string, Glyph>()
  const marks = new Map<string, string[]>()
  const mixes: [string, string, string][] = []
  let rows: string[] | null = null
  for (const [index, raw] of source.split(/\r?\n/).entries()) {
    const line = raw.trim()
    if (line === '' || line.startsWith(';')) continue
    const words = line.split(/\s+/)
    if (words[0] === 'glyph') {
      const char = words[1] ?? ''
      if ([...char].length !== 1) throw new Error(`Line ${index + 1}: a glyph is one character`)
      if (glyphs.has(char)) throw new Error(`Line ${index + 1}: "${char}" is drawn twice`)
      rows = []
      glyphs.set(char, { rows, down: Number(words[2]?.replace('down=', '') ?? 0) })
    } else if (words[0] === 'mark') {
      rows = []
      marks.set(words[1] ?? '', rows)
    } else if (words[0] === 'mix') {
      mixes.push([words[1] ?? '', words[2] ?? '', words[3] ?? ''])
    } else if (/^[.#]+$/.test(line) && rows) {
      rows.push(line)
    } else {
      throw new Error(`Line ${index + 1}: cannot read "${line}"`)
    }
  }
  for (const [char, baseChar, markName] of mixes) {
    const base = glyphs.get(baseChar)
    const mark = marks.get(markName)
    if (!base || !mark) throw new Error(`mix "${char}": unknown letter or mark`)
    const width = Math.max(rowWidth(base.rows), rowWidth(mark))
    const center = (lines: readonly string[]) => {
      const left = Math.floor((width - rowWidth(lines)) / 2)
      return lines.map((l) => (' '.repeat(left) + l).padEnd(width).replaceAll(' ', '.'))
    }
    // Small letters keep a pixel of air under the mark; capitals have no room for it.
    const gap = base.rows.length - base.down <= 5 ? ['.'.repeat(width)] : []
    glyphs.set(char, { rows: [...center(mark), ...gap, ...center(base.rows)], down: base.down })
  }
  for (const [char, glyph] of glyphs) {
    const above = glyph.rows.length - glyph.down
    if (above > ASCENT || glyph.down > DESCENT) throw new Error(`"${char}" is too tall`)
  }
  return glyphs
}

const rowWidth = (rows: readonly string[]) => Math.max(0, ...rows.map((row) => row.length))

interface Rect {
  x0: number
  x1: number
  y0: number
  y1: number
}

/** Ink as few rectangles: runs per row, joined with the same run in the row above. */
function rectangles(glyph: Glyph): Rect[] {
  const done: Rect[] = []
  let open: Rect[] = []
  glyph.rows.forEach((row, index) => {
    const top = glyph.rows.length - glyph.down - index
    const next: Rect[] = []
    for (const run of row.matchAll(/#+/g)) {
      const x0 = run.index * PX
      const x1 = (run.index + run[0].length) * PX
      const above = open.find((r) => r.x0 === x0 && r.x1 === x1)
      if (above) {
        above.y0 = (top - 1) * PX
        next.push(above)
      } else {
        next.push({ x0, x1, y0: (top - 1) * PX, y1: top * PX })
      }
    }
    done.push(...open.filter((r) => !next.includes(r)))
    open = next
  })
  return [...done, ...open]
}

class Writer {
  private readonly bytes: number[] = []
  get length() {
    return this.bytes.length
  }
  u8(v: number) {
    this.bytes.push(v & 0xff)
    return this
  }
  u16(...values: number[]) {
    for (const v of values) this.u8(v >> 8).u8(v)
    return this
  }
  u32(...values: number[]) {
    for (const v of values) this.u16(v >>> 16, v & 0xffff)
    return this
  }
  buffer(data: Buffer) {
    for (const b of data) this.bytes.push(b)
    return this
  }
  done() {
    return Buffer.from(this.bytes)
  }
}

function glyphData(rects: readonly Rect[]): Buffer {
  if (rects.length === 0) return Buffer.alloc(0)
  const w = new Writer()
  // Clockwise: up, right, down (TrueType's outer contours).
  const points = rects.flatMap((r) => [
    [r.x0, r.y0],
    [r.x0, r.y1],
    [r.x1, r.y1],
    [r.x1, r.y0],
  ]) as [number, number][]
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  w.u16(rects.length, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys))
  rects.forEach((_, i) => {
    w.u16(i * 4 + 3)
  })
  w.u16(0) // no hinting instructions
  for (let i = 0; i < points.length; i++) w.u8(1) // on the curve, 16-bit deltas
  for (const axis of [0, 1] as const) {
    let last = 0
    for (const point of points) {
      w.u16(point[axis] - last)
      last = point[axis]
    }
  }
  if (w.length % 2) w.u8(0)
  return w.done()
}

function checksum(data: Buffer): number {
  const padded = Buffer.alloc(Math.ceil(data.length / 4) * 4)
  data.copy(padded)
  let sum = 0
  for (let i = 0; i < padded.length; i += 4) sum = (sum + padded.readUInt32BE(i)) >>> 0
  return sum
}

/** The largest power of two ≤ n, as TrueType's binary search headers want it. */
function searchHeader(count: number, unit: number): [number, number, number] {
  const log = Math.floor(Math.log2(count))
  const range = 2 ** log * unit
  return [range, log, count * unit - range]
}

function cmapTable(codes: readonly number[]): Buffer {
  // Glyph 0 is "missing"; the others follow code order, so a run of codes is a run of glyphs.
  const segments: { start: number; end: number; delta: number }[] = []
  codes.forEach((code, i) => {
    const last = segments.at(-1)
    if (last && last.end === code - 1) last.end = code
    else segments.push({ start: code, end: code, delta: (i + 1 - code) & 0xffff })
  })
  segments.push({ start: 0xffff, end: 0xffff, delta: 1 })
  const count = segments.length
  const sub = new Writer()
  sub.u16(4, 16 + count * 8, 0, count * 2, ...searchHeader(count, 2))
  sub.u16(...segments.map((s) => s.end), 0, ...segments.map((s) => s.start))
  sub.u16(...segments.map((s) => s.delta), ...segments.map(() => 0))
  return new Writer().u16(0, 1, 3, 1).u32(12).buffer(sub.done()).done()
}

function nameTable(family: string): Buffer {
  const names: [number, string][] = [
    [1, family],
    [2, 'Regular'],
    [3, `${family} 1.0`],
    [4, family],
    [6, `${family.replaceAll(' ', '')}-Regular`],
  ]
  const strings = names.map(([, text]) => Buffer.from(text, 'utf16le').swap16())
  const w = new Writer().u16(0, names.length, 6 + names.length * 12)
  let offset = 0
  names.forEach(([id], i) => {
    const length = strings[i]?.length ?? 0
    w.u16(3, 1, 0x409, id, length, offset)
    offset += length
  })
  for (const text of strings) w.buffer(text)
  return w.done()
}

export function buildFont(source: string, family = 'Duck Pixel'): Buffer {
  const drawn = parseFont(source)
  drawn.set(' ', { rows: [], down: 0 })
  const chars = [...drawn.keys()].sort((a, b) => (a.codePointAt(0) ?? 0) - (b.codePointAt(0) ?? 0))
  const missing: Glyph = { rows: ['####', '#..#', '#..#', '#..#', '#..#', '#..#', '####'], down: 0 }
  const glyphs = [missing, ...chars.map((c) => drawn.get(c) as Glyph)]
  const rects = glyphs.map(rectangles)
  const advances = glyphs.map((g) => (g.rows.length === 0 ? SPACE : rowWidth(g.rows) + 1) * PX)
  const lefts = rects.map((r) => (r.length ? Math.min(...r.map((q) => q.x0)) : 0))
  const widest = Math.max(...advances)

  const data = rects.map(glyphData)
  const loca = new Writer()
  let at = 0
  for (const glyph of data) {
    loca.u32(at)
    at += glyph.length
  }
  loca.u32(at)

  const codes = chars.map((c) => c.codePointAt(0) as number)
  const count = glyphs.length
  const top = ASCENT * PX
  const bottom = -DESCENT * PX
  const head = new Writer()
    .u32(0x10000, 0x10000, 0, 0x5f0f3cf5)
    .u16(0x000b, EM)
    .u32(0, 0, 0, 0)
    .u16(0, bottom, widest, top, 0, 8, 2, 1, 0)
  const hhea = new Writer()
    .u32(0x10000)
    .u16(top, bottom, 0, widest, 0, 0, widest, 1, 0, 0, 0, 0, 0, 0, 0, count)
  const maxp = new Writer()
    .u32(0x10000)
    .u16(
      count,
      Math.max(...rects.map((r) => r.length * 4)),
      Math.max(...rects.map((r) => r.length)),
    )
    .u16(0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0)
  const os2 = new Writer()
    .u16(4, Math.round(advances.reduce((a, b) => a + b, 0) / count), 400, 5, 0)
    .u16(500, 500, 0, 100, 500, 500, 0, 400, PX, 300, 0)
    .u16(0, 0, 0, 0, 0) // panose
    .u32(1, 0, 0, 0)
    .buffer(Buffer.from('DUCK'))
    .u16(0x40, codes[0] ?? 32, Math.min(0xffff, codes.at(-1) ?? 32))
    .u16(top, bottom, 0, top, -bottom)
    .u32(1, 0)
    .u16(5 * PX, 7 * PX, 0, 32, 0)
  const post = new Writer().u32(0x30000, 0).u16(-PX, PX).u32(0, 0, 0, 0, 0)
  const hmtx = new Writer()
  advances.forEach((advance, i) => {
    hmtx.u16(advance, lefts[i] ?? 0)
  })

  // Sorted by tag, as the format asks.
  const tables: [string, Buffer][] = [
    ['OS/2', os2.done()],
    ['cmap', cmapTable(codes)],
    ['glyf', Buffer.concat(data)],
    ['head', head.done()],
    ['hhea', hhea.done()],
    ['hmtx', hmtx.done()],
    ['loca', loca.done()],
    ['maxp', maxp.done()],
    ['name', nameTable(family)],
    ['post', post.done()],
  ]
  const directory = new Writer().u32(0x10000).u16(tables.length, ...searchHeader(tables.length, 16))
  let offset = 12 + tables.length * 16
  let headAt = 0
  const bodies: Buffer[] = []
  for (const [tag, table] of tables) {
    directory.buffer(Buffer.from(tag)).u32(checksum(table), offset, table.length)
    if (tag === 'head') headAt = offset
    const padded = Buffer.alloc(Math.ceil(table.length / 4) * 4)
    table.copy(padded)
    bodies.push(padded)
    offset += padded.length
  }
  const font = Buffer.concat([directory.done(), ...bodies])
  font.writeUInt32BE((0xb1b0afba - checksum(font)) >>> 0, headAt + 8)
  return font
}
