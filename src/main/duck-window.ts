import type { Rectangle } from 'electron'
import { BrowserWindow, screen } from 'electron'
import { catchSpot, JUMP_DISTANCE, jumpVelocity, RUN_SPEED, runStep } from '../core/chase'
import type { Flight, FlightFeel, Sample } from '../core/flight'
import {
  DUCK_FEEL,
  FLOAT_FEEL,
  flightStep,
  HURT_SPEED,
  opensUmbrella,
  releaseVelocity,
} from '../core/flight'
import { duckCenterX, floorAt, isOuterEdge } from '../core/floor'
import { isValidShape } from '../core/sprite/shape'
import type { FloorBounds } from '../core/stage'
import {
  clamp,
  DUCK_ORIGIN,
  FLOOR_INSET,
  floorBounds,
  STAGE_SIZE,
  WALK_SPEED,
  walkStep,
} from '../core/stage'
import type { Burst } from '../core/toys/rocket'
import {
  BOOM_MS,
  boomShake,
  COOL_FEEL,
  cooledDown,
  coolStart,
  LIFT_MS,
  LIFT_SPEED,
  ROCKET_FEEL,
  SHOCK_MS,
} from '../core/toys/rocket'
import type { Point, Rect } from '../core/types'
import type { ChaseDirection, FallEvent, RocketPhase, WalkDirection } from '../shared/ipc'
import { IPC } from '../shared/ipc'
import { loadPage, webPreferences } from './pages'
import { reviveOnCrash } from './revive'
import type { SnackSpot } from './snack-window'

/**
 * Linux has no mouse forwarding for click-through windows, so there the window is shaped to the
 * duck's pixels instead (the page sends the shape; see core/sprite/shape.ts).
 */
export const SHAPED = process.platform === 'linux'

/** A flight is short (a second or two), so it may run faster than the 12 fps walk. */
const FLIGHT_FRAME_MS = 1000 / 30
/** Running after a snack is short too, and 12 fps at 10× the walk speed would stutter. */
const RUN_FRAME_MS = 1000 / 30
/** A chase launches at most this many jumps per slice, then it runs the rest of the way. */
const MAX_JUMPS = 2
/** Pause after a landing before setting off again (longer after a painful one). */
const RESUME_MS = { land: 250, hurt: 2300 } as const
/** Edge-peek (1.2.0): how far past an outer edge it steps (logical px), in steps, and how long. */
const PEEK_PX = 12
/** The cursor has to move this far (DIP) before a press counts as picking the duck up. */
const GRAB_SLOP_PX = 4
const PEEK_STEPS = 3
const PEEK_STEP_MS = 170
const PEEK_HOLD_MS = 2200

/**
 * The always-on-top transparent window the duck lives in. It is tiny (the stage), so moving it
 * around the screen is cheap; the shell owns position, the renderer owns what is drawn.
 */
export class DuckWindow {
  /** Hidden from the tray for an hour ("Hide for 1 hour"). */
  private away = false
  readonly window: BrowserWindow
  private scale: number
  private size: number
  private drag: { cursor: Point; bounds: Rectangle } | undefined
  /**
   * Cached position state, so walk steps never query windows or displays: every display's work
   * area, the floor under the duck, and the window's x/y. Refreshed on drops and display changes.
   */
  private areas: Rect[]
  private floor: FloorBounds
  private x: number
  private y: number
  private walkTimer: ReturnType<typeof setInterval> | undefined
  private flightTimer: ReturnType<typeof setInterval> | undefined
  /** Cursor positions during a drag, to measure how fast the duck was thrown. */
  private samples: Sample[] = []
  private walkDirection: 1 | -1 = 1
  /** Steps per walk step: 1, or more while racing after a drink (same 12 Hz timer). */
  private walkStride = 1
  /** Called when the user throws the duck (released while moving fast): a quest counts it. */
  onThrown: () => void = () => undefined
  /** A thrown duck opened its umbrella (a quest counts it). */
  onFloat: () => void = () => undefined
  /** The Rocket Boost was cut short by something other than the player (main pays back). */
  onRocketCut: () => void = () => undefined
  /** A duck the user let go hit a screen edge (each one pays, up to `maxHits` per throw). */
  onHit: () => void = () => undefined
  maxHits = 10
  /** Hits still paid in the current flight (0 for a jump after a snack). */
  private hitsLeft = 0
  /**
   * Whether a falling duck has an umbrella to open (it rains, or it wears the umbrella hat): it
   * floats down instead of dropping.
   */
  canFloat: () => boolean = () => false
  /** The Rocket Boost is on (from the shocked stare to landing). */
  private rocketing = false
  /** Lying flat for a fullscreen video (see setLying). */
  private lying = false
  private rocketTimer: ReturnType<typeof setTimeout> | undefined
  /**
   * The duck page was reloaded after its renderer died (see revive.ts) and has its config again:
   * main re-sends the rest of what it had told the page (focus headphones and so on).
   */
  onPageBack: () => void = () => undefined
  /** Called when the duck reaches the snack it was chasing. */
  onCaught: () => void = () => undefined
  /** Picked up by the user (1.2.0: ends fishing and the laser, P0). */
  onGrab: () => void = () => undefined
  /**
   * Edge-peek (1.2.0): asked when a walking duck reaches an OUTER edge of the desktop (never a
   * seam between monitors); true lets it step past and peek back in.
   */
  mayPeek: () => boolean = () => false
  /** 1.2.5: the window was moved (the taskbar snow follows the duck's feet). */
  onPlaced: () => void = () => undefined
  /** This press has moved the duck (a real pick-up, not a click). */
  private grabbed = false
  private peekTimer: ReturnType<typeof setTimeout> | undefined
  /** A snack lying on a floor that the duck is going for. */
  private target: SnackSpot | undefined
  private runTimer: ReturnType<typeof setInterval> | undefined
  private resumeTimer: ReturnType<typeof setTimeout> | undefined
  private jumps = 0
  /**
   * Logical px per walk step; the step rate follows from WALK_SPEED (so 6 Hz). Moving the window
   * is what costs: 2 px at 6 Hz halved main's share against 1 px at 12 Hz (2026-10-30).
   */
  private readonly stepPx = 2

  constructor(scale: number) {
    this.scale = scale
    this.size = STAGE_SIZE * scale
    const area = screen.getPrimaryDisplay().workArea
    this.areas = screen.getAllDisplays().map((d) => d.workArea)
    this.floor = floorBounds(area, scale)
    this.x = Math.round(clamp(area.x + area.width * 0.7, this.floor.minX, this.floor.maxX))
    this.y = this.floor.y

    this.window = new BrowserWindow({
      x: this.x,
      y: Math.round(this.y),
      width: this.size,
      height: this.size,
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
      // Clicking the duck must not steal focus from whatever the user is typing in.
      focusable: false,
      title: 'DesktopBuddy',
      webPreferences,
    })

    // Fully click-through until the renderer reports the cursor is over an opaque duck pixel.
    // On Linux: no shape yet = nothing to click, until the page sends the duck's outline.
    if (SHAPED) this.window.setShape([{ x: 0, y: 0, width: 0, height: 0 }])
    else this.window.setIgnoreMouseEvents(true, { forward: true })
    this.window.once('ready-to-show', () => this.window.showInactive())
    this.window.on('closed', () => {
      this.walk(0)
      this.stopRun()
      clearInterval(this.flightTimer)
    })
    // Any display change can move the work area (taskbar moved, DPI changed, monitor unplugged).
    screen.on('display-metrics-changed', () => this.snapToFloor())
    screen.on('display-added', () => this.snapToFloor())
    screen.on('display-removed', () => this.snapToFloor())
    // A crashed page: stop walking for it and make the window click-through again (it may have
    // died with the cursor over the duck), then reload it and tell it what it can't ask for.
    this.window.webContents.on('render-process-gone', (_event, details) => {
      if (details.reason === 'clean-exit' || this.window.isDestroyed()) return
      this.walk(0)
      if (SHAPED) this.window.setShape([{ x: 0, y: 0, width: 0, height: 0 }])
      else this.window.setIgnoreMouseEvents(true, { forward: true })
    })
    reviveOnCrash(this.window, 'duck', () => {
      if (this.lying) this.window.webContents.send(IPC.lie, true)
      this.onPageBack()
    })
    void loadPage(this.window, 'duck')
  }

  get bounds(): Rectangle {
    return this.window.getBounds()
  }

  setIgnoreMouse(ignore: boolean): void {
    if (SHAPED) return // the shape does it
    this.window.setIgnoreMouseEvents(ignore, ignore ? { forward: true } : undefined)
  }

  /** Linux click-through: only the duck's own pixels take clicks (checked: inside the window). */
  setShape(rects: unknown): void {
    if (SHAPED && isValidShape(rects, this.size)) this.window.setShape(rects)
  }

  dragStart(): void {
    this.stopPeek()
    // A press isn't a grab yet: a plain click while fishing must reach the reel, so the toys stop
    // only once the duck is really lifted (dragMove past GRAB_SLOP_PX).
    this.grabbed = false
    this.endRocket(false) // grabbed on purpose: the show simply ends
    this.walk(0) // held in the hand: the renderer restarts the walk after the drop
    this.stopRun() // a chase resumes after the drop
    if (this.flightTimer) this.stopFlight('land') // caught in mid-air
    const cursor = screen.getCursorScreenPoint()
    this.drag = { cursor, bounds: this.window.getBounds() }
    this.samples = [{ t: performance.now(), ...cursor }]
  }

  dragMove(): void {
    if (!this.drag) return
    const cursor = screen.getCursorScreenPoint()
    const now = performance.now()
    this.samples.push({ t: now, ...cursor })
    // Only the last moments matter for the throw speed.
    while (this.samples.length > 2 && now - (this.samples[0]?.t ?? now) > 500) this.samples.shift()
    const { bounds } = this.drag
    if (
      !this.grabbed &&
      Math.hypot(cursor.x - this.drag.cursor.x, cursor.y - this.drag.cursor.y) >= GRAB_SLOP_PX
    ) {
      this.grabbed = true
      this.onGrab()
    }
    // Always pass the full size: it avoids Windows drifting the window size across mixed-DPI screens.
    this.window.setBounds({
      x: Math.round(bounds.x + cursor.x - this.drag.cursor.x),
      y: Math.round(bounds.y + cursor.y - this.drag.cursor.y),
      width: bounds.width,
      height: bounds.height,
    })
  }

  /**
   * Let go. Released while the cursor was moving fast, the duck is thrown with that speed and
   * bounces off the screen edges; released in mid-air it falls. Either way it may bounce a bit,
   * and a hard landing hurts.
   */
  dragEnd(): void {
    if (!this.drag) return
    this.drag = undefined
    this.samples.push({ t: performance.now(), ...screen.getCursorScreenPoint() })
    const { vx, vy } = releaseVelocity(this.samples)
    this.samples = []

    const bounds = this.window.getBounds()
    this.refreshFloor(bounds)
    const thrown = vx !== 0 || vy !== 0
    if (thrown && !this.grabbed) this.onGrab()
    if (thrown) this.onThrown()
    // Only a real throw pays for edges: lifting the duck and letting it fall pays nothing.
    this.hitsLeft = thrown ? this.maxHits : 0
    if (bounds.y < this.floor.y || thrown) {
      this.fly({ x: bounds.x, y: Math.min(bounds.y, this.floor.y), vx, vy })
      return
    }
    // Dropped below the floor (over the taskbar): pop back up.
    this.x = clamp(bounds.x, this.floor.minX, this.floor.maxX)
    this.y = this.floor.y
    this.place()
    this.resumeChase('land')
  }

  /**
   * Starts (1 / -1) or stops (0) walking along the floor. Main owns the step timer so a walking
   * duck costs no per-step IPC or renderer wakeups; the renderer only hears about edge turns.
   */
  walk(direction: WalkDirection, stride = 1): void {
    clearInterval(this.walkTimer)
    this.walkTimer = undefined
    if (direction === 0 || this.drag || this.flightTimer || this.target || this.lying) return
    this.walkDirection = direction
    this.walkStride = stride
    this.walkTimer = setInterval(() => this.step(), 1000 / (WALK_SPEED / this.stepPx))
  }

  /** One walk step. It uses cached floor, position and work areas: no window or display queries. */
  private step(): void {
    const next = walkStep(
      this.x,
      this.walkDirection,
      this.stepPx * this.walkStride * this.scale,
      this.floor,
    )
    const going = this.walkDirection
    this.x = next.x
    this.walkDirection = next.direction
    if (next.turned && this.tryPeek(going)) return
    if (next.turned) this.window.webContents.send(IPC.turned, next.direction)

    // Crossing onto another monitor can change the floor height under the duck.
    const floor = floorAt(this.areas, duckCenterX(this.x, this.scale), this.scale, this.y)
    if (floor) this.floor = floor
    if (this.floor.y > this.y) {
      this.fly({ x: this.x, y: this.y, vx: 0, vy: 0 }) // walked off a taller monitor's edge
      return
    }
    this.y = this.floor.y // a shorter neighbour: hop up onto its floor
    this.place()
  }

  /**
   * At the end of the floor: an outer edge of the desktop (no monitor joined there) may get a
   * peek. It steps a little past the edge (the screen clips it), the page shows its head poking
   * back in, then it steps back and the page turns it round. Main's walk is off meanwhile.
   */
  private tryPeek(side: 1 | -1): boolean {
    const edgeX = side === 1 ? this.x + this.size : this.x
    const footY = this.y + this.size - FLOOR_INSET * this.scale - 1
    if (!isOuterEdge(this.areas, edgeX, side, footY) || !this.mayPeek()) return false
    clearInterval(this.walkTimer)
    this.walkTimer = undefined
    const home = this.x
    const stepPx = (PEEK_PX * this.scale) / PEEK_STEPS
    this.window.webContents.send(IPC.play, { kind: 'peek', on: true })
    let steps = 0
    const out = (): void => {
      steps++
      this.x = home + side * stepPx * steps
      this.place()
      this.peekTimer =
        steps < PEEK_STEPS ? setTimeout(out, PEEK_STEP_MS) : setTimeout(back, PEEK_HOLD_MS)
    }
    const back = (): void => {
      steps--
      this.x = home + side * stepPx * steps
      this.place()
      if (steps > 0) {
        this.peekTimer = setTimeout(back, PEEK_STEP_MS)
        return
      }
      this.peekTimer = undefined
      this.window.webContents.send(IPC.play, { kind: 'peek', on: false })
    }
    this.peekTimer = setTimeout(out, PEEK_STEP_MS)
    return true
  }

  /** A peek cut short (grabbed, hidden, resized): straight back onto the floor. */
  private stopPeek(): void {
    if (this.peekTimer === undefined) return
    clearTimeout(this.peekTimer)
    this.peekTimer = undefined
    this.x = clamp(this.x, this.floor.minX, this.floor.maxX)
    this.place()
    this.window.webContents.send(IPC.play, { kind: 'peek', on: false })
  }

  /** Peeking past an edge right now. */
  get peeking(): boolean {
    return this.peekTimer !== undefined
  }

  /**
   * The laser (1.2.0): main moves the duck's middle to `middleX` along its floor (clamped), on
   * the laser's own beat. Nothing happens while it is held, flying or lying.
   */
  laserMove(middleX: number): void {
    if (this.drag || this.flightTimer || this.lying || this.rocketing) return
    this.walk(0)
    const x = clamp(middleX - (duckCenterX(0, this.scale) - 0), this.floor.minX, this.floor.maxX)
    if (Math.round(x) === Math.round(this.x)) return
    this.x = x
    const under = floorAt(this.areas, duckCenterX(this.x, this.scale), this.scale, this.y)
    if (under) this.floor = under
    this.y = this.floor.y
    this.place()
  }

  /** Where a laser chase may run: the duck's middle from…to (screen px). */
  get laserLane(): { readonly min: number; readonly max: number } {
    return {
      min: duckCenterX(this.floor.minX, this.scale),
      max: duckCenterX(this.floor.maxX, this.scale),
    }
  }

  /** Held, flying, lying, on the rocket or peeking: no toys now. */
  get busyMoving(): boolean {
    return (
      this.drag !== undefined ||
      this.flightTimer !== undefined ||
      this.lying ||
      this.rocketing ||
      this.peeking
    )
  }

  /** The floor under the duck; the friend duck walks on the same one. */
  get floorNow(): FloorBounds {
    return this.floor
  }

  /** Every display's work area, as last read (no display query). */
  get displayAreas(): readonly Rect[] {
    return this.areas
  }

  /** The way it last walked (or is walking): the minis line up behind it in a parade. */
  get facing(): 1 | -1 {
    return this.walkDirection
  }

  /** Middle of the duck, screen x (to pick the nearest snack). */
  get middleX(): number {
    return duckCenterX(this.x, this.scale)
  }

  /** 1.2.5: on its feet on the floor (not held, flying, lying or on the rocket). */
  get standing(): boolean {
    return (
      this.drag === undefined &&
      this.flightTimer === undefined &&
      !this.lying &&
      !this.rocketing &&
      Math.round(this.y) === Math.round(this.floor.y)
    )
  }

  /** 1.2.5: main's walk timer is running (it is walking along the floor now). */
  get walking(): boolean {
    return this.walkTimer !== undefined
  }

  /** The duck's pixel scale now. */
  get pixelScale(): number {
    return this.scale
  }

  /** A snack landed: go get it (now, or as soon as the duck is back on its feet). */
  chase(spot: SnackSpot): void {
    this.target = spot
    this.jumps = 0
    this.walk(0)
    if (!this.drag && !this.flightTimer) this.pursue()
  }

  /** The snack was picked up again or taken. */
  stopChase(): void {
    if (!this.target) return
    this.target = undefined
    this.stopRun()
    this.sendChase(0)
  }

  private sendChase(direction: ChaseDirection): void {
    this.window.webContents.send(IPC.chase, direction)
  }

  private stopRun(): void {
    clearInterval(this.runTimer)
    clearTimeout(this.resumeTimer)
    this.runTimer = undefined
    this.resumeTimer = undefined
  }

  private resumeChase(how: FallEvent): void {
    if (!this.target || !this.window.isVisible() || this.lying) return
    clearTimeout(this.resumeTimer)
    this.resumeTimer = setTimeout(
      () => this.pursue(),
      how === 'hurt' ? RESUME_MS.hurt : RESUME_MS.land,
    )
  }

  /** Runs to the snack, or launches itself at it when it is far away or on another floor. */
  private pursue(): void {
    const target = this.target
    if (!target || this.drag || this.flightTimer || !this.window.isVisible() || this.lying) return
    this.stopRun()
    const standY = target.floorY - this.size + FLOOR_INSET * this.scale
    const floor = floorAt(this.areas, target.x, this.scale, standY) ?? this.floor
    const spot = catchSpot(target.x, this.x, this.scale)
    const goalX = clamp(spot.x, floor.minX, floor.maxX)
    const otherFloor = Math.abs(floor.y - this.floor.y) >= this.scale
    const far = Math.abs(goalX - this.x) > JUMP_DISTANCE * this.scale
    this.sendChase(spot.direction)

    if ((otherFloor || far) && this.jumps < MAX_JUMPS) {
      this.jumps++
      const { vx, vy } = jumpVelocity(goalX - this.x, floor.y - this.y)
      this.fly({ x: this.x, y: this.y, vx, vy }, true)
      return
    }

    const stepPx = (RUN_SPEED * this.scale * RUN_FRAME_MS) / 1000
    this.runTimer = setInterval(() => {
      const next = runStep(this.x, goalX, stepPx)
      this.x = next.x
      const under = floorAt(this.areas, duckCenterX(this.x, this.scale), this.scale, this.y)
      if (under) this.floor = under
      if (this.floor.y > this.y + 1) {
        this.stopRun()
        this.fly({ x: this.x, y: this.y, vx: 0, vy: 0 }, true) // ran off a taller monitor
        return
      }
      this.y = this.floor.y
      this.place()
      if (!next.arrived) return
      this.stopRun()
      this.target = undefined
      this.onCaught()
    }, RUN_FRAME_MS)
  }

  private fly(start: Flight, gentle = false): void {
    if (gentle) this.hitsLeft = 0 // a jump on purpose isn't a trick
    this.walk(0)
    clearInterval(this.flightTimer)
    let state: Flight = start
    let last = performance.now()
    let hardest = 0
    let feel: FlightFeel = DUCK_FEEL
    let floating = false
    this.window.webContents.send(IPC.fall, 'start' satisfies FallEvent)
    this.flightTimer = setInterval(() => {
      const now = performance.now()
      // Clamp dt so a stalled timer can't tunnel the duck through the floor in one huge step.
      if (!gentle && !floating && opensUmbrella(state, this.canFloat())) {
        floating = true // the umbrella pops open: it drifts down from here
        feel = FLOAT_FEEL
        state = { ...state, vx: state.vx * 0.6 }
        this.window.webContents.send(IPC.fall, 'float' satisfies FallEvent)
        this.onFloat()
      }
      const next = flightStep(
        state,
        Math.min(now - last, 50),
        {
          minX: this.floor.minX,
          maxX: this.floor.maxX,
          minY: this.ceilingY,
          floorY: this.floor.y,
        },
        feel,
      )
      last = now
      state = next
      hardest = Math.max(hardest, next.impact)
      for (let i = 0; i < next.hits && this.hitsLeft > 0; i++) {
        this.hitsLeft--
        this.onHit()
      }
      this.x = next.x
      this.y = next.y
      // Flying sideways can cross onto another monitor with a different floor.
      const floor = floorAt(this.areas, duckCenterX(this.x, this.scale), this.scale, this.y)
      if (floor) this.floor = floor
      this.place()
      // A jump after a snack is on purpose: the duck lands on its feet.
      // Under an umbrella it lands softly too.
      if (next.landed)
        this.stopFlight(!gentle && !floating && hardest > HURT_SPEED ? 'hurt' : 'land')
    }, FLIGHT_FRAME_MS)
  }

  /** The rocket show is cut short (grabbed, hidden, resized): it just falls from where it is. */
  private endRocket(cut = true): void {
    if (!this.rocketing) return
    this.rocketing = false
    clearTimeout(this.rocketTimer)
    this.rocketTimer = undefined
    this.window.webContents.send(IPC.rocket, 'end' satisfies RocketPhase)
    // Cut short by something the player didn't do (a fullscreen game, the size, a display change).
    if (cut) this.onRocketCut()
  }

  private stopFlight(how: FallEvent): void {
    clearInterval(this.flightTimer)
    this.flightTimer = undefined
    this.window.webContents.send(IPC.fall, how)
    this.resumeChase(how)
  }

  /** Highest window y a flying duck may reach: its head touches the top of the highest display. */
  private get ceilingY(): number {
    return Math.min(...this.areas.map((a) => a.y)) - DUCK_ORIGIN.y * this.scale
  }

  /** Re-reads the displays and the floor under the duck. Cheap enough for drops, not for steps. */
  private refreshFloor(bounds: Rectangle): void {
    this.areas = screen.getAllDisplays().map((d) => d.workArea)
    const centerX = duckCenterX(bounds.x, this.scale)
    this.floor =
      floorAt(this.areas, centerX, this.scale, bounds.y) ??
      floorBounds(screen.getDisplayMatching(bounds).workArea, this.scale)
  }

  /**
   * A new size from Settings, applied live: everything in flight is stopped, the window grows or
   * shrinks around the duck's middle and lands on the floor again. The canvas stretches to fill
   * the window, so the page only needs the scale for hit-testing (sent with the prefs).
   */
  setScale(scale: number): void {
    if (scale === this.scale) return
    this.stopPeek()
    this.endRocket()
    this.walk(0)
    this.stopRun()
    this.target = undefined
    this.drag = undefined
    if (this.flightTimer) this.stopFlight('land')
    const bounds = this.window.getBounds()
    const middle = bounds.x + bounds.width / 2
    this.scale = scale
    this.size = STAGE_SIZE * scale
    this.x = Math.round(middle - this.size / 2)
    this.refreshFloor({ ...bounds, x: this.x, width: this.size, height: this.size })
    this.x = clamp(this.x, this.floor.minX, this.floor.maxX)
    this.y = this.floor.y
    this.place()
  }

  /**
   * Off the taskbar for a moment (it is standing on the break sign). A snack it was going for
   * stays its target (whoever sent it still thinks so), and the chase goes on once it is back.
   */
  hide(): void {
    this.stopPeek()
    this.endRocket()
    this.walk(0)
    this.stopRun()
    if (this.flightTimer) this.stopFlight('land')
    this.window.hide()
  }

  /**
   * "Hide for 1 hour" (tray): hidden, and nothing else (a fullscreen end, the break sign)
   * brings it back until it is over. `show` false: over, but stay hidden (a game is on).
   */
  setAway(away: boolean, show = true): void {
    this.away = away
    if (away) this.hide()
    else if (show) this.show()
  }

  /** Back where it was, if it was hidden; off again after any snack it was going for. */
  show(): void {
    if (this.away || this.window.isVisible()) return
    this.window.showInactive()
    this.resumeChase('land')
  }

  /** Shown at a screen point in mid-air (where it stood on the sign), landing on its feet. */
  dropFrom(at: Point): void {
    this.x = Math.round(at.x)
    this.y = Math.round(at.y)
    this.place()
    this.refreshFloor(this.window.getBounds())
    this.show()
    this.fly({ x: this.x, y: Math.min(this.y, this.floor.y), vx: 0, vy: 0 }, true)
  }

  /** Puts the duck straight onto the floor of the display it is on. Used when displays change. */
  snapToFloor(): void {
    if (this.drag) return // the drop will settle it
    this.endRocket()
    if (this.flightTimer) this.stopFlight('land')
    const bounds = this.window.getBounds()
    this.refreshFloor(bounds)
    this.x = clamp(bounds.x, this.floor.minX, this.floor.maxX)
    this.y = this.floor.y
    this.place()
  }

  /**
   * A fullscreen video on its screen: it stops on the floor and lies flat (the page draws it),
   * and gets up when the video ends, off again after any snack it was going for.
   */
  setLying(lying: boolean): void {
    if (lying === this.lying) return
    this.lying = lying
    if (lying) {
      this.stopPeek()
      this.endRocket()
      this.walk(0)
      this.stopRun()
      this.snapToFloor()
    }
    this.window.webContents.send(IPC.lie, lying)
    if (!lying) this.resumeChase('land')
  }

  get isLying(): boolean {
    return this.lying
  }

  /** Whether the Rocket Boost can go off now: on screen, on its feet, not held or flying. */
  get canLaunch(): boolean {
    return (
      this.window.isVisible() && !this.drag && !this.flightTimer && !this.rocketing && !this.lying
    )
  }

  /**
   * The Rocket Boost (core/toys/rocket.ts): it stares at you in shock, shoots up on the rocket,
   * bursts and bounces round the screen (`onHit` for each edge, up to `maxHits`), then puts its
   * sunglasses on and floats down. False (nothing happens) when it can't launch now.
   */
  launchRocket(burst: Burst, maxHits: number, onHit: () => void): boolean {
    if (!this.canLaunch) return false
    this.stopPeek()
    this.rocketing = true
    this.walk(0)
    this.stopRun()
    const send = (phase: RocketPhase) => this.window.webContents.send(IPC.rocket, phase)
    this.window.webContents.send(IPC.fall, 'start' satisfies FallEvent)
    send('shock')
    this.rocketTimer = setTimeout(() => {
      send('lift')
      let last = performance.now()
      const until = last + LIFT_MS
      this.flightTimer = setInterval(() => {
        const now = performance.now()
        this.y = Math.max(this.ceilingY, this.y - LIFT_SPEED * Math.min(now - last, 50))
        last = now
        this.place()
        if (now < until && this.y > this.ceilingY) return
        clearInterval(this.flightTimer)
        this.flightTimer = undefined
        send('boom')
        // It hangs there while it bursts, the window shaking, then it's thrown round the screen.
        const hangX = this.x
        const hangY = this.y
        const boomAt = performance.now()
        this.flightTimer = setInterval(() => {
          const t = performance.now() - boomAt
          if (t < BOOM_MS) {
            const shake = boomShake(t, Math.random)
            this.x = hangX + shake.x * this.scale
            this.y = Math.max(this.ceilingY, hangY + shake.y * this.scale)
            this.place()
            return
          }
          clearInterval(this.flightTimer)
          this.x = hangX
          this.y = hangY
          this.rocketFly({ x: hangX, y: hangY, vx: burst.vx, vy: burst.vy }, maxHits, onHit, () =>
            send('cool'),
          )
        }, FLIGHT_FRAME_MS)
      }, FLIGHT_FRAME_MS)
    }, SHOCK_MS)
    return true
  }

  /** After the burst: bouncing round fast, then the cool float down. */
  private rocketFly(start: Flight, maxHits: number, onHit: () => void, onCool: () => void): void {
    let state = start
    let last = performance.now()
    let hits = 0
    let cool = false
    this.flightTimer = setInterval(() => {
      const now = performance.now()
      const next = flightStep(
        state,
        Math.min(now - last, 50),
        { minX: this.floor.minX, maxX: this.floor.maxX, minY: this.ceilingY, floorY: this.floor.y },
        cool ? COOL_FEEL : ROCKET_FEEL,
      )
      last = now
      state = next
      if (!cool)
        for (let i = 0; i < next.hits && hits < maxHits; i++) {
          hits++
          onHit()
        }
      this.x = next.x
      this.y = next.y
      const floor = floorAt(this.areas, duckCenterX(this.x, this.scale), this.scale, this.y)
      if (floor) this.floor = floor
      this.place()
      if (!cool && (cooledDown(next) || hits >= maxHits)) {
        cool = true
        state = coolStart(state)
        onCool()
      }
      if (next.landed && cool) {
        this.rocketing = false
        this.stopFlight('land')
      }
    }, FLIGHT_FRAME_MS)
  }

  private place(): void {
    // Always pass the full size: it avoids Windows drifting the window size across mixed-DPI screens.
    this.window.setBounds({
      x: Math.round(this.x),
      y: Math.round(this.y),
      width: this.size,
      height: this.size,
    })
    this.onPlaced()
  }
}
