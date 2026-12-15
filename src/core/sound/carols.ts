import type { Tone } from './chip'

/**
 * Christmas carols (1.2.5): now and then in December the duck sings one, the words shown line by
 * line in its speech bubble and the tune played as chip notes (when sounds are on). Only songs in
 * the public domain, tune and words: traditional carols and 19th-century ones. The words stay in
 * the language they were written in (they are songs, not UI text).
 *
 * A tune is written as "E4:1 G4:0.5 _:1 …": a note (or `_` for a rest) and its length in beats.
 */
export interface Carol {
  readonly id: string
  readonly title: string
  /** Beats per minute. */
  readonly bpm: number
  readonly tune: string
  /** The words, a line each, with the beat each line starts on. */
  readonly lines: readonly { readonly at: number; readonly text: string }[]
}

export const CAROLS: readonly Carol[] = [
  {
    // James Lord Pierpont, 1857: the chorus.
    id: 'jingle-bells',
    title: 'Jingle Bells',
    bpm: 190,
    tune: [
      'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:0.5 E4:4',
      'F4:1 F4:1 F4:1.5 F4:0.5 F4:1 E4:1 E4:1 E4:0.5 E4:0.5 E4:1 D4:1 D4:1 E4:1 D4:2 G4:2',
      'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:0.5 E4:4',
      'F4:1 F4:1 F4:1.5 F4:0.5 F4:1 E4:1 E4:1 E4:0.5 E4:0.5 G4:1 G4:1 F4:1 D4:1 C4:4',
    ].join(' '),
    lines: [
      { at: 0, text: 'Jingle bells, jingle bells, jingle all the way!' },
      { at: 16, text: 'Oh what fun it is to ride in a one-horse open sleigh, hey!' },
      { at: 32, text: 'Jingle bells, jingle bells, jingle all the way!' },
      { at: 48, text: 'Oh what fun it is to ride in a one-horse open sleigh!' },
    ],
  },
  {
    // Traditional English carol.
    id: 'we-wish-you',
    title: 'We Wish You a Merry Christmas',
    bpm: 150,
    tune: [
      'D4:1 G4:1 G4:0.5 A4:0.5 G4:0.5 F#4:0.5 E4:1 E4:1',
      'E4:1 A4:1 A4:0.5 B4:0.5 A4:0.5 G4:0.5 F#4:1 D4:1',
      'D4:1 B4:1 B4:0.5 C5:0.5 B4:0.5 A4:0.5 G4:1 E4:1',
      'D4:0.5 D4:0.5 E4:1 A4:1 F#4:1 G4:2',
    ].join(' '),
    lines: [
      { at: 0, text: 'We wish you a Merry Christmas,' },
      { at: 6, text: 'We wish you a Merry Christmas,' },
      { at: 12, text: 'We wish you a Merry Christmas' },
      { at: 18, text: 'And a Happy New Year!' },
    ],
  },
  {
    // Traditional Welsh tune, English words by Thomas Oliphant (1862).
    id: 'deck-the-halls',
    title: 'Deck the Halls',
    bpm: 170,
    tune: [
      'G4:1.5 F4:0.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1',
      'D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5 C4:1 B3:1 C4:2',
      'G4:1.5 F4:0.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1',
      'D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5 C4:1 B3:1 C4:2',
    ].join(' '),
    lines: [
      { at: 0, text: 'Deck the halls with boughs of holly,' },
      { at: 8, text: 'Fa la la la la, la la la la!' },
      { at: 16, text: "'Tis the season to be jolly," },
      { at: 24, text: 'Fa la la la la, la la la la!' },
    ],
  },
  {
    // Franz Xaver Gruber (1818), English words by John Freeman Young (1859). Beats are eighths.
    id: 'silent-night',
    title: 'Silent Night',
    bpm: 190,
    tune: [
      'G4:1.5 A4:0.5 G4:1 E4:3 G4:1.5 A4:0.5 G4:1 E4:3',
      'D5:2 D5:1 B4:3 C5:2 C5:1 G4:3',
      'D5:2 D5:1 F5:1.5 D5:0.5 B4:1 C5:3 E5:3',
      'C5:1 G4:1 E4:1 G4:1.5 F4:0.5 D4:1 C4:6',
    ].join(' '),
    lines: [
      { at: 0, text: 'Silent night, holy night,' },
      { at: 12, text: 'All is calm, all is bright.' },
      { at: 24, text: 'Sleep in heavenly peace,' },
      { at: 36, text: 'Sleep in heavenly peace.' },
    ],
  },
]

/**
 * New Year update: Auld Lang Syne, sung after the midnight countdown (not one of December's
 * carols, so it never comes up at random). Words by Robert Burns (1788), traditional Scots tune.
 */
export const AULD_LANG_SYNE: Carol = {
  id: 'auld-lang-syne',
  title: 'Auld Lang Syne',
  bpm: 100,
  tune: [
    'G3:1',
    'C4:1.5 C4:0.5 C4:1 E4:1 D4:1.5 C4:0.5 D4:1 E4:1',
    'C4:1.5 C4:0.5 E4:1 G4:1 A4:3 A4:1',
    'G4:1.5 E4:0.5 E4:1 C4:1 D4:1.5 C4:0.5 D4:1 E4:0.5 D4:0.5',
    'C4:1.5 A3:0.5 A3:1 G3:1 C4:3',
  ].join(' '),
  lines: [
    { at: 0, text: 'Should auld acquaintance be forgot,' },
    { at: 9, text: 'And never brought to mind?' },
    { at: 16, text: 'Should auld acquaintance be forgot,' },
    { at: 25, text: 'And auld lang syne!' },
  ],
}

/** Any song the duck can sing: December's carols and Auld Lang Syne. */
export function findSong(id: string | null): Carol | undefined {
  if (id === AULD_LANG_SYNE.id) return AULD_LANG_SYNE
  return CAROLS.find((carol) => carol.id === id)
}

const SEMITONES: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/** "A4" → 440 Hz, "F#4", "Bb3"…; undefined for anything else. */
export function noteHz(note: string): number | undefined {
  const match = /^([A-G])([#b]?)(\d)$/.exec(note)
  if (!match) return undefined
  const [, letter = 'C', accidental, octave = '4'] = match
  const semitone = (SEMITONES[letter] ?? 0) + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0)
  const midi = (Number(octave) + 1) * 12 + semitone
  return Math.round(440 * 2 ** ((midi - 69) / 12) * 100) / 100
}

/** The tune as notes: Hz (or undefined for a rest) and a length in beats. */
export function parseTune(tune: string): { hz: number | undefined; beats: number }[] {
  return tune
    .trim()
    .split(/\s+/)
    .map((token) => {
      const [note = '', length = ''] = token.split(':')
      const beats = Number(length)
      if (!(beats > 0)) throw new Error(`Bad note length in "${token}"`)
      if (note === '_') return { hz: undefined, beats }
      const hz = noteHz(note)
      if (hz === undefined) throw new Error(`Bad note "${token}"`)
      return { hz, beats }
    })
}

/** Milliseconds per beat. */
export function beatMs(carol: Carol): number {
  return 60_000 / carol.bpm
}

/** The whole song's length. */
export function carolMs(carol: Carol): number {
  return parseTune(carol.tune).reduce((sum, note) => sum + note.beats, 0) * beatMs(carol)
}

/** When each line of the words comes up (ms from the start). */
export function lineTimes(carol: Carol): { at: number; text: string }[] {
  return carol.lines.map((line) => ({ at: Math.round(line.at * beatMs(carol)), text: line.text }))
}

/** The tune as chip tones: a soft square "voice", each note a touch shorter than its beat. */
export function carolTones(carol: Carol): Tone[] {
  const ms = beatMs(carol)
  const tones: Tone[] = []
  for (const note of parseTune(carol.tune)) {
    const length = Math.round(note.beats * ms)
    if (note.hz === undefined) {
      tones.push({ rest: length })
      continue
    }
    const gap = Math.min(40, Math.round(length * 0.15))
    tones.push({ wave: 'square', from: note.hz, to: note.hz, ms: length - gap, gain: 0.18 })
    tones.push({ rest: gap })
  }
  return tones
}

/** Between two carols, at random (only in December, with the switch on). */
export const CAROL_EVERY_MS: readonly [number, number] = [35 * 60_000, 70 * 60_000]
/** The first one of a session comes sooner. */
export const FIRST_CAROL_MS: readonly [number, number] = [4 * 60_000, 12 * 60_000]

/** The carol after `last` (never the same one twice in a row). */
export function pickCarol(rng: () => number, last: string | undefined): Carol {
  const choices = CAROLS.filter((carol) => carol.id !== last)
  return choices[Math.floor(rng() * choices.length)] ?? (CAROLS[0] as Carol)
}
