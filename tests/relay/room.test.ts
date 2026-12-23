import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startLocalRelay } from '../../relay/local'
import type { Held, Peer, RoomStore } from '../../relay/room-core'
import { CLOSE_FULL, CLOSE_RATE, RoomCore } from '../../relay/room-core'
import type { RelayFrame } from '../../src/core/friends/protocol'
import {
  HELD_DAYS,
  MAX_FRAMES_PER_MINUTE,
  MAX_HELD,
  MAX_MEMBERS,
} from '../../src/core/friends/protocol'

const id = (n: number) => `member${String(n).padStart(16, '0')}`

class FakePeer implements Peer {
  readonly got: RelayFrame[] = []
  closedWith: number | undefined
  readonly member: string
  readonly acks: boolean
  constructor(member: string, acks = false) {
    this.member = member
    this.acks = acks
  }
  /** The messages it got. */
  get mail() {
    return this.got.filter((f) => f.t === 'msg')
  }
  send(text: string) {
    this.got.push(JSON.parse(text))
  }
  close(code: number) {
    this.closedWith = code
  }
}

function room(now = () => 0) {
  const saved = new Map<string, string>()
  const mail = new Map<string, Map<string, Held>>()
  const held = (m: string) => new Map([...(mail.get(m) ?? [])].sort())
  const store: RoomStore = {
    held: async (m) => held(m),
    hold: async (m, id, value) => {
      mail.set(m, (mail.get(m) ?? new Map()).set(id, value))
    },
    drop: async (m, id) => {
      mail.get(m)?.delete(id)
    },
    list: async () => saved,
    put: async (m, b) => {
      saved.set(m, b)
    },
    delete: async (m) => {
      saved.delete(m)
    },
  }
  const peers: FakePeer[] = []
  const core = new RoomCore(store, () => peers.filter((p) => p.closedWith === undefined), now)
  const connect = async (member: string, acks = false) => {
    const peer = new FakePeer(member, acks)
    peers.push(peer)
    await core.join(peer)
    return peer
  }
  const disconnect = (peer: FakePeer) => {
    peer.closedWith = 1000
    core.closed(peer)
  }
  /** A member who has been in the room (their status is kept) and went offline. */
  const absent = async (member: string) => {
    const peer = await connect(member)
    await core.message(peer, JSON.stringify({ t: 'status', box: 'SSSS' }))
    disconnect(peer)
  }
  const msg = (from: FakePeer, box = 'BBBB') =>
    core.message(from, JSON.stringify({ t: 'msg', box }))
  return { core, saved, held, connect, disconnect, absent, msg }
}

describe('RoomCore', () => {
  it('says hello with the others, and passes statuses and messages on', async () => {
    const r = room()
    const a = await r.connect(id(1))
    expect(a.got).toEqual([{ t: 'hello', members: [] }])
    const b = await r.connect(id(2))
    expect(a.got.at(-1)).toEqual({ t: 'online', from: id(2) })
    expect(b.got[0]).toEqual({ t: 'hello', members: [{ from: id(1), online: true }] })

    await r.core.message(a, JSON.stringify({ t: 'status', box: 'AAAA' }))
    expect(b.got.at(-1)).toEqual({ t: 'status', from: id(1), box: 'AAAA' })
    await r.core.message(b, JSON.stringify({ t: 'msg', box: 'BBBB' }))
    expect(a.got.at(-1)).toEqual({ t: 'msg', from: id(2), box: 'BBBB' })
    expect(r.held(id(1)).size).toBe(0) // an older app got it: nothing kept
  })

  it('keeps the last status for friends who come later, and says who went offline', async () => {
    const r = room()
    const a = await r.connect(id(1))
    await r.core.message(a, JSON.stringify({ t: 'status', box: 'AAAA' }))
    r.disconnect(a)
    const b = await r.connect(id(2))
    expect(b.got[0]).toEqual({
      t: 'hello',
      members: [{ from: id(1), box: 'AAAA', online: false }],
    })
    const c = await r.connect(id(3))
    r.disconnect(c)
    expect(b.got.at(-1)).toEqual({ t: 'gone', from: id(3), left: false })
  })

  it('forgets a member who leaves', async () => {
    const r = room()
    const a = await r.connect(id(1))
    const b = await r.connect(id(2))
    await r.core.message(a, JSON.stringify({ t: 'status', box: 'AAAA' }))
    await r.core.message(a, JSON.stringify({ t: 'leave' }))
    expect(r.saved.has(id(1))).toBe(false)
    expect(b.got.at(-1)).toEqual({ t: 'gone', from: id(1), left: true })
  })

  it('drops invalid frames without passing them on', async () => {
    const r = room()
    const a = await r.connect(id(1))
    const b = await r.connect(id(2))
    const before = b.got.length
    for (const text of [
      'nope',
      '{}',
      '{"t":"status","box":"<script>"}',
      '{"t":"msg","box":"A","x":1}',
    ])
      await r.core.message(a, text)
    await r.core.message(a, JSON.stringify({ t: 'status', box: 'A'.repeat(5000) }))
    expect(b.got.length).toBe(before)
  })

  it(`holds at most ${MAX_MEMBERS} ducks`, async () => {
    const r = room()
    for (let n = 1; n <= MAX_MEMBERS; n++) await r.connect(id(n))
    const extra = await r.connect(id(99))
    expect(extra.got).toEqual([{ t: 'full' }])
    expect(extra.closedWith).toBe(CLOSE_FULL)
    // A member already in the room can always come back.
    const again = await r.connect(id(1))
    expect(again.got[0]?.t).toBe('hello')
  })

  it('closes a connection that floods', async () => {
    const r = room()
    const a = await r.connect(id(1))
    for (let n = 0; n <= MAX_FRAMES_PER_MINUTE; n++)
      await r.core.message(a, JSON.stringify({ t: 'msg', box: 'AAAA' }))
    expect(a.closedWith).toBe(CLOSE_RATE)
  })
})

describe('messages for friends who are not there', () => {
  it('waits, arrives once, and stops being kept when confirmed', async () => {
    const r = room()
    await r.absent(id(2))
    const a = await r.connect(id(1), true)
    expect(a.got[0]).toMatchObject({ t: 'hello', keeps: true })
    await r.msg(a)
    const b = await r.connect(id(2), true)
    const got = b.mail[0]
    expect(got).toMatchObject({ t: 'msg', from: id(1), box: 'BBBB', held: true })
    await r.core.message(b, JSON.stringify({ t: 'ack', id: got?.t === 'msg' ? got.id : '' }))
    expect(r.held(id(2)).size).toBe(0)
    r.disconnect(b)
    expect((await r.connect(id(2), true)).mail).toEqual([])
  })

  it('looks to an older app like any message, with its sender still offline', async () => {
    const r = room()
    await r.absent(id(2))
    const a = await r.connect(id(1), true)
    await r.msg(a)
    r.disconnect(a)
    const b = await r.connect(id(2))
    expect(b.got[0]).not.toHaveProperty('keeps')
    expect(b.got.slice(1)).toEqual([
      { t: 'msg', from: id(1), box: 'BBBB' },
      { t: 'gone', from: id(1), left: false },
    ])
    expect(r.held(id(2)).size).toBe(0)
  })

  it('keeps what a dead connection never confirmed', async () => {
    const r = room()
    const a = await r.connect(id(1), true)
    const asleep = await r.connect(id(2), true)
    await r.msg(a)
    expect(asleep.mail).toHaveLength(1) // sent, but nobody will ever say so
    const awake = await r.connect(id(2), true)
    expect(awake.mail[0]).toMatchObject({ box: 'BBBB', held: true })
  })

  it('keeps a week, and only the newest', async () => {
    let now = 0
    const r = room(() => now)
    await r.absent(id(2))
    const a = await r.connect(id(1), true)
    for (let n = 0; n < MAX_HELD + 3; n++) {
      now += 61_000 // under the flood limit
      await r.msg(a, `m${n}`)
    }
    expect(r.held(id(2)).size).toBe(MAX_HELD)
    expect([...r.held(id(2)).values()][0]?.box).toBe('m3')
    now += HELD_DAYS * 86_400_000 + 1
    await r.connect(id(3)) // anyone connecting clears what is too old
    expect(r.held(id(2)).size).toBe(0)
    expect((await r.connect(id(2), true)).mail).toEqual([])
    expect(r.held(id(2)).size).toBe(0)
  })

  it('forgets the mail of someone who leaves, both ways', async () => {
    const r = room()
    await r.absent(id(2))
    const a = await r.connect(id(1), true)
    await r.core.message(a, JSON.stringify({ t: 'status', box: 'AAAA' }))
    await r.msg(a)
    await r.core.message(a, JSON.stringify({ t: 'leave' }))
    expect(r.held(id(2)).size).toBe(0)
  })

  it('does not count confirmations as flooding', async () => {
    const r = room()
    const a = await r.connect(id(1), true)
    for (let n = 0; n < MAX_HELD; n++)
      await r.core.message(a, JSON.stringify({ t: 'ack', id: 'x' }))
    expect(a.closedWith).toBeUndefined()
  })
})

describe('local relay over real WebSockets', () => {
  let url = ''
  let server: ReturnType<typeof startLocalRelay>
  beforeAll(async () => {
    server = startLocalRelay(0)
    await new Promise((r) => server.once('listening', r))
    url = `ws://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  afterAll(() => {
    server.close()
  })

  const open = (room: string, member: string) =>
    new Promise<{ socket: WebSocket; frames: RelayFrame[] }>((resolve, reject) => {
      const socket = new WebSocket(`${url}/room/${room}?member=${member}`)
      const frames: RelayFrame[] = []
      socket.onmessage = (e) => frames.push(JSON.parse(String(e.data)))
      socket.onopen = () => resolve({ socket, frames })
      socket.onerror = reject
    })
  const until = async (check: () => boolean) => {
    for (let i = 0; i < 100 && !check(); i++) await new Promise((r) => setTimeout(r, 10))
    expect(check()).toBe(true)
  }

  it('relays a status between two apps', async () => {
    const roomId = 'roomroomroomroomroom01'
    const a = await open(roomId, id(1))
    const b = await open(roomId, id(2))
    await until(() => a.frames.some((f) => f.t === 'online'))
    a.socket.send(JSON.stringify({ t: 'status', box: 'c2VhbGVk' }))
    await until(() => b.frames.some((f) => f.t === 'status'))
    expect(b.frames.find((f) => f.t === 'status')).toEqual({
      t: 'status',
      from: id(1),
      box: 'c2VhbGVk',
    })
    b.socket.close()
    await until(() => a.frames.some((f) => f.t === 'gone'))
    a.socket.close()
  })

  it('refuses a bad room id', async () => {
    await expect(open('bad', id(1))).rejects.toBeDefined()
  })
})
