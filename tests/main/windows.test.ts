import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FriendView } from '../../src/shared/ipc'

type Listener = (...args: unknown[]) => void

/** Just enough of an event emitter for BrowserWindow and its webContents. */
class Emitter {
  private readonly listeners = new Map<string, { fn: Listener; once: boolean }[]>()
  on(name: string, fn: Listener): void {
    this.listeners.set(name, [...(this.listeners.get(name) ?? []), { fn, once: false }])
  }
  once(name: string, fn: Listener): void {
    this.listeners.set(name, [...(this.listeners.get(name) ?? []), { fn, once: true }])
  }
  emit(name: string, ...args: unknown[]): void {
    const all = this.listeners.get(name) ?? []
    this.listeners.set(
      name,
      all.filter((l) => !l.once),
    )
    for (const l of all) l.fn(...args)
  }
}

class FakeContents extends Emitter {
  readonly sent: unknown[][] = []
  reloads = 0
  send(...args: unknown[]): void {
    this.sent.push(args)
  }
  reload(): void {
    this.reloads++
  }
}

class FakeWindow extends Emitter {
  static opened: FakeWindow[] = []
  readonly webContents = new FakeContents()
  destroyed = false
  constructor() {
    super()
    FakeWindow.opened.push(this)
  }
  isDestroyed(): boolean {
    return this.destroyed
  }
  destroy(): void {
    this.destroyed = true
    this.emit('closed')
  }
  close(): void {
    this.destroy()
  }
  setBounds(): void {}
  setAlwaysOnTop(): void {}
  setIgnoreMouseEvents(): void {}
  showInactive(): void {}
}

const loaded: (string | undefined)[] = []
vi.mock('electron', () => ({
  BrowserWindow: FakeWindow,
  app: { getPath: () => '' },
  screen: {
    getDisplayMatching: () => ({ workArea: { x: 0, y: 0, width: 1920, height: 1040 } }),
  },
}))
vi.mock('../../src/main/log', () => ({ logError: () => undefined, logWarn: () => undefined }))
vi.mock('../../src/main/pages', () => ({
  loadPage: (_win: unknown, _page: string, hash?: string) => {
    loaded.push(hash)
    return Promise.resolve()
  },
  webPreferences: {},
}))
const { BubbleWindow } = await import('../../src/main/bubble-window')
const { VisitorWindow } = await import('../../src/main/visitor-window')

const DUCK = { x: 900, y: 900, width: 120, height: 120 }
const said = () => JSON.parse(decodeURIComponent(loaded.at(-1) ?? '')).text
const crash = (win: FakeWindow | undefined) =>
  win?.webContents.emit('render-process-gone', {}, { reason: 'crashed' })
const tick = () => new Promise((resolve) => setImmediate(resolve))

beforeEach(() => {
  FakeWindow.opened = []
  loaded.length = 0
})

describe('the speech bubble', () => {
  it('says one line after another in the same window', () => {
    const bubble = new BubbleWindow()
    bubble.say('10…', '', DUCK, 3)
    FakeWindow.opened[0]?.webContents.emit('did-finish-load')
    bubble.say('9…', '', DUCK, 3)
    expect(said()).toBe('9…')
    expect(FakeWindow.opened).toHaveLength(1)
    bubble.close()
    expect(FakeWindow.opened[0]?.destroyed).toBe(true)
  })

  it('opens a new window for a question, and for the line after it', () => {
    const bubble = new BubbleWindow()
    const answers: (number | undefined)[] = []
    bubble.say('hi', '', DUCK, 3)
    FakeWindow.opened[0]?.webContents.emit('did-finish-load')
    bubble.ask('ok?', '', DUCK, 3, ['OK'], (choice) => answers.push(choice))
    expect(FakeWindow.opened).toHaveLength(2)
    FakeWindow.opened[1]?.webContents.emit('did-finish-load')
    bubble.say('bye', '', DUCK, 3)
    expect(FakeWindow.opened).toHaveLength(3)
    expect(answers).toEqual([undefined]) // talked over: unanswered
    bubble.close()
  })

  it('closes when its page crashes, and the question counts as unanswered', async () => {
    const bubble = new BubbleWindow()
    const answers: (number | undefined)[] = []
    bubble.ask('ok?', '', DUCK, 3, ['OK'], (choice) => answers.push(choice))
    crash(FakeWindow.opened[0])
    await tick()
    expect(answers).toEqual([undefined])
    expect(bubble.asking).toBe(false)
    expect(FakeWindow.opened[0]?.destroyed).toBe(true)
  })
})

describe('a visiting friend', () => {
  it('comes back after a crash, looking the same', async () => {
    const visitor = new VisitorWindow({ scale: () => 3, duckBounds: () => DUCK })
    const friend = { member: 'a', name: 'Ada', look: { skin: 'mint' }, presence: 'here' }
    visitor.show(friend as unknown as FriendView)
    await tick()
    const contents = FakeWindow.opened[0]?.webContents
    expect(contents?.sent).toHaveLength(1)
    crash(FakeWindow.opened[0])
    expect(contents?.reloads).toBe(1)
    contents?.emit('did-finish-load')
    expect(contents?.sent).toHaveLength(2)
    expect(contents?.sent[1]).toEqual(contents?.sent[0])
    expect(visitor.visiting).toBe('a')
    visitor.close()
  })
})
