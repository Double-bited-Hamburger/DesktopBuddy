import type { WebContents } from 'electron'
import { isDecember } from '../core/care/day'
import type { FloorStrip } from '../core/floor'
import { floorStrips, stripUnder } from '../core/floor'
import type { Settings } from '../core/settings/settings'
import { FLOOR_STRIP_PX, JUMP_PX, Snowfield } from '../core/toys/snowfield'
import type { Snowman } from '../core/toys/snowman'
import {
  BALL_AHEAD_PX,
  meltSnowmen,
  nextRollAt,
  placeSnowman,
  ROLL_MAX_MS,
  rollSize,
  waves,
} from '../core/toys/snowman'
import type { Rng } from '../core/types'
import type { FloorView, PlayEvent } from '../shared/ipc'
import type { DuckWindow } from './duck-window'
import { FloorWindow } from './floor-window'

/**
 * Snow changes are sent to the strip at most this often (it only redraws then). The strip is a
 * see-through window as wide as the screen: at 150 ms its redraws cost about 2% CPU while the duck
 * walked (docs/ARCHITECTURE.md). The laser dot and a new snowman are sent at once.
 */
const SEND_MS = 1000
/** Whether it is December is checked again at most this often while the duck moves. */
const RECHECK_MS = 60_000

export interface FloorDeps {
  readonly duck: DuckWindow
  readonly settings: () => Settings
  /** Dev only (`BUDDY_SNOW=1`): snow even when it isn't December. */
  readonly devSnow: boolean
  readonly rng?: Rng
  /** Tells the duck page about the snowball it is pushing. */
  readonly sendDuck: (event: PlayEvent) => void
  /** Something serious is on (a call, fullscreen): no snowman starts now. */
  readonly quiet: () => boolean
  /** Dev only (`BUDDY_SNOWMAN=1`): the first snowball starts at the next walk. */
  readonly rollSoon?: boolean
}

/** A spot on one of the strips (logical px from its left). */
interface Spot {
  readonly key: string
  readonly column: number
}

interface Roll {
  distance: number
  readonly since: number
  last: number
  size: 1 | 2 | 3 | 4
}

/**
 * The floor strips on the taskbars (1.2.5): December's fallen snow with the duck's trail in it, the
 * snowmen it builds there, and the laser dot during a laser game. One strip per screen the duck can
 * walk over: taskbars sit at different heights, and screens can have different DPI. Main owns all
 * of it; a strip window only draws what it is sent, and only exists while it has something to
 * draw. Nothing runs on a timer: the snow changes when the duck moves (DuckWindow.onPlaced), and a
 * trodden trail is sent to the page at most every SEND_MS.
 */
export class FloorService {
  private readonly deps: FloorDeps
  private readonly rng: Rng
  private readonly wins = new Map<string, FloorWindow>()
  private strips: readonly FloorStrip[] = []
  private readonly fields = new Map<string, Snowfield>()
  private readonly snowmenOn = new Map<string, Snowman[]>()
  private snowOn = false
  private checkedAt = 0
  private dot: Spot | undefined
  private duckAt: Spot | undefined
  private roll: Roll | undefined
  private nextRoll: number
  private sendTimer: ReturnType<typeof setTimeout> | undefined
  /** The strips that changed since the last send. */
  private readonly dirty = new Set<string>()
  /** The strip whose snowman is under the cursor. */
  private hovered: string | undefined

  constructor(deps: FloorDeps) {
    this.deps = deps
    this.rng = deps.rng ?? Math.random
    this.nextRoll = deps.rollSoon ? Date.now() : nextRollAt(Date.now(), this.rng, true)
    deps.duck.onPlaced = () => this.placed()
    deps.duck.window.on('show', () => this.showAll(true))
    deps.duck.window.on('hide', () => this.showAll(false))
    this.sync()
  }

  /** The strip whose page this is (only a strip's page may hover and pop). */
  private stripOf(sender: WebContents): FloorStrip | undefined {
    return this.strips.find((s) => this.wins.get(s.key)?.contents === sender)
  }

  private showAll(visible: boolean): void {
    for (const win of this.wins.values()) win.show(visible)
  }

  /** Settings changed (or the month did): the strip comes or goes. */
  sync(): void {
    const s = this.deps.settings()
    this.checkedAt = Date.now()
    this.snowOn = s.snow && s.taskbarSnow && (this.deps.devSnow || isDecember(new Date()))
    if (!this.snowOn && this.roll) this.endRoll(false)
    this.refresh()
  }

  /** The laser dot at screen x, or none (the game is off, or the duck is on the dot). */
  setLaserDot(screenX: number | undefined): void {
    const strip = screenX === undefined ? undefined : stripUnder(this.stripsNow(), screenX)
    const next =
      screenX === undefined || !strip
        ? undefined
        : { key: strip.key, column: Math.round((screenX - strip.x) / this.deps.duck.pixelScale) }
    const was = this.dot
    if (next?.key === was?.key && next?.column === was?.column) return
    this.dot = next
    if (next?.key !== was?.key) this.refresh()
    else if (strip) this.send(strip)
  }

  hover(sender: WebContents, over: unknown): void {
    const key = this.stripOf(sender)?.key
    if (key === undefined || typeof over !== 'boolean') return
    if (over === (this.hovered === key)) return
    if (this.hovered !== undefined) this.wins.get(this.hovered)?.takeClicks(false)
    this.hovered = over ? key : undefined
    if (over) this.wins.get(key)?.takeClicks(true)
  }

  /** A snowman was clicked: it bursts into a puff of snow. */
  pop(sender: WebContents, index: unknown): void {
    const strip = this.stripOf(sender)
    if (!strip || !Number.isInteger(index)) return
    const men = this.snowmenOn.get(strip.key) ?? []
    const man = men[index as number]
    if (!man) return
    this.snowmenOn.set(
      strip.key,
      men.filter((m) => m !== man),
    )
    this.hovered = undefined
    this.wins.get(strip.key)?.takeClicks(false)
    this.send(strip, man.x)
  }

  /** The duck page was reloaded after a crash: it hears about the snowball it is pushing again. */
  duckBack(): void {
    if (this.roll) this.deps.sendDuck({ kind: 'snowball', size: this.roll.size })
  }

  close(): void {
    clearTimeout(this.sendTimer)
    this.sendTimer = undefined
    this.dirty.clear()
    for (const key of [...this.wins.keys()]) this.closeStrip(key)
  }

  private closeStrip(key: string): void {
    this.wins.get(key)?.close()
    this.wins.delete(key)
    if (this.hovered === key) this.hovered = undefined
  }

  /** The strips the duck can walk over now, from its last-read displays (no display queries). */
  private stripsNow(): readonly FloorStrip[] {
    const { duck } = this.deps
    const strips = floorStrips(
      duck.displayAreas,
      duck.middleX,
      duck.pixelScale,
      duck.floorNow.y,
      FLOOR_STRIP_PX,
    )
    // Off every display for a moment (a throw over the edge): the floor stays what it was.
    return strips.length > 0 ? strips : this.strips
  }

  /** Opens and closes the strips for what there is to draw, and draws them all. */
  private refresh(): void {
    this.strips = this.stripsNow()
    const needed = new Set(
      this.strips.filter((s) => this.snowOn || this.dot?.key === s.key).map((s) => s.key),
    )
    for (const key of [...this.wins.keys()]) if (!needed.has(key)) this.closeStrip(key)
    for (const strip of this.strips) {
      if (!needed.has(strip.key)) continue
      if (!this.wins.get(strip.key)?.alive) {
        const { x, y, width, height } = strip
        const visible = this.deps.duck.window.isVisible()
        const win = new FloorWindow({ x, y, width, height }, visible)
        win.onCrash = () => {
          if (this.hovered === strip.key) this.hovered = undefined
        }
        this.wins.set(strip.key, win)
        if (this.hovered === strip.key) this.hovered = undefined
      }
      this.send(strip)
    }
  }

  private field(strip: FloorStrip): Snowfield {
    let field = this.fields.get(strip.key)
    if (!field) {
      field = new Snowfield(strip.columns, this.rng, Date.now())
      this.fields.set(strip.key, field)
    }
    return field
  }

  /** The duck moved: tread the snow, push the snowball, wave the snowmen. */
  private placed(): void {
    const now = Date.now()
    if (now - this.checkedAt > RECHECK_MS) this.sync()
    if (!this.snowOn) return
    const { duck } = this.deps
    const strips = this.stripsNow()
    if (strips.map((s) => s.key).join() !== this.strips.map((s) => s.key).join()) this.refresh()
    const strip = stripUnder(this.strips, duck.middleX)
    if (this.duckAt && (!strip || !duck.standing || strip.key !== this.duckAt.key)) this.leave()
    if (!strip || !duck.standing) return
    const column = Math.round((duck.middleX - strip.x) / duck.pixelScale)
    const before = this.duckAt?.column
    let changed = this.field(strip).tread(column, now)
    const men = this.snowmenOn.get(strip.key) ?? []
    if (men.some((man) => waves(man, before) !== waves(man, column))) changed = true
    this.duckAt = { key: strip.key, column }
    if (changed) this.sendSoon(strip.key)
    this.rolling(strip, column, before, now)
  }

  /** The duck left its strip (picked up, in the air, on the next screen): the trail ends there. */
  private leave(): void {
    const at = this.duckAt
    this.duckAt = undefined
    if (!at) return
    this.fields.get(at.key)?.lift()
    // A snowman it was next to stops waving.
    if (this.snowmenOn.get(at.key)?.some((man) => waves(man, at.column))) this.sendSoon(at.key)
  }

  /** The snowball: maybe start one, grow it, build the snowman. */
  private rolling(
    strip: FloorStrip,
    column: number,
    before: number | undefined,
    now: number,
  ): void {
    const { duck } = this.deps
    if (!this.roll) {
      if (now < this.nextRoll || !duck.walking || this.deps.quiet()) return
      this.roll = { distance: 0, since: now, last: column, size: 1 }
      this.deps.sendDuck({ kind: 'snowball', size: 1 })
      return
    }
    const roll = this.roll
    const step = before === undefined ? 0 : Math.abs(column - before)
    if (step <= JUMP_PX) roll.distance += step
    roll.last = column
    const { size, done } = rollSize(roll.distance)
    if (size !== roll.size) {
      roll.size = size
      this.deps.sendDuck({ kind: 'snowball', size })
    }
    if (!done && now - roll.since < ROLL_MAX_MS) return
    const ahead = column + duck.facing * BALL_AHEAD_PX
    this.snowmenOn.set(
      strip.key,
      placeSnowman(this.snowmenOn.get(strip.key) ?? [], ahead, strip.columns, now),
    )
    this.endRoll(true)
    this.send(strip) // the ball has left the duck: the snowman can't be a second late
  }

  private endRoll(built: boolean): void {
    this.roll = undefined
    this.deps.sendDuck({ kind: 'snowball', size: 0 })
    this.nextRoll = nextRollAt(Date.now(), this.rng, !built)
  }

  private sendSoon(key: string): void {
    this.dirty.add(key)
    if (this.sendTimer) return
    this.sendTimer = setTimeout(() => {
      this.sendTimer = undefined
      for (const strip of this.strips) if (this.dirty.has(strip.key)) this.send(strip)
      this.dirty.clear()
    }, SEND_MS)
  }

  /** Draws one strip as it is now (`burst`: a snowman just knocked over there). */
  private send(strip: FloorStrip, burst: number | null = null): void {
    const win = this.wins.get(strip.key)
    if (!win) return
    const now = Date.now()
    const men = meltSnowmen(this.snowmenOn.get(strip.key) ?? [], now)
    this.snowmenOn.set(strip.key, men)
    const field = this.snowOn ? this.field(strip) : undefined
    field?.settle(now)
    const duckColumn = this.duckAt?.key === strip.key ? this.duckAt.column : undefined
    const view: FloorView = {
      scale: this.deps.duck.pixelScale,
      snow: field ? Array.from(field.heights()) : [],
      dot: this.dot?.key === strip.key ? this.dot.column : null,
      snowmen: this.snowOn ? men.map((man) => ({ x: man.x, wave: waves(man, duckColumn) })) : [],
      burst,
    }
    win.send(view)
  }
}
