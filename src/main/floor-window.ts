import type { Rectangle, WebContents } from 'electron'
import { BrowserWindow } from 'electron'
import type { FloorView } from '../shared/ipc'
import { IPC } from '../shared/ipc'
import { loadPage, webPreferences } from './pages'

/**
 * The floor strip's window (1.3.0): as wide as the duck's screen, FLOOR_STRIP_PX logical px tall,
 * sitting on the taskbar. Transparent, never focused, click-through (except over a snowman, which
 * the page reports). It only exists while there is something to draw: December's taskbar snow,
 * or the laser dot during a game. The last view is kept and re-sent when the page (re)loads.
 */
export class FloorWindow {
  private win: BrowserWindow | null
  private view: FloorView | undefined
  private ready = false
  private hidden = false

  constructor(bounds: Rectangle, visible: boolean) {
    this.hidden = !visible
    const win = new BrowserWindow({
      ...bounds,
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
    win.setIgnoreMouseEvents(true, { forward: true })
    win.once('ready-to-show', () => {
      if (!this.hidden) win.showInactive()
    })
    win.webContents.on('did-finish-load', () => {
      this.ready = true
      if (this.view) win.webContents.send(IPC.floorView, this.view)
    })
    win.on('closed', () => {
      if (this.win === win) this.win = null
    })
    void loadPage(win, 'floor')
    this.win = win
  }

  get contents(): WebContents | undefined {
    return this.win && !this.win.isDestroyed() ? this.win.webContents : undefined
  }

  get alive(): boolean {
    return this.win !== null && !this.win.isDestroyed()
  }

  /** Moves the strip (another screen, a new scale). Always the full size, as for the duck. */
  place(bounds: Rectangle): void {
    if (this.win && !this.win.isDestroyed()) this.win.setBounds(bounds)
  }

  show(visible: boolean): void {
    this.hidden = !visible
    const win = this.win
    if (!win || win.isDestroyed()) return
    if (!visible) win.hide()
    else if (!win.isVisible()) win.showInactive()
  }

  /** The cursor is over a snowman: take clicks there; otherwise let them through. */
  takeClicks(on: boolean): void {
    const win = this.win
    if (!win || win.isDestroyed()) return
    win.setIgnoreMouseEvents(!on, on ? undefined : { forward: true })
  }

  send(view: FloorView): void {
    this.view = view
    const win = this.win
    if (this.ready && win && !win.isDestroyed()) win.webContents.send(IPC.floorView, view)
  }

  close(): void {
    const win = this.win
    this.win = null
    if (win && !win.isDestroyed()) win.destroy()
  }
}
