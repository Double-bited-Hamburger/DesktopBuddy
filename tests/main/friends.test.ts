import type { AddressInfo, Socket } from 'node:net'
import { connect, createServer } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startLocalRelay } from '../../relay/local'
import type { FriendsSettings } from '../../src/core/settings/settings'
import { FriendsSettingsSchema } from '../../src/core/settings/settings'
import type { LocalStatus } from '../../src/main/friends'
import { FriendsService } from '../../src/main/friends'
import { relayUrl } from '../../src/main/relay-url'
import type { FriendsView, FriendView } from '../../src/shared/ipc'

let relay = ''
let server: ReturnType<typeof startLocalRelay>
beforeAll(async () => {
  server = startLocalRelay(0)
  await new Promise((r) => server.once('listening', r))
  relay = `ws://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterAll(() => {
  server.close()
})

function app(
  name: string,
  local: Partial<LocalStatus> = {},
  extra: { relay?: string; pingMs?: number; pongMs?: number } = {},
) {
  let settings: FriendsSettings = FriendsSettingsSchema.parse({ relay: extra.relay ?? relay })
  const status: LocalStatus = {
    name,
    look: { skin: 'classic', hat: null, face: null, neck: null, back: null },
    here: true,
    focusing: false,
    song: undefined,
    ...local,
  }
  const views: FriendsView[] = []
  const messages: { from: FriendView; text: string | undefined; sent: number }[] = []
  const mine: { sent: number; delivered: boolean }[] = []
  const read: { of: number; name: string }[] = []
  const service = new FriendsService({
    pingMs: extra.pingMs,
    pongMs: extra.pongMs,
    sent: (s) => mine.push(s),
    seenBy: (of, who) => read.push({ of, name: who }),
    settings: () => settings,
    save: async (next) => {
      settings = next
    },
    local: () => status,
    changed: (view) => views.push(view),
    message: (from, text, sent) => messages.push({ from, text, sent }),
    visit: () => undefined,
  })
  return { service, views, messages, mine, read, status, settings: () => settings }
}

const until = async (check: () => boolean, what: string) => {
  for (let i = 0; i < 200 && !check(); i++) await new Promise((r) => setTimeout(r, 10))
  if (!check()) throw new Error(`timed out: ${what}`)
}

describe('relayUrl', () => {
  it('takes wss anywhere and ws only on this PC', () => {
    expect(relayUrl('wss://relay.example.workers.dev/')).toBe('wss://relay.example.workers.dev')
    expect(relayUrl('https://relay.example.workers.dev')).toBe('wss://relay.example.workers.dev')
    expect(relayUrl('ws://127.0.0.1:8787')).toBe('ws://127.0.0.1:8787')
    expect(relayUrl('ws://example.com')).toBeUndefined()
    expect(relayUrl('wss://user:pw@example.com')).toBeUndefined()
    expect(relayUrl('not a url')).toBeUndefined()
  })
})

describe('FriendsService through the local relay', () => {
  it('is off with no network until enabled', async () => {
    const a = app('Ada')
    expect(a.service.view().connection).toBe('off')
    await a.service.act({ do: 'create' })
    expect(a.service.view().connection).toBe('off')
  })

  it('two ducks see each other, statuses, music and messages', async () => {
    const a = app('Ada', { song: 'Band - Tune' })
    const b = app('Bo', { focusing: true })
    await a.service.act({ do: 'enable', on: true })
    await a.service.act({ do: 'create' })
    const code = a.settings().invite
    expect(code).toMatch(/^DUCK-/)
    await until(() => a.service.view().connection === 'online', 'a online')

    await b.service.act({ do: 'enable', on: true })
    expect((await b.service.act({ do: 'join', code: 'DUCK-nope' })).ok).toBe(false)
    await b.service.act({ do: 'join', code: code.toLowerCase() })
    await until(() => b.service.view().friends[0]?.name === 'Ada', 'b sees Ada')
    await until(() => a.service.view().friends[0]?.name === 'Bo', 'a sees Bo')

    const ada = b.service.view().friends[0]
    expect(ada?.presence).toBe('here')
    expect(ada?.music).toEqual({}) // listening, but the song switch is off by default
    expect(a.service.view().friends[0]?.focusing).toBe(true)

    await a.service.act({ do: 'share', share: { song: true } })
    await until(
      () => b.service.view().friends[0]?.music?.song === 'Band - Tune',
      'song after switching it on',
    )

    expect((await b.service.act({ do: 'send', text: '  hi\nAda  ' })).ok).toBe(true)
    await until(() => a.messages.length === 1, 'message')
    expect(a.messages[0]?.text).toBe('hi Ada')
    expect(a.messages[0]?.from.name).toBe('Bo')

    // Muted: kept as the last message, not shown.
    const bo = a.service.view().friends[0]?.member ?? ''
    await a.service.act({ do: 'mute', member: bo, on: true })
    await b.service.act({ do: 'wave' })
    await until(() => a.service.view().friends[0]?.lastMessage?.wave === true, 'wave')
    expect(a.messages).toHaveLength(1)

    // Leaving: the other side forgets them.
    await b.service.act({ do: 'leave' })
    await until(() => a.service.view().friends.length === 0, 'b left')
    expect(b.settings().invite).toBe('')
    a.service.stop()
    b.service.stop()
  })

  it('tells the sender a message was read, unless switched off', async () => {
    const a = app('Ada')
    const b = app('Bo')
    await a.service.act({ do: 'enable', on: true })
    await a.service.act({ do: 'create' })
    await until(() => a.service.view().connection === 'online', 'a online')
    // Alone in the group: nobody gets it, and it says so.
    await a.service.act({ do: 'send', text: 'anyone?' })
    expect(a.mine.at(-1)?.delivered).toBe(false)

    await b.service.act({ do: 'enable', on: true })
    await b.service.act({ do: 'join', code: a.settings().invite })
    await until(() => a.service.view().friends[0]?.name === 'Bo', 'a sees Bo')
    await a.service.act({ do: 'send', text: 'lunch?' })
    expect(a.mine.at(-1)?.delivered).toBe(true)
    await until(() => b.messages.length === 1, 'message')
    const got = b.messages[0]
    b.service.sendSeen(got?.from.member ?? '', got?.sent ?? 0)
    await until(() => a.read.length === 1, 'seen')
    expect(a.read[0]).toEqual({ of: a.mine.at(-1)?.sent, name: 'Bo' })

    await b.service.act({ do: 'share', share: { seen: false } })
    b.service.sendSeen(got?.from.member ?? '', got?.sent ?? 0)
    await b.service.act({ do: 'wave' })
    await until(() => a.messages.length === 1, 'wave after')
    expect(a.read).toHaveLength(1)
    a.service.stop()
    b.service.stop()
  })

  it('keeps a message for a friend who is offline', async () => {
    const a = app('Ada')
    const b = app('Bo')
    await a.service.act({ do: 'enable', on: true })
    await a.service.act({ do: 'create' })
    await b.service.act({ do: 'enable', on: true })
    await b.service.act({ do: 'join', code: a.settings().invite })
    await until(() => a.service.view().friends[0]?.name === 'Bo', 'a sees Bo')
    b.service.stop()
    await until(() => a.service.view().friends[0]?.presence === 'offline', 'Bo gone')
    await a.service.act({ do: 'send', text: 'see you tomorrow' })
    expect(a.mine.at(-1)).toMatchObject({ delivered: false, later: true })

    b.service.sync()
    await until(() => b.messages.length === 1, 'the message that waited')
    expect(b.messages[0]?.text).toBe('see you tomorrow')
    // Confirmed: it doesn't come again.
    b.service.stop()
    b.service.sync()
    await until(() => b.service.view().connection === 'online', 'back')
    await new Promise((r) => setTimeout(r, 100))
    expect(b.messages).toHaveLength(1)
    a.service.stop()
    b.service.stop()
  })

  it('notices a connection that went silent and connects again', async () => {
    // A go-between that can swallow everything, like a socket left over from before sleep.
    const port = Number(new URL(relay.replace('ws:', 'http:')).port)
    let swallow = false
    let opened = 0
    const sockets: Socket[] = []
    const proxy = createServer((client) => {
      opened++
      const upstream = connect(port, '127.0.0.1')
      const pass = (from: Socket, to: Socket) => {
        let dead = false
        from.on('data', (chunk) => {
          dead ||= swallow // once silent, this connection stays silent
          if (!dead) to.write(chunk)
        })
        from.on('error', () => undefined)
        from.on('close', () => to.destroy())
      }
      pass(client, upstream)
      pass(upstream, client)
      sockets.push(client, upstream)
    })
    await new Promise<void>((r) => proxy.listen(0, '127.0.0.1', r))
    const through = `ws://127.0.0.1:${(proxy.address() as AddressInfo).port}`
    const a = app('Ada', {}, { relay: through, pingMs: 50, pongMs: 40 })
    await a.service.act({ do: 'enable', on: true })
    await a.service.act({ do: 'create' })
    await until(() => a.service.view().connection === 'online', 'online')
    await new Promise((r) => setTimeout(r, 200)) // answered pings: it stays
    expect(opened).toBe(1)
    swallow = true
    await until(() => a.service.view().connection !== 'online', 'noticed')
    swallow = false
    a.service.wake() // the PC woke up: no waiting out the retry
    await until(() => a.service.view().connection === 'online', 'back')
    expect(opened).toBeGreaterThan(1)
    a.service.stop()
    for (const socket of sockets) socket.destroy()
    proxy.close()
  })

  it('shares nothing switched off', async () => {
    const a = app('Ada', { song: 'Band - Tune', focusing: true })
    const b = app('Bo')
    await a.service.act({
      do: 'share',
      share: { look: false, presence: false, focus: false, music: false },
    })
    await a.service.act({ do: 'enable', on: true })
    await a.service.act({ do: 'create' })
    await b.service.act({ do: 'enable', on: true })
    await b.service.act({ do: 'join', code: a.settings().invite })
    await until(() => b.service.view().friends[0]?.name === 'Ada', 'b sees Ada')
    const ada = b.service.view().friends[0]
    expect(ada?.look).toBeUndefined()
    expect(ada?.presence).toBe('unknown')
    expect(ada?.focusing).toBe(false)
    expect(ada?.music).toBeUndefined()
    a.service.stop()
    b.service.stop()
  })
})
