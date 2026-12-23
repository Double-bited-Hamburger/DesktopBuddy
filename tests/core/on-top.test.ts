import { describe, expect, it } from 'vitest'
import type { WindowLook } from '../../src/core/care/on-top'
import { isCovered, RAISE_AGAIN_MS, RAISE_TRIES, RaiseGuard } from '../../src/core/care/on-top'

const taskbar: WindowLook = { visible: true, topmost: true, cloaked: false }
const hidden: WindowLook = { visible: false, topmost: false, cloaked: false }
const cloaked: WindowLook = { visible: true, topmost: false, cloaked: true }
const browser: WindowLook = { visible: true, topmost: false, cloaked: false }

describe('isCovered', () => {
  it('is fine below other always-on-top windows and things nobody sees', () => {
    expect(isCovered([])).toBe(false)
    expect(isCovered([hidden, cloaked, taskbar])).toBe(false)
  })

  it('is stuck when an ordinary window is in front', () => {
    expect(isCovered([taskbar, hidden, browser])).toBe(true)
  })

  it('stops looking at the first ordinary window', () => {
    let looked = 0
    const above = function* () {
      for (const w of [browser, taskbar, taskbar]) {
        looked++
        yield w
      }
    }
    expect(isCovered(above())).toBe(true)
    expect(looked).toBe(1)
  })
})

describe('RaiseGuard', () => {
  it('raises only while covered', () => {
    const guard = new RaiseGuard()
    expect(guard.shouldRaise(false, 0)).toBe(false)
    expect(guard.shouldRaise(true, 2000)).toBe(true)
    expect(guard.shouldRaise(false, 4000)).toBe(false)
  })

  it('tries a few times, then only now and then, until it works', () => {
    const guard = new RaiseGuard()
    const last = RAISE_TRIES * 2000
    for (let at = 2000; at <= last; at += 2000) expect(guard.shouldRaise(true, at)).toBe(true)
    expect(guard.shouldRaise(true, last + 2000)).toBe(false)
    expect(guard.shouldRaise(true, last + RAISE_AGAIN_MS)).toBe(true)
    expect(guard.shouldRaise(true, last + RAISE_AGAIN_MS + 2000)).toBe(false)
    expect(guard.shouldRaise(false, last + RAISE_AGAIN_MS + 4000)).toBe(false)
    expect(guard.shouldRaise(true, last + RAISE_AGAIN_MS + 6000)).toBe(true)
  })
})
