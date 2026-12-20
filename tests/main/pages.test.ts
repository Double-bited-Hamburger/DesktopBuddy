import type { BrowserWindow } from 'electron'
import { describe, expect, it } from 'vitest'
import type { Page } from '../../src/main/pages'
import { loadPage } from '../../src/main/pages'

/** Records the background colours a window is given, and lets a test fire its page events. */
function fakeWindow() {
  const listeners = new Map<string, (() => void)[]>()
  const colors: string[] = []
  const win = {
    isDestroyed: () => false,
    setBackgroundColor: (color: string) => colors.push(color),
    loadFile: async () => undefined,
    loadURL: async () => undefined,
    webContents: {
      on: (name: string, fn: () => void) =>
        listeners.set(name, [...(listeners.get(name) ?? []), fn]),
    },
  }
  const emit = (name: string) => {
    for (const fn of listeners.get(name) ?? []) fn()
  }
  const load = (page: Page) => loadPage(win as unknown as BrowserWindow, page)
  return { colors, emit, load }
}

// 1.2.7 put every page in one renderer process, and Electron then often forgot that the later
// windows are see-through: the snow and the minis sat on solid white boxes.
describe('loadPage keeps windows see-through', () => {
  it('says so again whenever the page has loaded, also after a crash reload', async () => {
    const { colors, emit, load } = fakeWindow()
    await load('floor')
    emit('dom-ready')
    expect(colors).toEqual(['#00000000'])
    emit('did-finish-load')
    emit('dom-ready')
    expect(colors).toHaveLength(3)
  })

  it('listens once, however often the bubble changes its text', async () => {
    const { colors, emit, load } = fakeWindow()
    await load('bubble')
    await load('bubble')
    emit('dom-ready')
    expect(colors).toHaveLength(1)
  })

  it('leaves the notebook its own paper colour', async () => {
    const { colors, emit, load } = fakeWindow()
    await load('panel')
    emit('dom-ready')
    emit('did-finish-load')
    expect(colors).toEqual([])
  })
})
