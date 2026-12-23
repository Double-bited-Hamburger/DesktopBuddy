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
  bounds: unknown
  visible = false
  setBounds(bounds: unknown): void {
    this.bounds = bounds
  }
  getBounds(): unknown {
    return this.bounds
  }
  setAlwaysOnTop(): void {}
  setIgnoreMouseEvents(): void {}
  showInactive(): void {
    this.visible = true
  }
  hide(): void {
    this.visible = false
  }
  isVisible(): boolean {
    return this.visible
  }
}

const AREA = { x: 0, y: 0, width: 1920, height: 1040 }
const cursor = { x: 0, y: 0 }

const loaded: (string | undefined)[] = []
vi.mock('electron', () => ({
  BrowserWindow: FakeWindow,
  app: { getPath: () => '' },
  screen: {
    on: () => undefined,
    getDisplayMatching: () => ({ workArea: AREA }),
    getAllDisplays: () => [{ workArea: AREA }],
    getCursorScreenPoint: () => ({ ...cursor }),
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
const { FriendWindow } = await import('../../src/main/friend-window')
const { HOLD_RETRY_MS } = await import('../../src/main/follow')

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

describe('a bubble while the duck walks', () => {
  const walked = { ...DUCK, x: DUCK.x - 300 }
  const at = () => FakeWindow.opened.at(-1)?.bounds as { x: number; y: number } | undefined

  it('goes along with what the duck says', () => {
    const bubble = new BubbleWindow()
    bubble.say('hi', '', DUCK, 3)
    bubble.follow(
      () => walked,
      () => 3,
    )
    expect((at()?.x ?? 0) + 120).toBe(walked.x + walked.width / 2)
    bubble.close()
  })

  it('holds a question still under the pointer, so its button can be clicked', () => {
    vi.useFakeTimers()
    const bubble = new BubbleWindow()
    bubble.ask('ok?', '', DUCK, 3, ['OK'], () => undefined)
    const win = FakeWindow.opened.at(-1)
    win?.setBounds({ x: 830, y: 766, width: 260, height: 164 })
    Object.assign(cursor, { x: 900, y: 880 })
    bubble.follow(
      () => walked,
      () => 3,
    )
    expect(at()?.x).toBe(830)
    Object.assign(cursor, { x: 0, y: 0 })
    vi.advanceTimersByTime(HOLD_RETRY_MS)
    expect((at()?.x ?? 0) + 130).toBe(walked.x + walked.width / 2)
    bubble.close()
    vi.useRealTimers()
  })
})

describe('a mini friend', () => {
  const item = { id: 'mini-duck' } as unknown as ConstructorParameters<typeof FriendWindow>[1]
  const deps = {
    scale: () => 3,
    floor: () => ({ minX: 0, maxX: 1800, y: 920 }),
    duckMiddle: () => 960,
    duckFacing: () => 1 as const,
    quiet: () => false,
    onMeet: () => undefined,
    duckAsleep: () => false,
    grabbable: true,
    spot: () => undefined,
    keep: () => undefined,
    menu: () => undefined,
  }

  it('let out while the minis are hidden, waits off the screen with no timer', () => {
    vi.useFakeTimers()
    const friend = new FriendWindow(deps, item)
    friend.setHidden(true)
    friend.setEnabled(true)
    const window = FakeWindow.opened[0]
    window?.emit('ready-to-show')
    friend.duckSleeping(false)
    expect(friend.cheer()).toBe(false)
    expect(window?.visible).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
    friend.setHidden(false)
    expect(window?.visible).toBe(true)
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    friend.setEnabled(false)
    vi.useRealTimers()
  })

  it('stays where it is put when told to, with no timer, until it walks again', () => {
    vi.useFakeTimers()
    const kept: ({ x: number; y: number } | null)[] = []
    const friend = new FriendWindow({ ...deps, keep: (_id, spot) => kept.push(spot) }, item)
    friend.setEnabled(true)
    const window = FakeWindow.opened[0]
    window?.emit('ready-to-show')
    friend.stayHere()
    expect(vi.getTimerCount()).toBe(0)
    expect(friend.spot).toBeUndefined()
    expect(friend.cheer()).toBe(false)
    expect(friend.parade(0)).toBe(false)
    // Picked up and let go in mid-air: it stays up there.
    Object.assign(cursor, { x: 1000, y: 900 })
    friend.grab()
    Object.assign(cursor, { x: 700, y: 400 })
    vi.advanceTimersByTime(100)
    friend.drop()
    const first = kept[0] as { x: number; y: number }
    expect(kept.at(-1)).toEqual({ x: first.x - 300, y: first.y - 500 })
    expect(vi.getTimerCount()).toBe(0)
    friend.walkAgain()
    expect(kept.at(-1)).toBeNull()
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    friend.setEnabled(false)
    vi.useRealTimers()
  })
})

describe('a visiting friend', () => {
  const friend = {
    member: 'a',
    name: 'Ada',
    look: { skin: 'mint' },
    presence: 'here',
  } as unknown as FriendView

  function visit(pinned: { x: number; y: number } | null = null) {
    const calls = { pinned, menus: 0 }
    const visitor = new VisitorWindow({
      scale: () => 3,
      duckBounds: () => DUCK,
      pinned: () => calls.pinned,
      pin: (spot) => {
        calls.pinned = spot
      },
      menu: () => {
        calls.menus++
      },
      moved: () => undefined,
      grabbable: true,
    })
    return { visitor, calls }
  }

  it('comes back after a crash, looking the same', async () => {
    const { visitor } = visit()
    visitor.show(friend)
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

  it('stays off the screen while hidden, also when the visit starts then', async () => {
    const { visitor } = visit()
    visitor.setHidden(true)
    visitor.show(friend)
    await tick()
    expect(FakeWindow.opened[0]?.visible).toBe(false)
    expect(visitor.shown).toBe(false)
    visitor.setHidden(false)
    expect(FakeWindow.opened[0]?.visible).toBe(true)
    visitor.setHidden(true)
    expect(FakeWindow.opened[0]?.visible).toBe(false)
    visitor.close()
  })

  it('goes where it is dragged, and a press that does not move it opens its menu', async () => {
    const { visitor, calls } = visit()
    visitor.show(friend)
    await tick()
    Object.assign(cursor, { x: 1070, y: 980 })
    visitor.grab()
    Object.assign(cursor, { x: 1072, y: 981 })
    visitor.drop()
    expect(calls).toEqual({ pinned: null, menus: 1 })
    visitor.grab()
    Object.assign(cursor, { x: 372, y: 481 })
    visitor.drop()
    // It stood right of the duck (middle 1080, feet 1020) and moved as far as the cursor did.
    expect(calls).toEqual({ pinned: { x: 380, y: 520 }, menus: 1 })
    expect(FakeWindow.opened[0]?.bounds).toEqual({ x: 270, y: 336, width: 220, height: 184 })
    visitor.close()
  })
})
