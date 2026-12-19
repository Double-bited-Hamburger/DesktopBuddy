import type { BrowserWindow, Rectangle } from 'electron'
import { screen, BrowserWindow as Window } from 'electron'
import { isDecember } from '../core/care/day'
import { DUCK_ORIGIN } from '../core/stage'
import type { ScreenPoint } from '../core/toys/snowball'
import {
  arcAt,
  BURST_FRAMES,
  BURST_STEP_MS,
  FIGHT_MS,
  FLIGHT_MS,
  SNOWBALL_STAGE,
  THROW_EVERY_MS,
  worthThrowing,
} from '../core/toys/snowball'
import type { PlayEvent } from '../shared/ipc'
import { IPC } from '../shared/ipc'
import type { DuckWindow } from './duck-window'
import { loadPage, webPreferences } from './pages'
import { closeOnCrash } from './revive'

const FRAME_MS = 1000 / 30
/** The beak, in stage px from the duck window's top-left (facing right). */
const BEAK = { x: DUCK_ORIGIN.x + 30, y: DUCK_ORIGIN.y + 12 }

export interface SnowballDeps {
  readonly duck: DuckWindow
  readonly devSnow: boolean
  readonly sendDuck: (event: PlayEvent) => void
  /** Something serious is on: no fight now. */
  readonly quiet: () => boolean
}

/**
 * Snowball fight (1.2.5, December only): for FIGHT_MS the duck throws a snowball at the cursor
 * every THROW_EVERY_MS. The ball is one tiny click-through window for the whole fight: moved
 * along the arc at 30 fps for FLIGHT_MS, it bursts where the cursor was, then hides until the
 * next throw. It is closed when the fight ends; nothing runs outside a fight.
 */
export class SnowballFight {
  private readonly deps: SnowballDeps
  private fightTimer: ReturnType<typeof setInterval> | undefined
  private flightTimer: ReturnType<typeof setInterval> | undefined
  private hideTimer: ReturnType<typeof setTimeout> | undefined
  private endsAt = 0
  private ball: BrowserWindow | undefined
  private ready = false

  constructor(deps: SnowballDeps) {
    this.deps = deps
  }

  /** December (or BUDDY_SNOW in dev): offered in the menus. */
  get season(): boolean {
    return this.deps.devSnow || isDecember(new Date())
  }

  get on(): boolean {
    return this.fightTimer !== undefined
  }

  /** Starts a fight; false when the duck can't now. */
  start(): boolean {
    if (this.fightTimer) return true
    const { duck } = this.deps
    if (!duck.window.isVisible() || duck.busyMoving || this.deps.quiet()) return false
    this.endsAt = Date.now() + FIGHT_MS
    this.fightTimer = setInterval(() => this.turn(), THROW_EVERY_MS)
    this.open()
    return true
  }

  /** Ends the fight and closes the ball's window. */
  stop(): void {
    clearInterval(this.fightTimer)
    clearInterval(this.flightTimer)
    clearTimeout(this.hideTimer)
    this.fightTimer = undefined
    this.flightTimer = undefined
    const ball = this.ball
    this.ball = undefined
    this.ready = false
    if (ball && !ball.isDestroyed()) ball.destroy()
  }

  private open(): void {
    const size = SNOWBALL_STAGE * this.deps.duck.pixelScale
    const ball = new Window({
      x: 0,
      y: 0,
      width: size,
      height: size,
      show: false,
      frame: false,
      transparent: true,
      thickFrame: false,
      hasShadow: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      focusable: false,
      title: 'DesktopBuddy',
      webPreferences,
    })
    ball.setIgnoreMouseEvents(true)
    ball.webContents.once('did-finish-load', () => {
      this.ready = true
      this.turn() // the first throw as soon as the ball can be drawn
    })
    ball.on('closed', () => {
      if (this.ball === ball) this.stop()
    })
    closeOnCrash(ball, () => ball.destroy()) // 'closed' ends the fight
    void loadPage(ball, 'snowball')
    this.ball = ball
  }

  private turn(): void {
    const { duck } = this.deps
    const ball = this.ball
    if (!this.fightTimer || !ball || ball.isDestroyed()) return
    if (Date.now() >= this.endsAt || !duck.window.isVisible() || this.deps.quiet()) {
      this.stop()
      return
    }
    if (!this.ready || this.flightTimer || duck.busyMoving) return
    const scale = duck.pixelScale
    const bounds = duck.window.getBounds()
    const cursor = screen.getCursorScreenPoint()
    const facing: 1 | -1 = cursor.x >= bounds.x + bounds.width / 2 ? 1 : -1
    const beakX = facing === 1 ? BEAK.x : bounds.width / scale - BEAK.x
    const from = { x: bounds.x + beakX * scale, y: bounds.y + BEAK.y * scale }
    if (!worthThrowing(from, cursor, scale)) return
    this.deps.sendDuck({ kind: 'throw', facing })
    this.fly(ball, from, { x: cursor.x, y: cursor.y }, scale)
  }

  private fly(ball: BrowserWindow, from: ScreenPoint, to: ScreenPoint, scale: number): void {
    const size = SNOWBALL_STAGE * scale
    const half = Math.round(size / 2)
    const at = (p: ScreenPoint): Rectangle => ({
      x: Math.round(p.x) - half,
      y: Math.round(p.y) - half,
      width: size,
      height: size,
    })
    clearTimeout(this.hideTimer)
    ball.webContents.send(IPC.snowballBurst, false)
    ball.setBounds(at(from))
    ball.showInactive()
    const start = Date.now()
    this.flightTimer = setInterval(() => {
      if (ball.isDestroyed()) {
        this.stop()
        return
      }
      const t = (Date.now() - start) / FLIGHT_MS
      ball.setBounds(at(arcAt(from, to, t, scale)))
      if (t < 1) return
      clearInterval(this.flightTimer)
      this.flightTimer = undefined
      ball.webContents.send(IPC.snowballBurst, true)
      this.deps.sendDuck({ kind: 'snowball-hit' })
      this.hideTimer = setTimeout(
        () => {
          if (!ball.isDestroyed()) ball.hide()
        },
        (BURST_FRAMES + 1) * BURST_STEP_MS,
      )
    }, FRAME_MS)
  }
}
