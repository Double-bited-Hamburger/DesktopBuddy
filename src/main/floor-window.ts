import type { Rectangle, WebContents } from 'electron'
import { BrowserWindow } from 'electron'
import type { FloorView } from '../shared/ipc'
import { IPC } from '../shared/ipc'
import { loadPage, webPreferences } from './pages'
import { reviveOnCrash } from './revive'

/**
 * A floor strip's window (1.2.5), one per screen: as wide as that screen, FLOOR_STRIP_PX logical px tall,
 * sitting on its taskbar. Transparent, never focused, click-through (except over a snowman, which
 * the page reports). It only exists while there is something to draw: December's taskbar snow,
 * or the laser dot during a game. The last view is kept and re-sent when the page (re)loads.
 */
export class FloorWindow {
  private win: BrowserWindow | null
  private view: FloorView | undefined
  private ready = false
  private hidden = false
  /** The page died with the cursor maybe over a snowman: clicks go through again. */
  onCrash: () => void = () => undefined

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
    win.webContents.on('render-process-gone', () => {
      this.ready = false
      this.takeClicks(false)
      this.onCrash()
    })
    reviveOnCrash(win, 'floor') // it loads again and gets the last view (above)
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
    this.view = { ...view, burst: null } // a reload must not replay a snowman's burst
    const win = this.win
    if (this.ready && win && !win.isDestroyed()) win.webContents.send(IPC.floorView, view)
  }

  close(): void {
    const win = this.win
    this.win = null
    if (win && !win.isDestroyed()) win.destroy()
  }
}
