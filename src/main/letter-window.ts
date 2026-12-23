import type { WebContents } from 'electron'
import { BrowserWindow, screen } from 'electron'
import { Follower, standOn } from './follow'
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
 * focused, so typing goes on where it was. It goes where the duck goes, and holds still under the
 * pointer so its buttons can be clicked.
 */
export class LetterWindow {
  private win: BrowserWindow | null = null
  private head: Head = { x: 0, y: 0 }
  private card: LetterCard | undefined
  private tail = 0
  private height = HEIGHT
  private readonly follower = new Follower(() => screen.getCursorScreenPoint())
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
    this.head = head
    this.card = card
    this.follower.stop()
    const { x, y, tail } = this.place(this.height)
    this.tail = tail
    const hash = encodeURIComponent(JSON.stringify({ ...card, tail }))
    if (this.win && !this.win.isDestroyed()) {
      void loadPage(this.win, 'letter', hash) // only the hash changes: the page redraws
      return
    }
    const win = new BrowserWindow({
      x,
      y,
      width: WIDTH,
      height: this.height,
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
    this.height = Math.round(Math.min(MAX_HEIGHT, Math.max(40, height)))
    this.settle(win)
    if (!win.isVisible()) win.showInactive()
  }

  /** The duck under it moved (`head`: where its head is now). */
  follow(head: () => Head): void {
    const win = this.win
    if (!win || win.isDestroyed()) return
    this.follower.follow(
      () => (win.isDestroyed() || !win.isVisible() ? undefined : win.getBounds()),
      () => {
        if (this.win !== win || win.isDestroyed() || !this.card) return
        this.head = head()
        const { tail } = this.place(this.height)
        this.settle(win)
        if (tail === this.tail) return
        this.tail = tail
        const hash = encodeURIComponent(JSON.stringify({ ...this.card, tail }))
        loadPage(win, 'letter', hash).catch(() => undefined) // a newer move replaced it
      },
    )
  }

  close(): void {
    this.follower.stop()
    const win = this.win
    this.win = null
    if (win && !win.isDestroyed()) win.close()
  }

  private settle(win: BrowserWindow): void {
    const { x, y } = this.place(this.height)
    win.setBounds({ x, y, width: WIDTH, height: this.height })
  }

  /** Standing on the head, kept on its screen; the tail points at the head. */
  private place(height: number) {
    const area = screen.getDisplayNearestPoint({
      x: Math.round(this.head.x),
      y: Math.round(this.head.y),
    }).workArea
    return standOn(this.head, { width: WIDTH, height }, area)
  }
}
