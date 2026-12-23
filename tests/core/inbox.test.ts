import { describe, expect, it } from 'vitest'
import {
  dropFrom,
  EMPTY_INBOX,
  InboxSchema,
  MAX_UNREAD,
  markSeen,
  nextUnread,
  prune,
  readBy,
  receive,
  today,
  unread,
  wrote,
} from '../../src/core/friends/inbox'

const note = (text: string | undefined, sent: number, from = 'bo') => ({
  from,
  name: 'Bo',
  ...(text ? { text } : {}),
  sent,
  at: sent + 5,
})

describe('the inbox of friends’ messages', () => {
  it('keeps a message until it is seen, oldest first', () => {
    let inbox = receive(EMPTY_INBOX, note('lunch?', 1))
    inbox = receive(inbox, note('now?', 2))
    expect(unread(inbox)).toBe(2)
    expect(nextUnread(inbox)?.text).toBe('lunch?')
    inbox = markSeen(inbox, 'bo', 1)
    expect(nextUnread(inbox)?.text).toBe('now?')
    inbox = markSeen(inbox, 'bo', 2)
    expect(unread(inbox)).toBe(0)
    expect(nextUnread(inbox)).toBeUndefined()
  })

  it('takes the same message once', () => {
    const once = receive(EMPTY_INBOX, note('hi', 1))
    expect(receive(once, note('hi', 1))).toBe(once)
  })

  it('keeps one unread wave per friend', () => {
    let inbox = receive(EMPTY_INBOX, note(undefined, 1))
    inbox = receive(inbox, note(undefined, 2))
    inbox = receive(inbox, note(undefined, 3, 'cy'))
    expect(unread(inbox)).toBe(2)
    expect(nextUnread(inbox)?.sent).toBe(2)
  })

  it('never holds more than the cap', () => {
    let inbox = EMPTY_INBOX
    for (let i = 0; i < MAX_UNREAD + 5; i++) inbox = receive(inbox, note(`m${i}`, i))
    expect(unread(inbox)).toBe(MAX_UNREAD)
    expect(nextUnread(inbox)?.text).toBe('m5')
  })

  it('forgets read messages of an earlier day, never unread ones', () => {
    let inbox = receive(EMPTY_INBOX, note('old read', 100))
    inbox = receive(inbox, note('old unread', 200))
    inbox = markSeen(inbox, 'bo', 100)
    inbox = receive(inbox, note('today', 2000))
    inbox = markSeen(inbox, 'bo', 2000)
    expect(prune(inbox, 1000).letters.map((l) => l.text)).toEqual(['old unread', 'today'])
  })

  it('drops what a muted friend left unread', () => {
    let inbox = receive(EMPTY_INBOX, note('a', 1))
    inbox = receive(inbox, note('b', 2, 'cy'))
    expect(dropFrom(inbox, 'bo').letters.map((l) => l.from)).toEqual(['cy'])
  })

  it('remembers what you sent and who read it', () => {
    let inbox = wrote(EMPTY_INBOX, { sent: 10, text: 'tea?', delivered: true })
    inbox = readBy(inbox, 10, 'Bo')
    expect(readBy(inbox, 10, 'Bo')).toBe(inbox)
    expect(readBy(inbox, 99, 'Bo')).toBe(inbox)
    expect(inbox.outbox[0]?.seenBy).toEqual(['Bo'])
    expect(prune(inbox, 11).outbox).toEqual([])
  })

  it('lists today’s messages both ways in order', () => {
    let inbox = receive(EMPTY_INBOX, note('hi', 100)) // arrives at 105
    inbox = wrote(inbox, { sent: 110, text: 'hey', delivered: false })
    inbox = wrote(inbox, { sent: 20, text: 'yesterday', delivered: true })
    expect(today(inbox, 50).map((l) => [l.mine, l.text])).toEqual([
      [false, 'hi'],
      [true, 'hey'],
    ])
  })

  it('round-trips through its schema', () => {
    const inbox = receive(EMPTY_INBOX, note('hi', 1))
    expect(InboxSchema.parse(JSON.parse(JSON.stringify(inbox)))).toEqual(inbox)
  })
})
