import { loadSave } from '../core/economy/save'
import type { Inbox } from '../core/friends/inbox'
import {
  dropFrom,
  EMPTY_INBOX,
  INBOX_KEY,
  InboxSchema,
  type Letter,
  type Line,
  markSeen,
  nextUnread,
  prune,
  readBy,
  receive,
  type Sent,
  today,
  unread,
  wrote,
} from '../core/friends/inbox'
import type { StorageAdapter } from '../core/storage/storage'
import { logError } from './log'

/** How often it looks again while a message waits (a fullscreen app, a call). */
const LOOK_MS = 2000

export type LetterChoice = 'wave' | 'reply' | 'ok'

export interface LetterDeskDeps {
  readonly storage: StorageAdapter
  /** Nothing may pop up right now (fullscreen, call, focus…): only the envelope. */
  readonly quiet: () => boolean
  /** Shows this letter on screen (`more`: others still waiting behind it). */
  readonly show: (letter: Letter, more: number) => void
  readonly hide: () => void
  /** The envelope on your duck. */
  readonly envelope: (on: boolean) => void
  readonly wave: () => void
  readonly reply: () => void
  readonly seen?: (letter: Letter) => void
  /** What is kept changed (the Friends screen lists today's). */
  readonly changed?: () => void
  readonly now?: () => number
}

/**
 * Friends' messages wait here until clicked (docs/FRIENDS.md). The letter shows at a good moment;
 * otherwise an envelope sits on your duck. A timer runs only while something is unread.
 */
export class LetterDesk {
  private readonly deps: LetterDeskDeps
  private inbox: Inbox
  private open: Letter | undefined
  /** How many the open card says are waiting behind it. */
  private more = 0
  /** The envelope was clicked: show the letter even if it is a quiet moment for popping up. */
  private asked = false
  private timer: ReturnType<typeof setInterval> | undefined
  private saving: Promise<void> = Promise.resolve()

  private constructor(deps: LetterDeskDeps, inbox: Inbox) {
    this.deps = deps
    this.inbox = inbox
  }

  private get now(): number {
    return (this.deps.now ?? Date.now)()
  }

  static async load(deps: LetterDeskDeps): Promise<LetterDesk> {
    const now = (deps.now ?? Date.now)()
    const saved = await loadSave(deps.storage, INBOX_KEY, InboxSchema, now)
    return new LetterDesk(deps, saved ?? EMPTY_INBOX)
  }

  get waiting(): number {
    return unread(this.inbox)
  }

  private get dayStart(): number {
    return new Date(this.now).setHours(0, 0, 0, 0)
  }

  receive(letter: Omit<Letter, 'seen' | 'at'>): void {
    this.change(receive(prune(this.inbox, this.dayStart), { ...letter, at: this.now }))
    this.look()
  }

  /** You sent something (`delivered`: someone was connected to get it). */
  wrote(sent: Omit<Sent, 'seenBy'>): void {
    this.change(wrote(prune(this.inbox, this.dayStart), sent))
  }

  /** A friend read what you sent at `of`. */
  readBy(of: number, name: string): void {
    this.change(readBy(this.inbox, of, name))
  }

  today(): readonly Line[] {
    return today(this.inbox, this.dayStart)
  }

  /** Shows the letter or the envelope, whichever the moment allows. */
  look(): void {
    const next = nextUnread(this.inbox)
    if (!next) {
      this.close()
      this.deps.envelope(false)
      clearInterval(this.timer)
      this.timer = undefined
      this.asked = false
      return
    }
    this.timer ??= setInterval(() => this.look(), LOOK_MS)
    if (this.deps.quiet() && !this.asked) {
      this.close()
      this.deps.envelope(true)
      return
    }
    this.deps.envelope(false)
    const more = this.waiting - 1
    if (this.open !== next || this.more !== more) {
      this.open = next
      this.more = more
      this.deps.show(next, more)
    }
  }

  /** The envelope was clicked. */
  openNow(): void {
    this.asked = true
    this.open = undefined
    this.look()
  }

  /** The letter's window went away without an answer (a crash): show it again. */
  closed(): void {
    this.open = undefined
  }

  /** A button on the open letter. */
  pick(choice: LetterChoice): void {
    const letter = this.open
    if (!letter) return
    this.open = undefined
    this.change(markSeen(this.inbox, letter.from, letter.sent))
    this.deps.seen?.(letter)
    if (choice === 'wave') this.deps.wave()
    if (choice === 'reply') this.deps.reply()
    if (!nextUnread(this.inbox)) this.deps.hide()
    this.look()
  }

  /** A friend was muted. */
  drop(from: string): void {
    this.change(dropFrom(this.inbox, from))
    this.look()
  }

  /** Out of the group, or everything erased: nothing is left waiting. */
  clear(): void {
    this.change(EMPTY_INBOX)
    this.look()
  }

  private close(): void {
    if (!this.open) return
    this.open = undefined
    this.deps.hide()
  }

  private change(next: Inbox): void {
    if (next === this.inbox) return
    this.inbox = next
    this.saving = this.saving
      .then(() => this.deps.storage.write(INBOX_KEY, next))
      .catch((error) => logError('Could not save the messages', error))
    this.deps.changed?.()
  }
}
