import type { Rectangle, WebContents } from 'electron'
import { isDecember } from '../core/care/day'
import type { Settings } from '../core/settings/settings'
import { DUCK_FRAME_SIZE, DUCK_ORIGIN, FLOOR_INSET, STAGE_SIZE } from '../core/stage'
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

/** Snow changes are sent to the strip at most this often (it only redraws then). */
const SEND_MS = 150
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

interface Strip {
  readonly key: string
  /** Window bounds (screen px), a whole number of logical columns wide. */
  readonly bounds: Rectangle
  readonly scale: number
  readonly columns: number
}

interface Roll {
  distance: number
  readonly since: number
  last: number
  size: number
}

/**
 * The floor strip on the taskbar (1.3.0): December's fallen snow with the duck's trail in it, the
 * snowmen it builds there, and the laser dot during a laser game. Main owns all of it; the strip
 * window only draws what it is sent, and only exists while there is something to draw. Nothing
 * runs on a timer: the snow changes when the duck moves (DuckWindow.onPlaced), and a change is
 * sent to the page at most every SEND_MS.
 */
export class FloorService {
  private readonly deps: FloorDeps
  private readonly rng: Rng
  private win: FloorWindow | undefined
  private strip: Strip | undefined
  private readonly fields = new Map<string, Snowfield>()
  private readonly snowmenOn = new Map<string, Snowman[]>()
  private snowOn = false
  private checkedAt = 0
  private dot: number | null = null
  private burst: number | null = null
  private duckColumn: number | undefined
  private roll: Roll | undefined
  private nextRoll: number
  private sendTimer: ReturnType<typeof setTimeout> | undefined
  private hovered = false

  constructor(deps: FloorDeps) {
    this.deps = deps
    this.rng = deps.rng ?? Math.random
    this.nextRoll = deps.rollSoon ? Date.now() : nextRollAt(Date.now(), this.rng, true)
    deps.duck.onPlaced = () => this.placed()
    deps.duck.window.on('show', () => this.win?.show(true))
    deps.duck.window.on('hide', () => this.win?.show(false))
    this.sync()
  }

  /** The strip's page (only it may hover and pop). */
  owns(sender: WebContents): boolean {
    return this.win?.contents === sender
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
    const strip = this.stripNow()
    const next =
      screenX === undefined || !strip ? null : Math.round((screenX - strip.bounds.x) / strip.scale)
    if (next === this.dot) return
    this.dot = next
    this.refresh()
    this.sendNow()
  }

  hover(sender: WebContents, over: unknown): void {
    if (!this.owns(sender) || typeof over !== 'boolean' || over === this.hovered) return
    this.hovered = over
    this.win?.takeClicks(over)
  }

  /** A snowman was clicked: it bursts into a puff of snow. */
  pop(sender: WebContents, index: unknown): void {
    if (!this.owns(sender) || !Number.isInteger(index) || !this.strip) return
    const men = this.snowmenOn.get(this.strip.key) ?? []
    const man = men[index as number]
    if (!man) return
    this.snowmenOn.set(
      this.strip.key,
      men.filter((m) => m !== man),
    )
    this.burst = man.x
    this.hovered = false
    this.win?.takeClicks(false)
    this.sendNow()
    this.burst = null
  }

  close(): void {
    clearTimeout(this.sendTimer)
    this.win?.close()
    this.win = undefined
  }

  /** The strip under the duck now, from its cached floor (no display queries). */
  private stripNow(): Strip | undefined {
    const { duck } = this.deps
    const scale = duck.pixelScale
    const floor = duck.floorNow
    const left = floor.minX + DUCK_ORIGIN.x * scale
    const right = floor.maxX + (DUCK_ORIGIN.x + DUCK_FRAME_SIZE) * scale
    const bottom = floor.y + (STAGE_SIZE - FLOOR_INSET) * scale
    const columns = Math.floor((right - left) / scale)
    if (columns <= 0) return undefined
    const height = FLOOR_STRIP_PX * scale
    const bounds = { x: left, y: bottom - height, width: columns * scale, height }
    return { key: `${left},${bottom},${columns},${scale}`, bounds, scale, columns }
  }

  /** Opens, moves or closes the strip for what there is to draw. */
  private refresh(): void {
    const strip = this.stripNow()
    const needed = strip !== undefined && (this.snowOn || this.dot !== null)
    if (!needed || !strip) {
      if (this.win) this.close()
      this.strip = strip
      return
    }
    if (!this.win?.alive) {
      this.win = new FloorWindow(strip.bounds, this.deps.duck.window.isVisible())
      this.hovered = false
    } else if (this.strip?.key !== strip.key) this.win.place(strip.bounds)
    this.strip = strip
    this.sendNow()
  }

  private field(strip: Strip): Snowfield {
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
    const strip = this.stripNow()
    if (!strip) return
    if (strip.key !== this.strip?.key) {
      this.duckColumn = undefined
      this.refresh()
    }
    const field = this.field(strip)
    if (!duck.standing) {
      field.lift()
      this.duckColumn = undefined
      return
    }
    const column = Math.round((duck.middleX - strip.bounds.x) / strip.scale)
    const before = this.duckColumn
    let changed = field.tread(column, now)
    const men = this.snowmenOn.get(strip.key) ?? []
    if (men.some((man) => waves(man, before) !== waves(man, column))) changed = true
    this.duckColumn = column
    if (this.rolling(strip, column, before, now)) changed = true
    if (changed) this.sendSoon()
  }

  /** The snowball: maybe start one, grow it, build the snowman. True when the strip changed. */
  private rolling(strip: Strip, column: number, before: number | undefined, now: number): boolean {
    const { duck } = this.deps
    if (!this.roll) {
      if (now < this.nextRoll || !duck.walking || this.deps.quiet()) return false
      this.roll = { distance: 0, since: now, last: column, size: 1 }
      this.deps.sendDuck({ kind: 'snowball', size: 1 })
      return false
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
    if (!done && now - roll.since < ROLL_MAX_MS) return false
    const ahead = column + duck.facing * BALL_AHEAD_PX
    this.snowmenOn.set(
      strip.key,
      placeSnowman(this.snowmenOn.get(strip.key) ?? [], ahead, strip.columns, now),
    )
    this.endRoll(true)
    return true
  }

  private endRoll(built: boolean): void {
    this.roll = undefined
    this.deps.sendDuck({ kind: 'snowball', size: 0 })
    this.nextRoll = nextRollAt(Date.now(), this.rng, !built)
  }

  private sendSoon(): void {
    if (this.sendTimer) return
    this.sendTimer = setTimeout(() => {
      this.sendTimer = undefined
      this.sendNow()
    }, SEND_MS)
  }

  private sendNow(): void {
    const strip = this.strip
    if (!this.win || !strip) return
    const now = Date.now()
    const men = meltSnowmen(this.snowmenOn.get(strip.key) ?? [], now)
    this.snowmenOn.set(strip.key, men)
    const field = this.snowOn ? this.field(strip) : undefined
    field?.settle(now)
    const view: FloorView = {
      scale: strip.scale,
      snow: field ? Array.from(field.heights()) : [],
      dot: this.dot,
      snowmen: this.snowOn
        ? men.map((man) => ({ x: man.x, wave: waves(man, this.duckColumn) }))
        : [],
      burst: this.burst,
    }
    this.win.send(view)
  }
}
