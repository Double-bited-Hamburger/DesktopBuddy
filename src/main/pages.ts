import { join } from 'node:path'
import type { BrowserWindow, WebPreferences } from 'electron'

export type Page =
  | 'duck'
  | 'panel'
  | 'pill'
  | 'snack'
  | 'sign'
  | 'bubble'
  | 'talk'
  | 'friend'
  | 'visitor'
  | 'letter'
  | 'soap'
  | 'reel'
  | 'floor'
  | 'snowball'
  | 'fireworks'

/** Security baseline for every window: isolated, sandboxed, no Node in the renderer. */
export const webPreferences: WebPreferences = {
  preload: join(__dirname, '../preload/index.js'),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  spellcheck: false,
}

const keptClear = new WeakSet<BrowserWindow>()

/**
 * Every window but the panel is see-through (`transparent: true`). With one renderer process for
 * all pages (index.ts), Electron often forgets that for windows opened after the first: they get a
 * solid white background. Setting it in the constructor doesn't help; setting it again once the
 * page is there does (dom-ready comes before the window is shown; did-finish-load to be sure).
 */
function keepClear(win: BrowserWindow): void {
  if (keptClear.has(win)) return
  keptClear.add(win)
  const clear = () => {
    if (!win.isDestroyed()) win.setBackgroundColor('#00000000')
  }
  win.webContents.on('dom-ready', clear)
  win.webContents.on('did-finish-load', clear)
}

/** `hash` passes a tiny bit of fixed state to the page (e.g. which snack to draw). */
export function loadPage(win: BrowserWindow, page: Page, hash?: string): Promise<void> {
  if (page !== 'panel') keepClear(win)
  const devUrl = process.env.ELECTRON_RENDERER_URL
  if (devUrl) return win.loadURL(`${devUrl}/${page}/index.html${hash ? `#${hash}` : ''}`)
  return win.loadFile(join(__dirname, `../renderer/${page}/index.html`), { hash })
}
