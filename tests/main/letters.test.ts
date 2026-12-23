import { afterEach, describe, expect, it, vi } from 'vitest'
import { INBOX_KEY } from '../../src/core/friends/inbox'
import { MemoryStorage } from '../../src/core/storage/storage'
import { LetterDesk } from '../../src/main/letters'

async function desk(storage = new MemoryStorage()) {
  const state = { quiet: false, envelope: false, open: '', more: 0, waves: 0, replies: 0 }
  const letters = await LetterDesk.load({
    storage,
    quiet: () => state.quiet,
    show: (letter, more) => Object.assign(state, { open: letter.text ?? 'wave', more }),
    hide: () => {
      state.open = ''
    },
    envelope: (on) => {
      state.envelope = on
    },
    wave: () => state.waves++,
    reply: () => state.replies++,
  })
  return { letters, state, storage }
}
const from = { from: 'bo', name: 'Bo' }

describe('messages waiting to be seen', () => {
  afterEach(() => vi.useRealTimers())

  it('stays open until a button is pressed, then shows the next', async () => {
    vi.useFakeTimers()
    const { letters, state } = await desk()
    letters.receive({ ...from, text: 'lunch?', sent: 1 })
    letters.receive({ ...from, text: 'now?', sent: 2 })
    vi.advanceTimersByTime(60_000)
    expect(state).toMatchObject({ open: 'lunch?', more: 1 })
    letters.pick('wave')
    expect(state).toMatchObject({ open: 'now?', more: 0, waves: 1 })
    letters.pick('reply')
    expect(state).toMatchObject({ open: '', replies: 1 })
    expect(vi.getTimerCount()).toBe(0)
  })

  it('keeps to the envelope at a bad moment and shows the letter after', async () => {
    vi.useFakeTimers()
    const { letters, state } = await desk()
    state.quiet = true
    letters.receive({ ...from, text: 'psst', sent: 1 })
    expect(state).toMatchObject({ open: '', envelope: true })
    state.quiet = false
    vi.advanceTimersByTime(2000)
    expect(state).toMatchObject({ open: 'psst', envelope: false })
    state.quiet = true // a call starts: the letter gets out of the way
    vi.advanceTimersByTime(2000)
    expect(state).toMatchObject({ open: '', envelope: true })
  })

  it('opens from the envelope when you click it', async () => {
    const { letters, state } = await desk()
    state.quiet = true
    letters.receive({ ...from, text: 'psst', sent: 1 })
    letters.openNow()
    expect(state.open).toBe('psst')
    letters.pick('ok')
    expect(state).toMatchObject({ open: '', envelope: false })
  })

  it('is still there after a restart', async () => {
    const storage = new MemoryStorage()
    const first = await desk(storage)
    first.letters.receive({ ...from, text: 'see you', sent: 1 })
    await new Promise((done) => setTimeout(done))
    expect(await storage.read(INBOX_KEY)).toBeDefined()
    const second = await desk(storage)
    second.letters.look()
    expect(second.state.open).toBe('see you')
    second.letters.clear()
    first.letters.clear()
  })
})
