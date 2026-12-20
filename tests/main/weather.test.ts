import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WeatherKind } from '../../src/core/care/weather'
import { WEATHER_KEY } from '../../src/core/care/weather'

const fetched: string[] = []
vi.mock('electron', () => ({
  app: { isPackaged: true },
  net: {
    fetch: (url: string) => {
      fetched.push(url)
      return Promise.reject(new Error('offline'))
    },
  },
}))
const { WeatherService } = await import('../../src/main/weather')

const NOW = new Date(2026, 11, 19, 15, 30).getTime()
const MINUTE = 60_000

/** A service whose last answer was saved `age` ms ago, as after a restart. */
function setup(age: number, onKind: (kind: WeatherKind | undefined) => void) {
  const save = {
    version: 1,
    city: 'Testville',
    place: { name: 'Testville', latitude: 1, longitude: 2 },
    kind: 'rain',
    at: NOW - age,
  }
  return new WeatherService({
    storage: {
      read: async (key: string) => (key === WEATHER_KEY ? save : undefined),
      write: async () => undefined,
    } as unknown as ConstructorParameters<typeof WeatherService>[0]['storage'],
    city: () => 'Testville',
    language: () => 'en',
    onKind,
    onAlert: () => false,
  })
}

describe('WeatherService after a restart', () => {
  beforeEach(() => {
    fetched.length = 0
    vi.useFakeTimers({ now: NOW })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the saved weather and asks again once it is an hour old', async () => {
    const kinds: (WeatherKind | undefined)[] = []
    const weather = setup(20 * MINUTE, (kind) => kinds.push(kind))
    await weather.start()
    expect(kinds).toEqual(['rain'])
    await vi.advanceTimersByTimeAsync(39 * MINUTE)
    expect(fetched).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(2 * MINUTE)
    expect(fetched).toHaveLength(1)
    weather.stop()
  })

  // Up to 1.2.7 an error in the listener at startup ended the hourly checks for the session.
  it('keeps checking every hour even when telling the duck fails', async () => {
    const weather = setup(20 * MINUTE, () => {
      throw new ReferenceError('not ready yet')
    })
    await weather.start().catch(() => undefined)
    await vi.advanceTimersByTimeAsync(41 * MINUTE)
    expect(fetched).toHaveLength(1)
    weather.stop()
  })
})
