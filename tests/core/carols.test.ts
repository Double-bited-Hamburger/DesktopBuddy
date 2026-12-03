import { describe, expect, it } from 'vitest'
import {
  CAROLS,
  carolMs,
  carolTones,
  lineTimes,
  noteHz,
  parseTune,
  pickCarol,
} from '../../src/core/sound/carols'
import { soundLengthMs } from '../../src/core/sound/chip'

describe('Christmas carols', () => {
  it('knows its notes', () => {
    expect(noteHz('A4')).toBe(440)
    expect(noteHz('C4')).toBeCloseTo(261.63, 1)
    expect(noteHz('F#4')).toBeCloseTo(369.99, 1)
    expect(noteHz('Bb3')).toBeCloseTo(233.08, 1)
    expect(noteHz('H4')).toBeUndefined()
  })

  it.each(CAROLS.map((carol) => [carol.id, carol] as const))(
    '%s parses, fits its words and is a pleasant length',
    (_id, carol) => {
      const notes = parseTune(carol.tune)
      expect(notes.length).toBeGreaterThan(10)
      const beats = notes.reduce((sum, n) => sum + n.beats, 0)
      // Every line starts inside the song, in order.
      const starts = carol.lines.map((line) => line.at)
      expect([...starts].sort((a, b) => a - b)).toEqual(starts)
      expect(Math.max(...starts)).toBeLessThan(beats)
      // Between 8 and 30 seconds: a song, not a concert.
      expect(carolMs(carol)).toBeGreaterThan(8_000)
      expect(carolMs(carol)).toBeLessThan(30_000)
      // The chip tones last as long as the song.
      expect(Math.abs(soundLengthMs(carolTones(carol)) - carolMs(carol))).toBeLessThan(notes.length)
      expect(lineTimes(carol)[0]?.at).toBe(0)
    },
  )

  it('never picks the same carol twice in a row', () => {
    for (const carol of CAROLS) {
      for (const roll of [0, 0.5, 0.99])
        expect(pickCarol(() => roll, carol.id).id).not.toBe(carol.id)
    }
  })
})
