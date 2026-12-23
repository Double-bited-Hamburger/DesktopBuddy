/**
 * Patterns for duck skins: stripes, seeds, stars… painted over a recolored duck frame. A pattern
 * follows the duck through every pose because it is measured from the frame's anchors, and it
 * only touches feathers (never the outline, eye or beak), found by their palette key in the
 * uncolored base frame. See docs/ART_BIBLE.md, "Skin patterns".
 */
import type { Point } from '../types'
import { packHex, packRgba } from './color'
import { buildRecolorMapping, recolorFrame } from './recolor'
import type { Frame, Sprite } from './types'

export const PATTERN_KINDS = [
  'stripes',
  'patches',
  'seeds',
  'knit',
  'stars',
  'glints',
  'scanlines',
  'code',
  'checks',
  'sprinkles',
  'crust',
  'ribs',
  'collar',
  'waves',
  'blossoms',
  'icing',
  'buttons',
  'cracks',
] as const
export type PatternKind = (typeof PATTERN_KINDS)[number]

export interface SkinPattern {
  readonly kind: PatternKind
  /** `#rrggbb`. */
  readonly ink: string
  /** A second color, for the kinds that use one (flower centers, buttons, stitches). */
  readonly ink2?: string
}

/** What makes a skin: replacement colors keyed by the duck's palette keys, and a pattern. */
export interface SkinLook {
  readonly palette?: Readonly<Record<string, string>>
  readonly pattern?: SkinPattern
}

const mod = (n: number, m: number) => ((n % m) + m) % m
/** 2 1 0 1 2 …: one tooth of a zigzag. */
const tooth = (n: number) => Math.abs(mod(n, 4) - 2)
/** A fixed scatter: the same pixels every time. */
const noise = (u: number, v: number) => (((u * 73856093) ^ (v * 19349663)) >>> 0) % 997

/** Feathers by palette key: head, body, chest, wing, tail. */
const FEATHERS = 'HAWSCGVT'
const BODY = 'WSC'

/** Spots measured from the neck anchor, for the kinds that place a few shapes. */
const FLOWERS: readonly Point[] = [
  { x: -16, y: 6 },
  { x: -8, y: 10 },
  { x: -1, y: 4 },
  { x: -13, y: 1 },
  { x: -2, y: -7 },
]

/** 1 = the middle of a small cross at one of `spots`, 2 = one of its four arms, 0 = neither. */
function cross(u: number, v: number, spots: readonly Point[]): 0 | 1 | 2 {
  for (const spot of spots) {
    const d = Math.abs(u - spot.x) + Math.abs(v - spot.y)
    if (d <= 1) return d === 0 ? 1 : 2
  }
  return 0
}

interface Pixel {
  /** Palette key of the base pixel. */
  readonly key: string
  readonly x: number
  readonly y: number
  /** Position from the neck anchor: u grows toward the beak, v downward. */
  readonly u: number
  readonly v: number
  /** Palette key of another base pixel, relative to this one. */
  readonly near: (dx: number, dy: number) => string
  readonly head: Point
}

/** The color a pattern puts on a feather pixel, or undefined to leave it. */
function inkAt(p: Pixel, { kind, ink, ink2 = ink }: SkinPattern): string | undefined {
  const { key, x, y, u, v } = p
  const body = BODY.includes(key)
  const wing = key === 'G' || key === 'V'
  const coat = body || wing
  const pick = (on: boolean, color = ink) => (on ? color : undefined)
  // Two square buttons down the chest.
  const button = body && u >= -1 && u <= 0 && [2, 3, 6, 7].includes(v)
  switch (kind) {
    case 'stripes':
      return pick((body || key === 'T') && mod(u + Math.floor(v / 4), 7) < 3)
    case 'patches': {
      const eye = [-2, -1, 0, 1, 2].some((dy) =>
        [-2, -1, 0, 1, 2].some(
          (dx) => Math.abs(dx) + Math.abs(dy) < 4 && 'EI'.includes(p.near(dx, dy) || ' '),
        ),
      )
      const ear = Math.abs(x - (p.head.x - 3)) + Math.abs(y - (p.head.y + 1)) <= 2
      return pick((key === 'H' || key === 'A') && (eye || ear))
    }
    case 'seeds':
      return pick(coat && mod(v, 4) < 2 && mod(u + Math.floor(v / 4) * 3, 6) === 0)
    case 'knit':
      if (!coat) return undefined
      if (v === 3 + tooth(u) || v === 9 + tooth(u)) return ink
      return pick(v === 7 && mod(u, 4) === 0, ink2)
    case 'stars': {
      const big = cross(u, v, FLOWERS)
      if (big) return big === 1 ? ink : ink2
      return pick(noise(u, v) % 23 === 0, ink2)
    }
    case 'glints': {
      const glint = cross(u, v, FLOWERS.slice(0, 3))
      return glint ? (glint === 1 ? '#ffffff' : ink) : undefined
    }
    case 'scanlines':
      return pick(mod(y, 2) === 0)
    case 'code':
      return pick(coat && mod(v, 3) === 0 && mod(u, 5) !== 0 && noise(Math.floor(u / 5), v) % 3 > 0)
    case 'checks':
      if (!coat && key !== 'T') return undefined
      if (mod(u, 5) === 0 && mod(v, 2) === 0) return ink2
      return pick(mod(Math.floor(u / 5) + Math.floor(v / 4), 2) === 1)
    case 'sprinkles': {
      const roll = noise(Math.floor(u / 2), v) % 11
      return roll === 0 ? ink : pick(roll === 1, ink2)
    }
    case 'crust':
      // Two pixels of crust all round the slice.
      return pick(
        !wing &&
          [1, 2].some((d) =>
            [p.near(-d, 0), p.near(d, 0), p.near(0, -d), p.near(0, d)].includes('K'),
          ),
      )
    case 'ribs':
      return pick(coat && mod(u, 6) === 0)
    case 'collar':
      return pick(
        (key === 'H' || key === 'A') && [1, 2].some((dy) => BODY.includes(p.near(0, dy) || ' ')),
      )
    case 'waves':
      return pick(coat && mod(v + Math.round(2 * Math.sin(u / 2.5)), 5) === 0)
    case 'blossoms': {
      const flower = cross(u, v, FLOWERS)
      return flower ? (flower === 1 ? ink2 : ink) : undefined
    }
    case 'icing':
      return button ? ink2 : pick(coat && v === 10 + tooth(u))
    case 'buttons':
      return pick(button)
    case 'cracks':
      return pick(coat && mod(u * 2 + v, 11) === 0 && mod(v, 4) !== 0)
  }
}

const NECK: Point = { x: 22, y: 14 }
const HEAD: Point = { x: 20, y: 5 }

/**
 * One duck frame in a skin's colors, with its pattern. `base` is the frame as baked and
 * `basePalette` its palette, which is how the feathers are told apart.
 */
export function skinFrame(
  base: Frame,
  basePalette: Readonly<Record<string, string>>,
  look: SkinLook,
): Frame {
  const colored = look.palette
    ? recolorFrame(base, buildRecolorMapping(basePalette, look.palette))
    : base
  const { pattern } = look
  if (!pattern) return colored

  const keys = new Map(Object.entries(basePalette).map(([key, hex]) => [packHex(hex), key]))
  const { width, height } = base
  const keyAt = (x: number, y: number): string => {
    if (x < 0 || y < 0 || x >= width || y >= height) return ''
    const i = (y * width + x) * 4
    const [r = 0, g = 0, b = 0, a = 0] = base.data.subarray(i, i + 4)
    return a === 0 ? '' : (keys.get(packRgba(r, g, b, a)) ?? '')
  }
  const neck = base.anchors.neck ?? NECK
  const head = base.anchors.head ?? HEAD
  const data = new Uint8ClampedArray(colored.data)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const key = keyAt(x, y)
      if (key === '' || !FEATHERS.includes(key)) continue
      const hex = inkAt(
        {
          key,
          x,
          y,
          u: x - neck.x,
          v: y - neck.y,
          near: (dx, dy) => keyAt(x + dx, y + dy),
          head,
        },
        pattern,
      )
      if (!hex) continue
      const i = (y * width + x) * 4
      const rgba = packHex(hex)
      data[i] = (rgba >>> 24) & 0xff
      data[i + 1] = (rgba >>> 16) & 0xff
      data[i + 2] = (rgba >>> 8) & 0xff
    }
  return { ...colored, data }
}

export function skinSprite(
  base: Sprite,
  basePalette: Readonly<Record<string, string>>,
  look: SkinLook,
): Sprite {
  if (!look.palette && !look.pattern) return base
  return { ...base, frames: base.frames.map((frame) => skinFrame(frame, basePalette, look)) }
}
