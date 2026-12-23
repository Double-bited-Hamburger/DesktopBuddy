import type { Rectangle, WebContents } from 'electron'
import { BrowserWindow, screen } from 'electron'
import { BUBBLE_MS } from '../core/care/welcome'
import { Follower, standOn } from './follow'
import { loadPage, webPreferences } from './pages'
import { closeOnCrash } from './revive'

/** The bubble window (DIP); the text wraps inside it. A question has room for its buttons. */
const SIZE = { width: 240, height: 112 } as const
const ASK_SIZE = { width: 260, height: 164 } as const
/** A question nobody answers goes away after this long (as if "later" was picked). */
export const ASK_MS = 20_000
/** At most this many buttons, and this long each label. */
export const MAX_CHOICES = 2
const LABEL_MAX = 24
/** The duck's head sits this far below the top of its window, in sprite px. */
export const HEAD_TOP_PX = 10

/**
 * A speech bubble over the duck's head ("Welcome back, Ada!"), which goes where the duck goes.
 * Created when the duck speaks and closed after BUBBLE_MS, so it costs nothing the rest of the time. Click-through, never
 * focused, and only plain text reaches the page. Lines said one after another (the New Year
 * countdown says eleven) change the open bubble instead of opening a window each.
 */
export class BubbleWindow {
  private win: BrowserWindow | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  /** The open bubble is loaded and has no buttons: the next line can go in the same window. */
  private reusable = false
  /** An open question: called with the button picked, or undefined when it went unanswered. */
  private answer: ((choice: number | undefined) => void) | undefined
  /** What the open bubble says, and where its tail points. */
  private said = { text: '', name: '', buttons: [] as readonly string[], tail: 0 }
  private readonly follower = new Follower(() => screen.getCursorScreenPoint())

  /** The page, while a question is open (only it may answer). */
  get askingContents(): WebContents | undefined {
    return this.answer && this.win && !this.win.isDestroyed() ? this.win.webContents : undefined
  }

  /** Whether a question is waiting for an answer (nothing else should talk over it). */
  get asking(): boolean {
    return this.answer !== undefined
  }

  /** Shows `text` over the duck (`duck`: its window, `scale`: its pixel scale). */
  say(text: string, name: string, duck: Rectangle, scale: number): void {
    this.open(text, name, duck, scale, [])
    this.timer = setTimeout(() => this.close(), BUBBLE_MS)
  }

  /**
   * A bubble with buttons ("It'll rain in 5 hours" [OK]). Clickable but never focused, so typing
   * goes on where it was. `answered` gets the button's index, or undefined if it was closed.
   */
  ask(
    text: string,
    name: string,
    duck: Rectangle,
    scale: number,
    choices: readonly string[],
    answered: (choice: number | undefined) => void,
  ): void {
    this.open(text, name, duck, scale, choices.slice(0, MAX_CHOICES))
    this.answer = answered
    this.timer = setTimeout(() => this.close(), ASK_MS)
  }

  /** The page says which button was pressed. */
  answered(choice: unknown): void {
    const answer = this.answer
    if (!answer || typeof choice !== 'number' || !Number.isInteger(choice)) return
    if (choice < 0 || choice >= MAX_CHOICES) return
    this.answer = undefined
    this.close()
    answer(choice)
  }

  private open(
    text: string,
    name: string,
    duck: Rectangle,
    scale: number,
    choices: readonly string[],
  ): void {
    const size = choices.length > 0 ? ASK_SIZE : SIZE
    const { x, y, tail } = this.place(duck, scale, size)
    const buttons = choices.map((label) => label.slice(0, LABEL_MAX))
    this.said = { text, name, buttons, tail }
    const hash = encodeURIComponent(JSON.stringify(this.said))
    this.follower.stop()
    const open = this.win
    if (this.reusable && buttons.length === 0 && open && !open.isDestroyed()) {
      clearTimeout(this.timer)
      open.setBounds({ x, y, ...size })
      void loadPage(open, 'bubble', hash) // only the hash changes: the page stays and redraws
      return
    }
    this.close()
    const win = new BrowserWindow({
      x,
      y,
      ...size,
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
    if (choices.length === 0) win.setIgnoreMouseEvents(true)
    win.once('ready-to-show', () => win.showInactive())
    win.webContents.once('did-finish-load', () => {
      if (this.win === win) this.reusable = buttons.length === 0
    })
    win.on('closed', () => {
      if (this.win === win) this.win = null
    })
    closeOnCrash(win, () => {
      if (this.win === win) this.close() // an open question counts as unanswered
    })
    void loadPage(win, 'bubble', hash)
    this.win = win
  }

  /** The duck moved (`duck`: its window): the bubble goes along. */
  follow(duck: () => Rectangle, scale: () => number): void {
    const win = this.win
    if (!win || win.isDestroyed()) return
    const asking = this.said.buttons.length > 0
    this.follower.follow(
      () => (asking && !win.isDestroyed() ? win.getBounds() : undefined),
      () => {
        if (this.win !== win || win.isDestroyed()) return
        const size = asking ? ASK_SIZE : SIZE
        const { x, y, tail } = this.place(duck(), scale(), size)
        win.setBounds({ x, y, ...size })
        // The tail only shifts at a screen's edge: then the page draws it again.
        if (tail === this.said.tail) return
        this.said = { ...this.said, tail }
        const hash = encodeURIComponent(JSON.stringify(this.said))
        loadPage(win, 'bubble', hash).catch(() => undefined) // a newer move replaced it
      },
    )
  }

  private place(duck: Rectangle, scale: number, size: { width: number; height: number }) {
    const head = { x: duck.x + duck.width / 2, y: duck.y + HEAD_TOP_PX * scale }
    return standOn(head, size, screen.getDisplayMatching(duck).workArea)
  }

  close(): void {
    this.follower.stop()
    clearTimeout(this.timer)
    this.timer = undefined
    this.reusable = false
    const unanswered = this.answer
    this.answer = undefined
    unanswered?.(undefined)
    const win = this.win
    this.win = null
    if (win && !win.isDestroyed()) win.close()
  }
}
