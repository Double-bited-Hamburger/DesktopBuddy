import { describe, expect, it } from 'vitest'
import { BUBBLE_MS } from '../../src/core/care/welcome'
import { seeded } from '../../src/core/economy/quests'
import { recapYear, yearRecap } from '../../src/core/economy/year-recap'
import {
  applySettingsPatch,
  DEFAULT_SETTINGS,
  SettingsSchema,
} from '../../src/core/settings/settings'
import { AULD_LANG_SYNE, CAROLS, carolMs, findSong, pickCarol } from '../../src/core/sound/carols'
import {
  burstAt,
  FIREWORK_PALETTE,
  FIREWORKS_H,
  FIREWORKS_STEP_MS,
  FIREWORKS_W,
  firePixels,
  fireworkSounds,
  planShow,
  RISE_MS,
} from '../../src/core/toys/fireworks'
import {
  CHEER_MS,
  COUNTDOWN_S,
  countdownSteps,
  isNewYearSeason,
  msUntilCountdown,
  newYearOf,
} from '../../src/core/toys/new-year'

const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0, ms = 0) =>
  new Date(y, m - 1, d, h, min, s, ms)

describe('New Year countdown', () => {
  it('fireworks are in season on New Year’s Eve and Day only', () => {
    expect(isNewYearSeason(at(2026, 12, 31, 9))).toBe(true)
    expect(isNewYearSeason(at(2027, 1, 1, 22))).toBe(true)
    expect(isNewYearSeason(at(2026, 12, 30, 23))).toBe(false)
    expect(isNewYearSeason(at(2027, 1, 2, 0))).toBe(false)
    expect(isNewYearSeason(at(2026, 6, 1))).toBe(false)
  })

  it('waits for ten seconds to midnight on 31 December', () => {
    expect(msUntilCountdown(at(2026, 12, 31, 23, 59, 0))).toBe(50_000)
    expect(msUntilCountdown(at(2026, 12, 15, 12))).toBe(
      at(2026, 12, 31, 23, 59, 50).getTime() - at(2026, 12, 15, 12).getTime(),
    )
    // Inside the countdown, and just after midnight: on now.
    expect(msUntilCountdown(at(2026, 12, 31, 23, 59, 55))).toBe(0)
    expect(msUntilCountdown(at(2027, 1, 1, 0, 0, 30))).toBe(0)
    // Well past midnight: the next one is a year away.
    expect(msUntilCountdown(at(2027, 1, 1, 0, 2))).toBe(
      at(2027, 12, 31, 23, 59, 50).getTime() - at(2027, 1, 1, 0, 2).getTime(),
    )
  })

  it('counts 10 … 1, then cheers at midnight', () => {
    const steps = countdownSteps(at(2026, 12, 31, 23, 59, 50))
    expect(steps.map((s) => s.n)).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0])
    expect(steps.map((s) => s.at)).toEqual([
      0, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10_000,
    ])
    expect(steps.length).toBe(COUNTDOWN_S + 1)
  })

  it('started late, only counts what is left', () => {
    const steps = countdownSteps(at(2026, 12, 31, 23, 59, 56, 400))
    expect(steps.map((s) => s.n)).toEqual([4, 3, 2, 1, 0])
    expect(steps[0]?.at).toBe(0)
    expect(steps.at(-1)?.at).toBe(3600)
    expect(countdownSteps(at(2027, 1, 1, 0, 0, 20))).toEqual([{ at: 0, n: 0 }])
  })

  it('lets the cheer be read, then closes it for the fireworks (one window at a time)', () => {
    expect(CHEER_MS).toBeGreaterThanOrEqual(2000)
    expect(CHEER_MS).toBeLessThan(BUBBLE_MS)
  })

  it('wishes the year that is starting', () => {
    expect(newYearOf(at(2026, 12, 31, 23, 59, 55))).toBe(2027)
    expect(newYearOf(at(2027, 1, 1, 0, 0, 10))).toBe(2027)
  })

  it('has a switch, on by default, that leaves the rest alone', () => {
    expect(DEFAULT_SETTINGS.newYear).toBe(true)
    expect(SettingsSchema.parse({ version: 1 }).newYear).toBe(true)
    const before = { ...DEFAULT_SETTINGS, carols: false }
    expect(applySettingsPatch(before, { newYear: false })).toEqual({ ...before, newYear: false })
    expect(applySettingsPatch(before, { newYear: 1 })).toBeUndefined()
  })
})

describe('Auld Lang Syne', () => {
  it('is a song of its own, never picked as a December carol', () => {
    expect(CAROLS.some((c) => c.id === AULD_LANG_SYNE.id)).toBe(false)
    for (const roll of [0, 0.3, 0.6, 0.99])
      expect(pickCarol(() => roll, undefined).id).not.toBe(AULD_LANG_SYNE.id)
    expect(findSong('auld-lang-syne')).toBe(AULD_LANG_SYNE)
    expect(findSong('jingle-bells')?.id).toBe('jingle-bells')
    expect(findSong(null)).toBeUndefined()
  })

  it('is a pleasant length with its words in order', () => {
    expect(carolMs(AULD_LANG_SYNE)).toBeGreaterThan(8_000)
    expect(carolMs(AULD_LANG_SYNE)).toBeLessThan(30_000)
    const starts = AULD_LANG_SYNE.lines.map((l) => l.at)
    expect([...starts].sort((a, b) => a - b)).toEqual(starts)
  })
})

describe('fireworks', () => {
  it('stay within 16 colours', () => {
    expect(FIREWORK_PALETTE.length).toBeLessThanOrEqual(16)
    expect(new Set(FIREWORK_PALETTE).size).toBe(FIREWORK_PALETTE.length)
  })

  it('plan the same show from the same seed', () => {
    expect(planShow(seeded(7), 'short')).toEqual(planShow(seeded(7), 'short'))
    expect(planShow(seeded(7), 'short')).not.toEqual(planShow(seeded(8), 'short'))
  })

  it.each(['short', 'midnight'] as const)(
    'a %s show lights up, stays on the stage and ends',
    (kind) => {
      const show = planShow(seeded(42), kind)
      expect(show.rockets.length).toBeGreaterThan(kind === 'short' ? 6 : 18)
      expect(show.endsAt).toBeLessThan(kind === 'short' ? 14_000 : 22_000)
      let lit = 0
      for (let t = 0; t < show.endsAt; t += FIREWORKS_STEP_MS) {
        for (const p of firePixels(show, t)) {
          lit++
          expect(p.x).toBeGreaterThanOrEqual(0)
          expect(p.y).toBeGreaterThanOrEqual(0)
          expect(p.x).toBeLessThan(FIREWORKS_W)
          expect(p.y).toBeLessThan(FIREWORKS_H)
          expect(Number.isInteger(p.x) && Number.isInteger(p.y)).toBe(true)
          expect(FIREWORK_PALETTE[p.c]).toBeDefined()
        }
      }
      expect(lit).toBeGreaterThan(500)
      expect(firePixels(show, show.endsAt + 1)).toEqual([])
    },
  )

  it('bursts where the rocket climbed to, after it rose', () => {
    const show = planShow(seeded(3), 'short')
    const rocket = show.rockets[0]
    if (!rocket) throw new Error('no rocket')
    expect(burstAt(rocket)).toBe(rocket.launchAt + RISE_MS)
    const flash = firePixels(show, burstAt(rocket) + 1)
    expect(flash).toContainEqual({ x: rocket.bx, y: rocket.by, c: 15 })
  })

  it('whistles at each launch and crackles at each burst, in order', () => {
    const show = planShow(seeded(5), 'midnight')
    const sounds = fireworkSounds(show)
    expect(sounds.length).toBe(show.rockets.length * 2)
    const times = sounds.map((s) => s.at)
    expect([...times].sort((a, b) => a - b)).toEqual(times)
  })
})

describe('year recap', () => {
  const ts = (y: number, m: number, d: number, h = 12) => at(y, m, d, h).getTime()

  it('shows this year from 26 December and last year until 7 January', () => {
    expect(recapYear(at(2026, 12, 25))).toBeUndefined()
    expect(recapYear(at(2026, 12, 26))).toBe(2026)
    expect(recapYear(at(2027, 1, 7, 23))).toBe(2026)
    expect(recapYear(at(2027, 1, 8))).toBeUndefined()
  })

  it('adds up the year from the points history', () => {
    const entries = [
      { ts: ts(2025, 12, 31), source: 'pet', delta: 5 }, // last year
      { ts: ts(2026, 3, 1, 9), source: 'pet', delta: 2 },
      { ts: ts(2026, 3, 1, 10), source: 'pet', delta: 2 },
      { ts: ts(2026, 3, 2), source: 'fishing', delta: 6 },
      { ts: ts(2026, 4, 2), source: 'quest', delta: 30 },
      { ts: ts(2026, 4, 3), source: 'store', delta: -50 }, // spent: a day, no points
      { ts: ts(2026, 4, 4), source: 'refund', delta: 10 }, // a duplicate: not earned
      { ts: ts(2027, 1, 1), source: 'pet', delta: 2 }, // next year
    ]
    expect(yearRecap(entries, 2026)).toEqual({
      year: 2026,
      days: 5,
      points: 40,
      pets: 2,
      fish: 1,
      quests: 1,
      favourite: 'fishing',
    })
  })

  it('has nothing to show for a year without history', () => {
    expect(yearRecap([], 2026)).toBeUndefined()
    expect(yearRecap([{ ts: ts(2025, 5, 5), source: 'pet', delta: 2 }], 2026)).toBeUndefined()
  })
})
