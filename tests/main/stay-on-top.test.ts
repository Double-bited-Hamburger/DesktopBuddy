import { describe, expect, it, vi } from 'vitest'

vi.mock('../../src/main/log', () => ({ logError: () => undefined, logInfo: () => undefined }))
vi.mock('koffi', () => ({ default: {} }))
const { StayOnTop } = await import('../../src/main/stay-on-top')

/** A window known by one byte. Windows took its place away, so Electron says "not on top". */
const fake = (id: number, visible = true) => ({
  isVisible: () => visible,
  isAlwaysOnTop: () => false,
  getNativeWindowHandle: () => Buffer.from([id]),
})

function setup(windows: ReturnType<typeof fake>[], covered: number[]) {
  const raised: number[] = []
  const api = {
    covered: (h: Buffer) => covered.includes(h[0] ?? -1),
    raise: (h: Buffer) => void raised.push(h[0] ?? -1),
  }
  return { raised, stay: new StayOnTop(api, () => windows) }
}

describe('StayOnTop', () => {
  it('leaves everything alone while the duck is in front', () => {
    const { raised, stay } = setup([fake(1), fake(2)], [])
    stay.check(0)
    expect(raised).toEqual([])
  })

  it('raises every window, oldest first, so the newest ends up in front as before', () => {
    const { raised, stay } = setup([fake(3), fake(2), fake(1)], [1])
    stay.check(0)
    expect(raised).toEqual([1, 2, 3])
  })

  it('ignores hidden windows', () => {
    const { raised, stay } = setup([fake(3, false), fake(1)], [3])
    stay.check(0)
    expect(raised).toEqual([])
  })
})
