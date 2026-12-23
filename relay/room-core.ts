import type { ClientFrame, RelayFrame } from '../src/core/friends/protocol'
import {
  ClientFrameSchema,
  HELD_DAYS,
  MAX_ACKS_PER_MINUTE,
  MAX_FRAMES_PER_MINUTE,
  MAX_HELD,
  MAX_MEMBERS,
  parseFrame,
} from '../src/core/friends/protocol'

/**
 * One friend group's room: the whole relay logic, shared by the Cloudflare Durable Object
 * (worker.ts) and the local relay (local.ts). It never reads a box: it keeps each member's last
 * sealed status, holds sealed messages for members who haven't got them (`HELD_DAYS` at most),
 * and passes frames on. Sockets and storage are injected, so it is tested in Node.
 */

/** A connected app. */
export interface Peer {
  readonly member: string
  /** It confirms what it gets (`ack=1` in its address: 1.3 and later). */
  readonly acks: boolean
  send(text: string): void
  close(code: number, reason: string): void
}

/** A sealed message waiting for one member. */
export interface Held {
  readonly from: string
  readonly box: string
  /** When the relay took it in (epoch ms). */
  readonly at: number
}

/** Each member's last sealed status and mail (Durable Object storage, or a Map locally). */
export interface RoomStore {
  list(): Promise<ReadonlyMap<string, string>>
  put(member: string, box: string): Promise<void>
  delete(member: string): Promise<void>
  /** What waits for `member`, by id. Ids sort by age. */
  held(member: string): Promise<ReadonlyMap<string, Held>>
  hold(member: string, id: string, held: Held): Promise<void>
  drop(member: string, id: string): Promise<void>
}

/** Close codes the app understands. */
export const CLOSE_FULL = 4001
export const CLOSE_RATE = 4002
export const CLOSE_REPLACED = 4003

const send = (peer: Peer, frame: RelayFrame) => {
  try {
    peer.send(JSON.stringify(frame))
  } catch {
    // A socket that just closed: its close event cleans up.
  }
}

export class RoomCore {
  private readonly store: RoomStore
  private readonly peers: () => readonly Peer[]
  private readonly now: () => number
  /** Frames per connection in the current minute (lost on hibernation, which is fine). */
  private readonly rate = new WeakMap<Peer, { minute: number; count: number; acks: number }>()
  private serial = 0

  constructor(store: RoomStore, peers: () => readonly Peer[], now: () => number = Date.now) {
    this.store = store
    this.peers = peers
    this.now = now
  }

  private others(peer: Peer): Peer[] {
    return this.peers().filter((p) => p !== peer)
  }

  /** A new connection (already in `peers()`). False: refused and closed (the room is full). */
  async join(peer: Peer): Promise<boolean> {
    const saved = await this.store.list()
    // The same member connecting again (a second window, a reconnect): the old socket goes.
    for (const old of this.others(peer))
      if (old.member === peer.member) old.close(CLOSE_REPLACED, 'replaced')
    const online = new Set(
      this.peers()
        .filter((p) => p !== peer)
        .map((p) => p.member),
    )
    const members = new Set([...saved.keys(), ...online])
    if (!members.has(peer.member) && members.size >= MAX_MEMBERS) {
      send(peer, { t: 'full' })
      peer.close(CLOSE_FULL, 'full')
      return false
    }
    send(peer, {
      t: 'hello',
      members: [...members]
        .filter((member) => member !== peer.member)
        .map((member) => {
          const box = saved.get(member)
          return box === undefined
            ? { from: member, online: online.has(member) }
            : { from: member, box, online: online.has(member) }
        }),
      // 1.2.8 refuses a hello with anything new in it, so only those who asked hear this.
      ...(peer.acks ? { keeps: true } : {}),
    })
    if (!online.has(peer.member))
      for (const other of this.others(peer)) send(other, { t: 'online', from: peer.member })
    await this.deliver(peer, online)
    for (const member of members) if (member !== peer.member) await this.sweep(member)
    return true
  }

  /** What waited for this member, oldest first. */
  private async deliver(peer: Peer, online: ReadonlySet<string>): Promise<void> {
    const waiting = await this.store.held(peer.member)
    const away = new Set<string>()
    for (const [id, { from, box, at }] of waiting) {
      if (this.expired(at)) {
        await this.store.drop(peer.member, id)
      } else if (peer.acks) {
        send(peer, { t: 'msg', from, box, id, held: true })
      } else {
        // An older app: the plain frame, once. It takes it as news that the sender is online.
        send(peer, { t: 'msg', from, box })
        if (!online.has(from)) away.add(from)
        await this.store.drop(peer.member, id)
      }
    }
    for (const from of away) send(peer, { t: 'gone', from, left: false })
  }

  /** Drops what has waited too long for `member`. */
  private async sweep(member: string): Promise<void> {
    for (const [id, { at }] of await this.store.held(member))
      if (this.expired(at)) await this.store.drop(member, id)
  }

  private expired(at: number): boolean {
    return this.now() - at > HELD_DAYS * 86_400_000
  }

  /** Keeps a message for `member` and returns its id, making room among the older ones. */
  private async keep(member: string, from: string, box: string): Promise<string> {
    const at = this.now()
    this.serial = (this.serial + 1) % 1000
    const random = Math.floor(Math.random() * 1e6).toString(36)
    const id = `${at.toString(36).padStart(9, '0')}-${String(this.serial).padStart(3, '0')}-${random}`
    await this.store.hold(member, id, { from, box, at })
    const all = [...(await this.store.held(member))]
    let extra = all.length - MAX_HELD
    for (const [old, held] of all)
      if (extra > 0 || this.expired(held.at)) {
        await this.store.drop(member, old)
        extra--
      }
    return id
  }

  /**
   * A message for everyone else: sent now to whoever is connected, kept for those who aren't, and
   * kept until confirmed for apps that confirm (their socket may be dead without anyone knowing,
   * after sleep).
   */
  private async pass(sender: Peer, box: string): Promise<void> {
    const connected = this.others(sender)
    const members = new Set([
      ...(await this.store.list()).keys(),
      ...connected.map((p) => p.member),
    ])
    members.delete(sender.member)
    for (const member of members) {
      const peers = connected.filter((p) => p.member === member)
      const older = peers.filter((p) => !p.acks)
      for (const peer of older) send(peer, { t: 'msg', from: sender.member, box })
      if (older.length > 0) continue
      const id = await this.keep(member, sender.member, box)
      for (const peer of peers) send(peer, { t: 'msg', from: sender.member, box, id })
    }
  }

  private async forget(member: string): Promise<void> {
    const others = [...(await this.store.list()).keys()].filter((m) => m !== member)
    await this.store.delete(member)
    for (const id of (await this.store.held(member)).keys()) await this.store.drop(member, id)
    for (const other of others)
      for (const [id, held] of await this.store.held(other))
        if (held.from === member) await this.store.drop(other, id)
  }

  /** One frame from a peer. Anything invalid is dropped; too many frames closes the socket. */
  async message(peer: Peer, text: string): Promise<void> {
    const minute = Math.floor(this.now() / 60_000)
    const rate = this.rate.get(peer)
    const frame: ClientFrame | undefined = parseFrame(ClientFrameSchema, text)
    const seen = rate?.minute === minute ? rate : { minute, count: 0, acks: 0 }
    const count = seen.count + (frame?.t === 'ack' ? 0 : 1)
    const acks = seen.acks + (frame?.t === 'ack' ? 1 : 0)
    this.rate.set(peer, { minute, count, acks })
    if (count > MAX_FRAMES_PER_MINUTE || acks > MAX_ACKS_PER_MINUTE) {
      peer.close(CLOSE_RATE, 'slow down')
      return
    }
    if (!frame) return
    if (frame.t === 'status') {
      await this.store.put(peer.member, frame.box)
      for (const other of this.others(peer))
        send(other, { t: 'status', from: peer.member, box: frame.box })
    } else if (frame.t === 'msg') {
      await this.pass(peer, frame.box)
    } else if (frame.t === 'ack') {
      await this.store.drop(peer.member, frame.id)
    } else {
      await this.forget(peer.member)
      for (const other of this.others(peer))
        send(other, { t: 'gone', from: peer.member, left: true })
      peer.close(1000, 'left')
    }
  }

  /** A socket closed (already gone from `peers()`). */
  closed(peer: Peer): void {
    if (this.peers().some((p) => p.member === peer.member)) return // it reconnected meanwhile
    for (const other of this.peers()) send(other, { t: 'gone', from: peer.member, left: false })
  }
}
