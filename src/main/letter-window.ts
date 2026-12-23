import type { WebContents } from 'electron'
import { BrowserWindow, screen } from 'electron'
import { loadPage, webPreferences } from './pages'
import { closeOnCrash } from './revive'

const WIDTH = 260
/** The window starts this tall; the page says how tall its text really is. */
const HEIGHT = 140
const MAX_HEIGHT = 320

/** What the letter card says (all plain text). */
export interface LetterCard {
  readonly name: string
  readonly text: string
  /** "+2 more", or ''. */
  readonly more: string
  /** Button labels. */
  readonly wave: string
  readonly reply: string
  readonly ok: string
}

/** The point the card stands on: the middle of a duck's head (screen DIP). */
export interface Head {
  readonly x: number
  readonly y: number
}

/**
 * A friend's message over a duck, up until a button is pressed (core/friends/inbox.ts). Never
 * focused, so typing goes on where it was. It stays where it opened, so it can be clicked while
 * your duck walks on.
 */
export class LetterWindow {
  private win: BrowserWindow | null = null
  private head: Head = { x: 0, y: 0 }
  private said = ''
  private readonly gone: () => void

  /** `gone`: the window closed without anyone asking (a crash). */
  constructor(gone: () => void) {
    this.gone = gone
  }

  get open(): boolean {
    return this.win !== null
  }

  /** The page belongs to the letter (for the IPC sender checks). */
  owns(sender: WebContents): boolean {
    return this.win !== null && !this.win.isDestroyed() && sender === this.win.webContents
  }

  show(card: LetterCard, head: Head): void {
    // The same message again (only the count changed) stays where it is.
    const said = `${card.name}\n${card.text}`
    if (!this.win || said !== this.said) this.head = head
    this.said = said
    const { x, tail } = this.across()
    const hash = encodeURIComponent(JSON.stringify({ ...card, tail }))
    if (this.win && !this.win.isDestroyed()) {
      void loadPage(this.win, 'letter', hash) // only the hash changes: the page redraws
      return
    }
    const win = new BrowserWindow({
      ...this.place(x, HEIGHT),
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
    win.on('closed', () => {
      if (this.win !== win) return
      this.win = null
      this.gone()
    })
    closeOnCrash(win, () => {
      if (this.win === win) win.close()
    })
    this.win = win
    void loadPage(win, 'letter', hash)
  }

  /** The page measured itself: fit the window to it, and show it. */
  size(height: unknown): void {
    const win = this.win
    if (!win || win.isDestroyed() || typeof height !== 'number' || !Number.isFinite(height)) return
    const fit = Math.round(Math.min(MAX_HEIGHT, Math.max(40, height)))
    win.setBounds(this.place(this.across().x, fit))
    if (!win.isVisible()) win.showInactive()
  }

  close(): void {
    const win = this.win
    this.win = null
    if (win && !win.isDestroyed()) win.close()
  }

  private area() {
    return screen.getDisplayNearestPoint({
      x: Math.round(this.head.x),
      y: Math.round(this.head.y),
    }).workArea
  }

  /** Centered on the head, kept on its screen; the tail points at the head. */
  private across(): { x: number; tail: number } {
    const area = this.area()
    const max = area.x + area.width - WIDTH
    const x = Math.round(Math.min(Math.max(this.head.x - WIDTH / 2, area.x), max))
    return { x, tail: Math.round(this.head.x - x) }
  }

  private place(x: number, height: number) {
    const y = Math.round(Math.max(this.area().y, this.head.y - height))
    return { x, y, width: WIDTH, height }
  }
}
