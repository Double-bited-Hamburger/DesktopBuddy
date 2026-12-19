import type { Rectangle, WebContents } from 'electron'
import { BrowserWindow, screen } from 'electron'
import { IPC } from '../shared/ipc'
import { loadPage, webPreferences } from './pages'
import { closeOnCrash } from './revive'

/** The button's window (DIP): just big enough for the label in either language. */
export const REEL_SIZE = { width: 168, height: 40 } as const
/** The duck's head sits this far below the top of its window, in sprite px (as the bubble). */
const HEAD_TOP_PX = 10
/** A gap between the button and the duck's head (DIP). */
const GAP = 4
/** The label can't grow past this (it comes from the translations, but still). */
const LABEL_MAX = 32

/** Where the button goes: centered over the duck's head, kept inside the duck's screen. */
export function reelBounds(duck: Rectangle, scale: number, area: Rectangle): Rectangle {
  const { width, height } = REEL_SIZE
  const x = Math.min(
    Math.max(duck.x + duck.width / 2 - width / 2, area.x),
    area.x + area.width - width,
  )
  const y = Math.max(area.y, duck.y + HEAD_TOP_PX * scale - height - GAP)
  return { x: Math.round(x), y: Math.round(y), width, height }
}

/**
 * The fishing button ("Catch this mf!") over the duck's head. Opened when fishing starts and
 * closed when it stops, so it costs nothing the rest of the time. Clickable but never focused
 * (typing goes on where it was). The page only shows the label and lights up while a fish bites;
 * a click asks main, which judges the bite window itself.
 */
export class ReelWindow {
  private win: BrowserWindow | null = null
  private biting = false

  /** The page, while the button is up (only it may reel through `reel:catch`). */
  get contents(): WebContents | undefined {
    return this.win && !this.win.isDestroyed() ? this.win.webContents : undefined
  }

  /** Shows the button over the duck (`duck`: its window, `scale`: its pixel scale). */
  open(label: string, duck: Rectangle, scale: number): void {
    if (this.win && !this.win.isDestroyed()) {
      this.follow(duck, scale)
      return
    }
    const area = screen.getDisplayMatching(duck).workArea
    const win = new BrowserWindow({
      ...reelBounds(duck, scale, area),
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
    win.once('ready-to-show', () => {
      win.showInactive()
      this.sendBite(win.webContents)
    })
    win.on('closed', () => {
      if (this.win === win) this.win = null
    })
    closeOnCrash(win, () => {
      if (this.win === win) this.close() // the duck itself still takes the click
    })
    void loadPage(win, 'reel', encodeURIComponent(label.slice(0, LABEL_MAX)))
    this.win = win
  }

  /** Keeps the button over the duck's head (cheap: moves only when the place changed). */
  follow(duck: Rectangle, scale: number): void {
    const win = this.win
    if (!win || win.isDestroyed()) return
    const next = reelBounds(duck, scale, screen.getDisplayMatching(duck).workArea)
    const now = win.getBounds()
    if (now.x !== next.x || now.y !== next.y) win.setBounds(next)
  }

  /** A fish is biting (true) or not: the button lights up and wiggles only then. */
  setBiting(biting: boolean): void {
    if (this.biting === biting) return
    this.biting = biting
    const contents = this.contents
    if (contents && !contents.isLoading()) this.sendBite(contents)
  }

  private sendBite(contents: WebContents): void {
    if (!contents.isDestroyed()) contents.send(IPC.reelBite, this.biting)
  }

  close(): void {
    this.biting = false
    const win = this.win
    this.win = null
    if (win && !win.isDestroyed()) win.close()
  }
}
