import { isDecember } from '../core/care/day'
import type { Settings } from '../core/settings/settings'
import type { Carol } from '../core/sound/carols'
import { CAROL_EVERY_MS, carolMs, FIRST_CAROL_MS, lineTimes, pickCarol } from '../core/sound/carols'
import type { Rng } from '../core/types'
import type { PlayEvent } from '../shared/ipc'

/** Not now (a call, fullscreen, nobody there): try again this much later. */
const RETRY_MS = 5 * 60_000

export interface CarolDeps {
  readonly settings: () => Settings
  /** Dev only (`BUDDY_SNOW=1`): December all year. */
  readonly devSnow: boolean
  readonly rng?: Rng
  readonly sendDuck: (event: PlayEvent) => void
  /** The duck is on screen, someone is there and nothing serious is on: it may sing. */
  readonly canSing: () => boolean
  /** A line of the words in the speech bubble over the duck. */
  readonly say: (text: string) => void
  /** Dev only (`BUDDY_CAROL=1`): the first carol comes a few seconds after start. */
  readonly soon?: boolean
}

/**
 * Christmas carols (1.2.5): in December, with the switch on, the duck sings one now and then
 * (CAROL_EVERY_MS), or when asked from the menus. The duck page plays the tune; main shows the
 * words a line at a time in the speech bubble. One timer waits for the next song; a song has a
 * timer per line while it lasts, and nothing else runs.
 */
export class CarolService {
  private readonly deps: CarolDeps
  private readonly rng: Rng
  private waitTimer: ReturnType<typeof setTimeout> | undefined
  private lineTimers: ReturnType<typeof setTimeout>[] = []
  private last: string | undefined
  private singingUntil = 0

  constructor(deps: CarolDeps) {
    this.deps = deps
    this.rng = deps.rng ?? Math.random
    this.waitFor(deps.soon ? [8000, 8000] : FIRST_CAROL_MS)
  }

  /** The month or the switch says carols are on. */
  get season(): boolean {
    return this.deps.settings().carols && (this.deps.devSnow || isDecember(new Date()))
  }

  get singing(): boolean {
    return Date.now() < this.singingUntil
  }

  /** Sing one now (the menus). False when it can't now. */
  singNow(): boolean {
    if (this.singing || !this.deps.canSing()) return false
    this.sing(pickCarol(this.rng, this.last))
    return true
  }

  /** Sings this song now, whatever the month (New Year: Auld Lang Syne). False when it can't. */
  singThis(song: Carol): boolean {
    if (this.singing || !this.deps.canSing()) return false
    this.sing(song)
    return true
  }

  /** Stops a song (the duck was picked up, the app is closing). */
  stop(): void {
    for (const timer of this.lineTimers) clearTimeout(timer)
    this.lineTimers = []
    if (this.singing) this.deps.sendDuck({ kind: 'carol', id: null })
    this.singingUntil = 0
  }

  close(): void {
    clearTimeout(this.waitTimer)
    this.waitTimer = undefined
    this.stop()
  }

  private waitFor(range: readonly [number, number]): void {
    clearTimeout(this.waitTimer)
    const [min, max] = range
    this.waitTimer = setTimeout(() => this.due(), min + Math.floor(this.rng() * (max - min)))
  }

  private due(): void {
    if (!this.season) {
      this.waitFor([60 * 60_000, 60 * 60_000]) // checked again in an hour (December may start)
      return
    }
    if (this.singing || !this.deps.canSing()) {
      this.waitFor([RETRY_MS, RETRY_MS])
      return
    }
    this.sing(pickCarol(this.rng, this.last))
    this.waitFor(CAROL_EVERY_MS)
  }

  private sing(carol: Carol): void {
    this.stop()
    this.last = carol.id
    const length = carolMs(carol)
    this.singingUntil = Date.now() + length
    this.deps.sendDuck({ kind: 'carol', id: carol.id })
    this.lineTimers = lineTimes(carol).map((line) =>
      setTimeout(() => {
        if (this.singing) this.deps.say(`♪ ${line.text} ♪`)
      }, line.at),
    )
    this.lineTimers.push(setTimeout(() => this.stop(), length + 50))
  }
}
