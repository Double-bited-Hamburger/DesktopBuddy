import { z } from 'zod'
import { MESSAGE_MAX } from './payload'

/**
 * Friends' messages and waves until you have seen them (docs/FRIENDS.md), saved as `inbox`: a
 * message never disappears unread. Read ones stay until the day ends.
 */

export const INBOX_KEY = 'inbox'
/** A flood can't grow the file forever: past this many unread, the oldest go. */
export const MAX_UNREAD = 100
const MAX_LETTERS = 300

const LetterSchema = z.object({
  /** The sender's member id and name as it arrived. */
  from: z.string().max(40),
  name: z.string().max(40),
  /** A wave has no text. */
  text: z
    .string()
    .max(MESSAGE_MAX * 4)
    .optional(),
  /** The sender's clock (it names the message), and ours when it arrived. */
  sent: z.number().int().nonnegative(),
  at: z.number().int().nonnegative(),
  seen: z.boolean().default(false),
})
export type Letter = z.infer<typeof LetterSchema>

/** What you sent today, and who read it. */
const SentSchema = z.object({
  /** When you wrote it (it names the message). */
  sent: z.number().int().nonnegative(),
  /** A wave has no text. */
  text: z
    .string()
    .max(MESSAGE_MAX * 4)
    .optional(),
  /** False when nobody in the group was connected: it reached no one. */
  delivered: z.boolean(),
  /** Someone was offline and the relay keeps it for them. */
  later: z.boolean().optional(),
  seenBy: z.array(z.string().max(40)).max(8).default([]),
})
export type Sent = z.infer<typeof SentSchema>

export const InboxSchema = z.object({
  version: z.literal(1),
  letters: z.array(LetterSchema).max(MAX_LETTERS),
  outbox: z.array(SentSchema).max(MAX_LETTERS).default([]),
})
export type Inbox = z.infer<typeof InboxSchema>

export const EMPTY_INBOX: Inbox = { version: 1, letters: [], outbox: [] }

const same = (letter: Letter, from: string, sent: number) =>
  letter.from === from && letter.sent === sent

export function receive(inbox: Inbox, arrived: Omit<Letter, 'seen'>): Inbox {
  if (inbox.letters.some((l) => same(l, arrived.from, arrived.sent))) return inbox
  // Five waves in a row are one "Bo waved".
  let letters = arrived.text
    ? inbox.letters
    : inbox.letters.filter((l) => l.seen || l.text || l.from !== arrived.from)
  letters = [...letters, { ...arrived, seen: false }]
  let over = letters.filter((l) => !l.seen).length - MAX_UNREAD
  if (over > 0) letters = letters.filter((l) => l.seen || over-- <= 0)
  return { ...inbox, letters: letters.slice(-MAX_LETTERS) }
}

export const unread = (inbox: Inbox): number => inbox.letters.filter((l) => !l.seen).length

/** The one to show: the oldest still unread. */
export const nextUnread = (inbox: Inbox): Letter | undefined => inbox.letters.find((l) => !l.seen)

export function markSeen(inbox: Inbox, from: string, sent: number): Inbox {
  return {
    ...inbox,
    letters: inbox.letters.map((l) => (same(l, from, sent) ? { ...l, seen: true } : l)),
  }
}

export function wrote(inbox: Inbox, sent: Omit<Sent, 'seenBy'>): Inbox {
  return { ...inbox, outbox: [...inbox.outbox, { ...sent, seenBy: [] }].slice(-MAX_LETTERS) }
}

/** A friend says they read what you sent at `of`. */
export function readBy(inbox: Inbox, of: number, name: string): Inbox {
  const found = inbox.outbox.find((s) => s.sent === of)
  if (!found || found.seenBy.includes(name) || found.seenBy.length >= 8) return inbox
  const next = { ...found, delivered: true, seenBy: [...found.seenBy, name] }
  return { ...inbox, outbox: inbox.outbox.map((s) => (s === found ? next : s)) }
}

/** One line of today's messages, yours or a friend's. */
export type Line =
  | ({ readonly mine: true } & Sent)
  | { readonly mine: false; readonly name: string; readonly text?: string; readonly sent: number }

/** Today's last messages both ways, oldest first (by when they were written or arrived). */
export function today(inbox: Inbox, dayStart: number, most = 20): readonly Line[] {
  const theirs = inbox.letters
    .filter((l) => l.at >= dayStart)
    .map((l) => ({
      time: l.at,
      line: {
        mine: false as const,
        name: l.name,
        ...(l.text ? { text: l.text } : {}),
        sent: l.at,
      },
    }))
  const mine = inbox.outbox
    .filter((s) => s.sent >= dayStart)
    .map((s) => ({ time: s.sent, line: { mine: true as const, ...s } }))
  return [...theirs, ...mine]
    .sort((a, b) => a.time - b.time)
    .slice(-most)
    .map((entry) => entry.line)
}

/** Forgets what was read or sent before `dayStart`. */
export function prune(inbox: Inbox, dayStart: number): Inbox {
  const letters = inbox.letters.filter((l) => !l.seen || l.at >= dayStart)
  const outbox = inbox.outbox.filter((s) => s.sent >= dayStart)
  const same = letters.length === inbox.letters.length && outbox.length === inbox.outbox.length
  return same ? inbox : { version: 1, letters, outbox }
}

/** A friend was muted: what they left unread goes. */
export function dropFrom(inbox: Inbox, from: string): Inbox {
  const letters = inbox.letters.filter((l) => l.seen || l.from !== from)
  return letters.length === inbox.letters.length ? inbox : { ...inbox, letters }
}
