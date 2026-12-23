import type { Rectangle, WebContents } from 'electron'
import { BrowserWindow, screen } from 'electron'
import type { Spot, VisitorPlace, VisitorSize } from '../core/friends/visit'
import { DRAG_SLOP_PX, placeStanding, spotBeside } from '../core/friends/visit'
import { STAGE_SIZE } from '../core/stage'
import type { FriendView, VisitorView } from '../shared/ipc'
import { IPC } from '../shared/ipc'
import { loadPage, webPreferences } from './pages'
import { reviveOnCrash } from './revive'

/** Room above the duck for the name tag and a one-line bubble (DIP). */
const TOP_PX = 64
const MIN_WIDTH = 220
/** A message stays this long over the visitor. */
const SAY_MS = 8000
/** It follows your duck once that has stood still this long, not step by step. */
const FOLLOW_MS = 500
const DRAG_STEP_MS = 1000 / 30
const DRAG_MAX_MS = 30_000

export interface VisitorDeps {
  readonly scale: () => number
  readonly duckBounds: () => Rectangle
  /** Where the user dragged it, or null: it follows your duck. */
  readonly pinned: () => Spot | null
  readonly pin: (spot: Spot) => void
  /** Clicked (or right-clicked): show its menu over this window. */
  readonly menu: (window: BrowserWindow) => void
  /** It moved (a message card over it goes along). */
  readonly moved: () => void
  /** False on Linux, where forwarded mouse events don't exist: clicks pass through it. */
  readonly grabbable: boolean
}

interface Drag {
  /** Where the cursor grabbed it, from its spot. */
  readonly dx: number
  readonly dy: number
  readonly from: Spot
  moved: boolean
  readonly step: ReturnType<typeof setInterval>
  /** In case the page never says it was let go. */
  readonly end: ReturnType<typeof setTimeout>
}

/**
 * A friend's duck visiting your taskbar (docs/FRIENDS.md): one small window beside your duck,
 * in their outfit, with earphones while they listen and a bubble for the song or a message. It can
 * be dragged anywhere and stays there; clicks go through it except on its own pixels. Created when
 * a visit starts, destroyed when it ends.
 */
export class VisitorWindow {
  private readonly deps: VisitorDeps
  private window: BrowserWindow | undefined
  private ready = false
  private view: VisitorView | undefined
  private member: string | undefined
  private sayTimer: ReturnType<typeof setTimeout> | undefined
  private followTimer: ReturnType<typeof setTimeout> | undefined
  private drag: Drag | undefined
  private hovered = false
  private hidden = false
  /** Where it stands now. */
  private spot: Spot = { x: 0, y: 0 }
  private shift = 0
  private acts = 0

  constructor(deps: VisitorDeps) {
    this.deps = deps
    screen.on('display-metrics-changed', () => this.place())
    screen.on('display-added', () => this.place())
    screen.on('display-removed', () => this.place())
  }

  /** Who is visiting (their member id), if anyone. */
  get visiting(): string | undefined {
    return this.member
  }

  /** The top of its name tag, where a message card stands (screen DIP). */
  head(): Spot | undefined {
    if (!this.window || this.hidden) return undefined
    return { x: this.spot.x, y: this.window.getBounds().y + TOP_PX - 20 }
  }

  /** Where its window is (also while hidden), if there is one. */
  get bounds(): Rectangle | undefined {
    return this.window?.getBounds()
  }

  /** On the screen right now (not hidden for a fullscreen app or with your duck). */
  get shown(): boolean {
    return this.window !== undefined && !this.hidden
  }

  /** The page belongs to the visitor (for the IPC sender checks). */
  owns(sender: WebContents): boolean {
    return this.window !== undefined && sender === this.window.webContents
  }

  show(friend: FriendView | undefined): void {
    if (!friend?.look) {
      this.close()
      return
    }
    const say = this.member === friend.member ? this.view?.say : undefined
    const act = this.member === friend.member ? this.view?.act : undefined
    this.member = friend.member
    this.view = {
      name: friend.name,
      look: friend.look,
      ...(friend.music ? { music: friend.music } : {}),
      away: friend.presence !== 'here',
      ...(say ? { say } : {}),
      ...(act ? { act } : {}),
    }
    if (!this.window) this.open()
    else this.send()
  }

  /** A little hop, or a shared snack. */
  perform(kind: 'hop' | 'snack'): void {
    if (!this.view || !this.shown) return
    this.view = { ...this.view, act: { kind, n: ++this.acts } }
    this.send()
  }

  /** A message from the visitor, shown over it for a few seconds. */
  say(text: string): void {
    if (!this.view) return
    clearTimeout(this.sayTimer)
    this.view = { ...this.view, say: text }
    this.send()
    this.sayTimer = setTimeout(() => {
      if (!this.view) return
      const { say: _say, ...rest } = this.view
      this.view = rest
      this.send()
    }, SAY_MS)
  }

  /** Hidden for a fullscreen app, with your duck, or to make room; and back. */
  setHidden(hidden: boolean): void {
    if (hidden === this.hidden) return
    this.hidden = hidden
    const window = this.window
    if (!window || !this.ready) return
    if (hidden) {
      this.stopDrag()
      this.setHovered(false)
      window.hide()
    } else {
      this.place()
      window.showInactive()
    }
  }

  /** Your duck moved: a visitor that follows it hops over once it stands still. */
  duckMoved(): void {
    if (!this.window || this.hidden || this.deps.pinned()) return
    clearTimeout(this.followTimer)
    this.followTimer = setTimeout(() => this.place(), FOLLOW_MS)
  }

  /** The duck size changed, or it should follow your duck again. */
  place(): void {
    const window = this.window
    if (!window || this.drag) return
    const { bounds, shift } = this.locate()
    window.setBounds(bounds)
    if (shift === this.shift) return
    this.shift = shift
    this.send()
  }

  setScale(): void {
    this.place()
    this.send()
  }

  // ---- picked up with the mouse ----

  /** The page says whether the cursor is over the duck or its name: only then does it take clicks. */
  hover(over: boolean): void {
    if (this.hidden || !this.deps.grabbable) return
    this.setHovered(over)
  }

  grab(): void {
    if (!this.window || this.hidden || !this.deps.grabbable || this.drag) return
    clearTimeout(this.followTimer)
    const cursor = screen.getCursorScreenPoint()
    this.drag = {
      dx: cursor.x - this.spot.x,
      dy: cursor.y - this.spot.y,
      from: cursor,
      moved: false,
      step: setInterval(() => this.carry(), DRAG_STEP_MS),
      end: setTimeout(() => this.drop(), DRAG_MAX_MS),
    }
  }

  /** Let go: it stays where it is; a press that didn't move it opens its menu. */
  drop(): void {
    const drag = this.drag
    if (!drag) return
    this.carry()
    const moved = this.drag?.moved
    this.stopDrag()
    if (moved) this.deps.pin(this.spot)
    else this.openMenu()
  }

  openMenu(): void {
    if (this.window && !this.hidden) this.deps.menu(this.window)
  }

  private carry(): void {
    const drag = this.drag
    if (!drag || !this.window) return
    const cursor = screen.getCursorScreenPoint()
    drag.moved ||= Math.hypot(cursor.x - drag.from.x, cursor.y - drag.from.y) > DRAG_SLOP_PX
    if (!drag.moved) return
    const at = { x: cursor.x - drag.dx, y: cursor.y - drag.dy }
    const { bounds, shift } = this.locate(at)
    this.window.setBounds(bounds)
    if (shift !== this.shift) {
      this.shift = shift
      this.send()
    }
  }

  private stopDrag(): void {
    if (!this.drag) return
    clearInterval(this.drag.step)
    clearTimeout(this.drag.end)
    this.drag = undefined
  }

  private setHovered(over: boolean): void {
    if (!this.window || over === this.hovered) return
    this.hovered = over
    this.window.setIgnoreMouseEvents(!over, over ? undefined : { forward: true })
  }

  // ---- the window ----

  private size(): VisitorSize {
    const size = STAGE_SIZE * this.deps.scale()
    return { size, width: Math.max(size, MIN_WIDTH), height: size + TOP_PX }
  }

  /** Where it goes (`at`: being dragged there); remembers the spot it got. */
  private locate(at?: Spot): VisitorPlace {
    const visitor = this.size()
    const duck = this.deps.duckBounds()
    const areas = screen.getAllDisplays().map((d) => d.workArea)
    const spot =
      at ??
      this.deps.pinned() ??
      spotBeside(duck, screen.getDisplayMatching(duck).workArea, visitor)
    const place = placeStanding(spot, areas, visitor)
    this.spot = place.spot
    return place
  }

  private open(): void {
    const { bounds, shift } = this.locate()
    this.shift = shift
    const window = new BrowserWindow({
      ...bounds,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      focusable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      hasShadow: false,
      show: false,
      webPreferences,
    })
    window.setAlwaysOnTop(true, 'screen-saver')
    this.hovered = false
    // Click-through, but the page still hears the mouse so it can tell when it's over the duck.
    window.setIgnoreMouseEvents(true, this.deps.grabbable ? { forward: true } : undefined)
    window.on('move', () => this.deps.moved())
    window.on('closed', () => {
      if (this.window === window) {
        this.window = undefined
        this.ready = false
      }
    })
    this.window = window
    this.ready = false
    reviveOnCrash(window, 'visitor', () => {
      if (this.window !== window) return
      this.stopDrag()
      this.hovered = false
      window.setIgnoreMouseEvents(true, this.deps.grabbable ? { forward: true } : undefined)
      this.send()
    })
    loadPage(window, 'visitor')
      .then(() => {
        if (this.window !== window) return
        this.ready = true
        this.send()
        if (!this.hidden) window.showInactive()
      })
      .catch(() => this.close())
  }

  private send(): void {
    if (this.window && this.ready && this.view)
      this.window.webContents.send(
        IPC.visitorShow,
        { ...this.view, shift: this.shift },
        this.deps.scale(),
      )
  }

  close(): void {
    clearTimeout(this.sayTimer)
    clearTimeout(this.followTimer)
    this.stopDrag()
    this.hovered = false
    this.member = undefined
    this.view = undefined
    const window = this.window
    this.window = undefined
    this.ready = false
    if (window && !window.isDestroyed()) window.destroy()
  }
}
