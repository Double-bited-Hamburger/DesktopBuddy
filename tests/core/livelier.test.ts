import { describe, expect, it } from 'vitest'
import {
  appStretch,
  Initiative,
  JOKES,
  LONG_APP_MIN,
  stretchDue,
} from '../../src/core/care/livelier'

const MIN = 60_000
const half = () => 0.5
const both = { invite: true, joke: true }

describe('what the duck starts by itself', () => {
  it('never right at the start, and one thing at a time', () => {
    const duck = new Initiative(0, half)
    expect(duck.due(5 * MIN, both)).toBeUndefined()
    expect(duck.due(45 * MIN, both)).toBe('joke')
    duck.did('joke', 45 * MIN)
    expect(duck.due(55 * MIN, both)).toBeUndefined() // too soon after the joke
    expect(duck.due(70 * MIN, both)).toBe('invite')
  })

  it('keeps to its switches', () => {
    const duck = new Initiative(0, half)
    expect(duck.due(500 * MIN, { invite: false, joke: false })).toBeUndefined()
    expect(duck.due(500 * MIN, { invite: false, joke: true })).toBe('joke')
  })

  it('takes "later" for an answer', () => {
    const duck = new Initiative(0, half)
    duck.did('invite', 60 * MIN)
    duck.later(60 * MIN)
    expect(duck.due(200 * MIN, { invite: true, joke: false })).toBeUndefined()
    expect(duck.due(301 * MIN, { invite: true, joke: false })).toBe('invite')
  })

  it('picks a joke that exists', () => {
    expect(new Initiative(0, () => 0.999).joke()).toBe(JOKES - 1)
  })
})

describe('a long stretch in one app', () => {
  const run = (from: number, to: number, app = 'code', active = true) =>
    Array.from({ length: to - from + 1 }, (_, i) => ({ minute: from + i, app, active }))

  it('counts it across short detours', () => {
    const day = [...run(0, 50), ...run(51, 54, 'chrome'), ...run(55, 100)]
    expect(appStretch(day, 100)).toEqual({ app: 'code', minutes: 101 })
  })

  it('starts over after a real break', () => {
    const day = [...run(0, 50), ...run(51, 60, 'code', false), ...run(61, 70)]
    expect(appStretch(day, 70)).toEqual({ app: 'code', minutes: 10 })
  })

  it('says nothing when you are not in it now', () => {
    expect(appStretch(run(0, 100), 200)).toBeUndefined()
    expect(appStretch([], 0)).toBeUndefined()
  })

  it('reminds once, then not for an hour', () => {
    const stretch = { app: 'code', minutes: LONG_APP_MIN }
    expect(stretchDue(stretch, undefined, 0)).toBe(true)
    expect(stretchDue(stretch, 0, 30 * MIN)).toBe(false)
    expect(stretchDue(stretch, 0, 60 * MIN)).toBe(true)
    expect(stretchDue({ app: 'code', minutes: 10 }, undefined, 0)).toBe(false)
  })
})
