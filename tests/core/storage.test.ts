import { describe, expect, it } from 'vitest'
import {
  applySettingsPatch,
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
} from '../../src/core/settings/settings'
import { assertValidStorageKey, MemoryStorage } from '../../src/core/storage/storage'

describe('MemoryStorage', () => {
  it('round-trips JSON values and reports missing keys as undefined', async () => {
    const storage = new MemoryStorage()
    expect(await storage.read('ledger')).toBeUndefined()
    await storage.write('ledger', { a: [1, 2, 3] })
    expect(await storage.read('ledger')).toEqual({ a: [1, 2, 3] })
  })

  it('does not hand out references into its own state', async () => {
    const storage = new MemoryStorage()
    const value = { n: 1 }
    await storage.write('k', value)
    value.n = 2
    expect(await storage.read('k')).toEqual({ n: 1 })
  })

  it('lists keys sorted and removes them', async () => {
    const storage = new MemoryStorage()
    await storage.write('b', 1)
    await storage.write('a', 1)
    expect(await storage.list()).toEqual(['a', 'b'])
    await storage.remove('a')
    expect(await storage.list()).toEqual(['b'])
  })

  it.each(['', '../x', 'Upper', 'a/b', '.hidden', 'a b'])('rejects the key %j', (key) => {
    expect(() => assertValidStorageKey(key)).toThrow(RangeError)
  })

  it.each(['settings', 'activity-2026-10-26', 'v1.save'])('accepts the key %j', (key) => {
    expect(() => assertValidStorageKey(key)).not.toThrow()
  })
})

describe('settings', () => {
  it('has sensible defaults', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      version: 1,
      scale: 3,
      language: 'en',
      volume: 0.5,
      muted: false,
      snow: true,
      taskbarSnow: true,
      carols: true,
      newYear: true,
      // Friends: off, no relay, no room; the song is never shared unless switched on.
      miniSpots: {},
      quietInCalls: true,
      playInvites: true,
      jokes: true,
      longAppReminder: true,
      friends: {
        enabled: false,
        relay: '',
        invite: '',
        member: '',
        share: {
          look: true,
          presence: true,
          focus: true,
          music: true,
          song: false,
          messages: true,
          seen: true,
        },
        muted: [],
        visitorSpot: null,
        together: true,
        keepMessages: true,
        outOfTheWay: false,
      },
      showPointsPill: false,
      theme: 'system',
      duck: { wander: true, naps: true, chatter: true, fidget: true },
      breaks: { enabled: false, workMinutes: 50, breakMinutes: 5 }, // the break buddy is opt-in
      updates: { autoCheck: false, asked: false, announced: '' }, // no network unless the user turns it on
      names: { duck: '', you: '' }, // no names until the user gives some
      welcomeBack: true,
      hungerTalk: true,
      friendDuck: false,
      friendLoadout: { skin: 'mint', hat: null, face: null },
      companions: [],
      weatherCity: '', // no weather (and no network) until the user types a city
      weatherAlerts: true, // only matters once a city is typed
      fullscreen: { video: 'lie', games: 'hide' }, // lie flat over videos, leave for games
      loadout: { skin: 'classic', hat: null, face: null, neck: null, back: null },
      tracking: { enabled: false, ignore: [], categories: {} }, // tracking is opt-in
      // 1.2.0: no note, empty presets, Auto-Dress off; nudges on; smart context opt-in.
      stickyNote: null,
      outfitPresets: [null, null, null, null, null],
      autoDress: { enabled: false, nightPreset: null, rainPreset: null },
      autoDressState: { mode: 'day', snapshot: null },
      careNudges: true,
      careNudgeMinutes: 45,
      appAwareProps: false,
      musicHeadbob: false,
      cursorCuriosity: true,
    })
  })

  it('loads defaults when nothing is saved', async () => {
    expect(await loadSettings(new MemoryStorage(), 0)).toEqual(DEFAULT_SETTINGS)
  })

  it('fills missing fields from defaults', async () => {
    const storage = new MemoryStorage()
    await storage.write('settings', { scale: 4, loadout: { hat: 'green-bucket-hat' } })
    const settings = await loadSettings(storage, 0)
    expect(settings.scale).toBe(4)
    expect(settings.language).toBe('en')
    expect(settings.loadout).toEqual({
      skin: 'classic',
      hat: 'green-bucket-hat',
      face: null,
      neck: null, // a 0.9 loadout: nothing on the neck
      back: null, // nor on the back (1.2.0)
    })
    // The friend duck dresses in mint until it's given something else.
    expect(settings.friendLoadout).toEqual({ skin: 'mint', hat: null, face: null })
  })

  it('falls back to defaults for invalid or unreadable data instead of throwing', async () => {
    const storage = new MemoryStorage()
    await storage.write('settings', { scale: 99 })
    expect(await loadSettings(storage, 0)).toEqual(DEFAULT_SETTINGS)

    const broken = {
      read: () => Promise.reject(new Error('disk on fire')),
      write: () => Promise.resolve(),
      remove: () => Promise.resolve(),
      list: () => Promise.resolve([]),
    }
    expect(await loadSettings(broken, 0)).toEqual(DEFAULT_SETTINGS)
  })

  it('copies a settings file it cannot use aside before the defaults are saved over it', async () => {
    const storage = new MemoryStorage()
    await storage.write('settings', { version: 1, scale: 99, names: { duck: 'Quackers' } })
    expect(await loadSettings(storage, 123)).toEqual(DEFAULT_SETTINGS)
    expect(await storage.read('settings-backup-123')).toEqual({
      version: 1,
      scale: 99,
      names: { duck: 'Quackers' },
    })
  })

  it('copies a torn (unparseable) settings file aside byte for byte', async () => {
    const storage = new MemoryStorage()
    const torn = '{"scale": 4, "names": {"duck": "Qu'
    storage.writeRaw('settings', torn)
    expect(await loadSettings(storage, 7)).toEqual(DEFAULT_SETTINGS)
    expect(storage.readRaw('settings-backup-7')).toBe(torn)
  })

  it('saves and reloads', async () => {
    const storage = new MemoryStorage()
    await saveSettings(storage, { ...DEFAULT_SETTINGS, language: 'it', volume: 0.2 })
    const settings = await loadSettings(storage, 0)
    expect(settings.language).toBe('it')
    expect(settings.volume).toBe(0.2)
  })

  it('refuses to save an invalid value', async () => {
    await expect(
      saveSettings(new MemoryStorage(), { ...DEFAULT_SETTINGS, scale: 0 }),
    ).rejects.toThrow()
  })
})

describe('applySettingsPatch', () => {
  it('names one name without touching the other, and refuses an unclean one', () => {
    const named = applySettingsPatch(DEFAULT_SETTINGS, { names: { duck: 'Quackers' } })
    expect(named?.names).toEqual({ duck: 'Quackers', you: '' })
    const both = applySettingsPatch(named ?? DEFAULT_SETTINGS, { names: { you: 'Ada' } })
    expect(both?.names).toEqual({ duck: 'Quackers', you: 'Ada' })
    expect(applySettingsPatch(DEFAULT_SETTINGS, { names: { you: ' Ada\n' } })).toBeUndefined()
    expect(applySettingsPatch(DEFAULT_SETTINGS, { names: { you: 'x'.repeat(21) } })).toBeUndefined()
    expect(applySettingsPatch(DEFAULT_SETTINGS, { welcomeBack: false })?.welcomeBack).toBe(false)
  })

  it('changes only what the patch names', () => {
    const next = applySettingsPatch(DEFAULT_SETTINGS, { volume: 0, duck: { naps: false } })
    expect(next?.volume).toBe(0)
    expect(next?.duck).toEqual({ wander: true, naps: false, chatter: true, fidget: true })
    expect(next?.scale).toBe(DEFAULT_SETTINGS.scale)
    expect(next?.loadout).toEqual(DEFAULT_SETTINGS.loadout)
  })

  it('turns the break buddy on without touching its timings', () => {
    const longer = applySettingsPatch(DEFAULT_SETTINGS, { breaks: { workMinutes: 60 } })
    const next = longer && applySettingsPatch(longer, { breaks: { enabled: true } })
    expect(next?.breaks).toEqual({ enabled: true, workMinutes: 60, breakMinutes: 5 })
  })

  it('keeps every setting the patch leaves out, not the defaults', () => {
    const mine = applySettingsPatch(DEFAULT_SETTINGS, {
      volume: 0.2,
      theme: 'dark',
      language: 'it',
      showPointsPill: true,
      scale: 4,
    })
    expect(mine).toBeDefined()
    const next = mine && applySettingsPatch(mine, { scale: 5 })
    expect(next).toEqual({ ...mine, scale: 5 })
  })

  it.each([
    ['an unknown field', { loadout: { hat: 'crown' } }],
    ['tracking (it has its own path)', { tracking: { enabled: true } }],
    ['a fractional scale', { scale: 2.5 }],
    ['a scale out of range', { scale: 9 }],
    ['an unknown language', { language: 'fr' }],
    ['a loud volume', { volume: 2 }],
    ['an unknown theme', { theme: 'pink' }],
    ['a non-boolean switch', { duck: { wander: 'yes' } }],
    ['an unknown duck switch', { duck: { fly: true } }],
    ['a break reminder every 5 minutes', { breaks: { workMinutes: 5 } }],
    ['an unknown break field', { breaks: { snooze: 1 } }],
    ['a non-boolean update switch', { updates: { autoCheck: 'daily' } }],
    ['not an object', 'scale=4'],
  ])('rejects %s', (_label, patch) => {
    expect(applySettingsPatch(DEFAULT_SETTINGS, patch)).toBeUndefined()
  })
})
