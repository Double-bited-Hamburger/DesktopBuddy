import type { Tone } from '../sound/chip'
import type { Rng } from '../types'

/**
 * Fireworks (New Year update): a short show in a small click-through window over the duck.
 * Rockets rise from the bottom of the window and burst into rings, sparkles or willows. Pure:
 * a show is planned from a seed, and what is lit at any moment is worked out from the plan, so
 * the window (which draws) and the duck page (which plays the pops) agree without talking.
 * Hard pixels from one fixed palette, no partial alpha, drawn at the duck's integer scale.
 */

/** The window's stage, in logical px (the duck's scale makes it 216×168 at 3×). */
export const FIREWORKS_W = 72
export const FIREWORKS_H = 56
/** Redrawn this often while the show is on (12 fps, the duck's own budget). */
export const FIREWORKS_STEP_MS = 83
/** A rocket climbs this long before it bursts. */
export const RISE_MS = 800

/** 5 colour families × bright, mid and dark, then white: 16 colours, as the art bible allows. */
export const FIREWORK_PALETTE: readonly string[] = [
  '#fff1a8',
  '#ffc83d',
  '#b8741a', // gold
  '#ffb3e6',
  '#ff4fb8',
  '#a3247a', // magenta
  '#b8fff0',
  '#3fe0c5',
  '#1f8a7d', // teal
  '#bcd4ff',
  '#4f8bff',
  '#2a4bb0', // blue
  '#ffc0b0',
  '#ff5a3d',
  '#a82a1f', // red
  '#ffffff',
]
const WHITE = 15
const FAMILIES = 5

export type BurstKind = 'ring' | 'sparkle' | 'willow'
export type ShowKind = 'short' | 'midnight'

interface Spark {
  /** Unit direction. */
  readonly dx: number
  readonly dy: number
  /** How far it flies out (px). */
  readonly reach: number
}

export interface Rocket {
  readonly launchAt: number
  /** Where it leaves the bottom edge, and where it bursts. */
  readonly x0: number
  readonly bx: number
  readonly by: number
  readonly kind: BurstKind
  /** 0–4: which colour family. */
  readonly family: number
  readonly sparks: readonly Spark[]
}

export interface Show {
  readonly rockets: readonly Rocket[]
  /** When the last spark has gone (ms from the start). */
  readonly endsAt: number
}

export interface FirePixel {
  readonly x: number
  readonly y: number
  /** An index into FIREWORK_PALETTE. */
  readonly c: number
}

const LIFE_MS: Readonly<Record<BurstKind, number>> = { ring: 1400, sparkle: 1400, willow: 2000 }
/** How hard sparks fall (px/s²) and how fast they slow down. */
const GRAVITY: Readonly<Record<BurstKind, number>> = { ring: 2, sparkle: 2, willow: 5 }
const DRAG = 4

/** The launch plan: how long rockets go up for, and the gap between two. */
const PLANS: Readonly<Record<ShowKind, { launchMs: number; gap: [number, number] }>> = {
  short: { launchMs: 10_000, gap: [650, 1300] },
  midnight: { launchMs: 17_000, gap: [400, 900] },
}
/** The midnight show ends with this many rockets at once. */
const FINALE = 4

function between(rng: Rng, min: number, max: number): number {
  return min + rng() * (max - min)
}

function sparksFor(kind: BurstKind, rng: Rng): Spark[] {
  if (kind === 'ring') {
    const n = 16
    return Array.from({ length: n }, (_, i) => {
      const angle = (i / n) * Math.PI * 2
      return { dx: Math.cos(angle), dy: Math.sin(angle), reach: 10 }
    })
  }
  if (kind === 'willow') {
    const n = 12
    return Array.from({ length: n }, (_, i) => {
      const angle = (i / n) * Math.PI * 2 + 0.2
      return { dx: Math.cos(angle), dy: Math.sin(angle), reach: 7 }
    })
  }
  return Array.from({ length: 20 }, () => {
    const angle = rng() * Math.PI * 2
    return { dx: Math.cos(angle), dy: Math.sin(angle), reach: between(rng, 3, 12) }
  })
}

function rocketAt(rng: Rng, launchAt: number): Rocket {
  const kinds: readonly BurstKind[] = ['ring', 'sparkle', 'willow']
  const kind = kinds[Math.floor(rng() * kinds.length)] ?? 'ring'
  const bx = Math.round(between(rng, 12, FIREWORKS_W - 12))
  const by = Math.round(between(rng, 10, 24))
  const x0 = Math.min(FIREWORKS_W - 3, Math.max(2, bx + Math.round(between(rng, -6, 6))))
  return {
    launchAt: Math.round(launchAt),
    x0,
    bx,
    by,
    kind,
    family: Math.floor(rng() * FAMILIES),
    sparks: sparksFor(kind, rng),
  }
}

/** Plans a show: `short` from the Play menu, `midnight` (longer, with a finale) at New Year. */
export function planShow(rng: Rng, kind: ShowKind): Show {
  const plan = PLANS[kind]
  const rockets: Rocket[] = []
  for (let t = 0; t < plan.launchMs; t += between(rng, plan.gap[0], plan.gap[1]))
    rockets.push(rocketAt(rng, t))
  if (kind === 'midnight')
    for (let i = 0; i < FINALE; i++) rockets.push(rocketAt(rng, plan.launchMs + i * 90))
  const endsAt = Math.max(...rockets.map((r) => r.launchAt + RISE_MS + LIFE_MS[r.kind]))
  return { rockets, endsAt }
}

/** When a rocket bursts. */
export function burstAt(rocket: Rocket): number {
  return rocket.launchAt + RISE_MS
}

function inside(p: FirePixel): boolean {
  return p.x >= 0 && p.y >= 0 && p.x < FIREWORKS_W && p.y < FIREWORKS_H
}

/** Everything lit `t` ms into the show (later pixels are drawn over earlier ones). */
export function firePixels(show: Show, t: number): FirePixel[] {
  const out: FirePixel[] = []
  const step = Math.floor(t / FIREWORKS_STEP_MS)
  for (const rocket of show.rockets) {
    const since = t - rocket.launchAt
    if (since < 0) continue
    const shade = rocket.family * 3
    if (since < RISE_MS) {
      const k = since / RISE_MS
      const ease = 1 - (1 - k) * (1 - k)
      const x = Math.round(rocket.x0 + (rocket.bx - rocket.x0) * ease)
      const y = Math.round(FIREWORKS_H - 1 + (rocket.by - (FIREWORKS_H - 1)) * ease)
      out.push({ x, y: y + 2, c: 2 }, { x, y: y + 1, c: 1 }, { x, y, c: WHITE })
      continue
    }
    const age = since - RISE_MS
    const life = LIFE_MS[rocket.kind]
    if (age >= life) continue
    const f = age / life
    const s = age / 1000
    if (f < 0.08) out.push({ x: rocket.bx, y: rocket.by, c: WHITE })
    const colour = shade + (f < 0.3 ? 0 : f < 0.65 ? 1 : 2)
    const fall = GRAVITY[rocket.kind] * s * s
    rocket.sparks.forEach((spark, i) => {
      // Sparkles twinkle out: each one is lit on every other step near the end.
      if (rocket.kind === 'sparkle' && f > 0.5 && (i + step) % 2 === 0) return
      const out1 = spark.reach * (1 - Math.exp(-DRAG * s))
      const x = Math.round(rocket.bx + spark.dx * out1)
      const y = Math.round(rocket.by + spark.dy * out1 + fall)
      // A willow leaves a short dark trail behind each spark.
      if (rocket.kind === 'willow' && f > 0.2) out.push({ x, y: y - 1, c: shade + 2 })
      out.push({ x, y, c: colour })
    })
  }
  return out.filter(inside)
}

/** A burst: a low thump, then a few crackles. */
const CRACKLE: readonly Tone[] = [
  { wave: 'square', from: 260, to: 70, ms: 120, gain: 0.28 },
  { rest: 20 },
  { wave: 'triangle', from: 2000, to: 1500, ms: 30, gain: 0.08 },
  { rest: 40 },
  { wave: 'triangle', from: 1700, to: 1300, ms: 30, gain: 0.07 },
  { rest: 50 },
  { wave: 'triangle', from: 1900, to: 1400, ms: 30, gain: 0.06 },
]
/** A rocket going up: a thin rising whistle. */
const WHISTLE: readonly Tone[] = [
  { wave: 'triangle', from: 600, to: 1500, ms: Math.round(RISE_MS * 0.8), gain: 0.04 },
]

/** The show's sounds: a whistle per launch and a crackle per burst, each starting at `at` ms. */
export function fireworkSounds(show: Show): { at: number; tones: readonly Tone[] }[] {
  return show.rockets
    .flatMap((rocket) => [
      { at: rocket.launchAt, tones: WHISTLE },
      { at: burstAt(rocket), tones: CRACKLE },
    ])
    .sort((a, b) => a.at - b.at)
}
