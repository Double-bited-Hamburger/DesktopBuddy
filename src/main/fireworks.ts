import type { BrowserWindow } from 'electron'
import { screen, BrowserWindow as Window } from 'electron'
import { seeded } from '../core/economy/quests'
import type { ShowKind } from '../core/toys/fireworks'
import { FIREWORKS_H, FIREWORKS_W, planShow } from '../core/toys/fireworks'
import { isNewYearSeason } from '../core/toys/new-year'
import type { Rng } from '../core/types'
import type { PlayEvent } from '../shared/ipc'
import type { DuckWindow } from './duck-window'
import { loadPage, webPreferences } from './pages'
import { closeOnCrash } from './revive'

/** The show's window overlaps the top of the duck's stage by this much (empty headroom). */
const OVERLAP = 4

export interface FireworksDeps {
  readonly duck: DuckWindow
  /** Dev only (`BUDDY_NEWYEAR=1`): New Year's Eve all year. */
  readonly devNewYear: boolean
  readonly sendDuck: (event: PlayEvent) => void
  /** Something serious is on: no show now. */
  readonly quiet: () => boolean
  readonly rng?: Rng
}

/**
 * Fireworks (New Year update): a show over the duck in one small click-through window, opened
 * for the show and destroyed after it. The page draws the show from a seed (in the window's
 * hash) and the duck page plays its pops from the same seed; nothing runs between shows.
 */
export class FireworksShow {
  private readonly deps: FireworksDeps
  private readonly rng: Rng
  private win: BrowserWindow | undefined
  private endTimer: ReturnType<typeof setTimeout> | undefined

  constructor(deps: FireworksDeps) {
    this.deps = deps
    this.rng = deps.rng ?? Math.random
  }

  /** New Year's Eve or Day (or BUDDY_NEWYEAR in dev): offered in the menus. */
  get season(): boolean {
    return this.deps.devNewYear || isNewYearSeason(new Date())
  }

  get on(): boolean {
    return this.win !== undefined
  }

  /** Starts a show; false when the duck can't now. `after` runs once a show ends by itself. */
  start(kind: ShowKind, after?: () => void): boolean {
    if (this.win) return true
    const { duck } = this.deps
    if (!duck.window.isVisible() || duck.busyMoving || this.deps.quiet()) return false
    const seed = Math.floor(this.rng() * 2 ** 31)
    const show = planShow(seeded(seed), kind)
    // The show (and the duck's pops) starts once the page can draw it, so they stay in step.
    this.open(seed, kind, () => {
      this.deps.sendDuck({ kind: 'fireworks', seed, show: kind })
      this.endTimer = setTimeout(() => {
        this.endTimer = undefined
        this.close()
        after?.()
      }, show.endsAt + 300)
    })
    return true
  }

  /** Ends a show early (the duck was picked up or hidden, the app is closing). */
  stop(): void {
    if (this.endTimer !== undefined) this.deps.sendDuck({ kind: 'fireworks-off' })
    clearTimeout(this.endTimer)
    this.endTimer = undefined
    this.close()
  }

  private close(): void {
    const win = this.win
    this.win = undefined
    if (win && !win.isDestroyed()) win.destroy()
  }

  private open(seed: number, kind: ShowKind, ready: () => void): void {
    const { duck } = this.deps
    const scale = duck.pixelScale
    const bounds = duck.window.getBounds()
    const width = FIREWORKS_W * scale
    const height = FIREWORKS_H * scale
    const area = screen.getDisplayMatching(bounds).workArea
    const x = Math.round(
      Math.min(
        area.x + area.width - width,
        Math.max(area.x, bounds.x + bounds.width / 2 - width / 2),
      ),
    )
    const y = Math.max(area.y, bounds.y - height + OVERLAP * scale)
    const win = new Window({
      x,
      y,
      width,
      height,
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
    win.setIgnoreMouseEvents(true)
    win.webContents.once('did-finish-load', () => {
      if (win.isDestroyed() || this.win !== win) return
      win.showInactive()
      ready()
    })
    win.on('closed', () => {
      if (this.win === win) this.stop()
    })
    closeOnCrash(win, () => win.destroy()) // 'closed' ends the show
    void loadPage(win, 'fireworks', `${seed}:${kind}`)
    this.win = win
  }
}
