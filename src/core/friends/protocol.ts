import { z } from 'zod'

/**
 * The Friends relay protocol (docs/FRIENDS.md). The relay only ever sees room ids, member ids and
 * `box`es: sealed (encrypted) payloads it cannot read. Everything here is shared by the app, the
 * Cloudflare Worker and the local relay, so it stays pure.
 */

/** At most this many ducks in one room (online or with a saved status). */
export const MAX_MEMBERS = 8
/** A sealed payload, base64url. Statuses and 80-character messages fit easily. */
export const MAX_BOX = 2048
/** Any one frame on the wire (the relay drops longer ones). */
export const MAX_FRAME = 4096
/** Frames one connection may send per minute before the relay closes it. */
export const MAX_FRAMES_PER_MINUTE = 40
/** "Got it" frames are counted apart: a full mailbox arrives at once. */
export const MAX_ACKS_PER_MINUTE = 120
/** A message waits for an absent friend this long, and only the newest this many. */
export const HELD_DAYS = 7
export const MAX_HELD = 50

/** Room and member ids: 128 random bits, base64url (22 characters). */
export const ID_PATTERN = /^[A-Za-z0-9_-]{22}$/
const Id = z.string().regex(ID_PATTERN)
/** Names one held message: when it was taken in, then random. */
const HeldId = z.string().regex(/^[0-9a-z-]{1,40}$/)
const Box = z
  .string()
  .min(1)
  .max(MAX_BOX)
  .regex(/^[A-Za-z0-9_-]+$/)

/** App → relay. */
export const ClientFrameSchema = z.discriminatedUnion('t', [
  /** My latest status: kept by the relay (sealed) so friends who connect later see it. */
  z.strictObject({ t: z.literal('status'), box: Box }),
  /** A wave or a message: passed on, and kept (sealed) only for friends who haven't got it. */
  z.strictObject({ t: z.literal('msg'), box: Box }),
  /** Leaving the room for good: the relay forgets my status and messages. */
  z.strictObject({ t: z.literal('leave') }),
  /** The message with this id arrived: stop keeping it. */
  z.strictObject({ t: z.literal('ack'), id: HeldId }),
])
export type ClientFrame = z.infer<typeof ClientFrameSchema>

/** Relay → app. */
export const RelayFrameSchema = z.discriminatedUnion('t', [
  z.strictObject({
    t: z.literal('hello'),
    members: z
      .array(z.strictObject({ from: Id, box: Box.optional(), online: z.boolean() }))
      .max(MAX_MEMBERS),
    /** This relay holds messages for absent friends. Only said to apps that asked (`ack=1`). */
    keeps: z.boolean().optional(),
  }),
  z.strictObject({ t: z.literal('status'), from: Id, box: Box }),
  /**
   * `id`: answer with `ack`. `held`: it waited here, so its sender may not be online. Both only
   * sent to apps that asked (1.2.8 would drop a frame with them).
   */
  z.strictObject({
    t: z.literal('msg'),
    from: Id,
    box: Box,
    id: HeldId.optional(),
    held: z.boolean().optional(),
  }),
  z.strictObject({ t: z.literal('online'), from: Id }),
  /** `left`: they left the room (forget them); else they only went offline. */
  z.strictObject({ t: z.literal('gone'), from: Id, left: z.boolean() }),
  /** The room already has MAX_MEMBERS ducks. */
  z.strictObject({ t: z.literal('full') }),
])
export type RelayFrame = z.infer<typeof RelayFrameSchema>

/** Parses one frame of JSON text, or undefined (too long, not JSON, not the schema). */
export function parseFrame<T>(schema: z.ZodType<T>, text: string): T | undefined {
  if (text.length > MAX_FRAME) return undefined
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return undefined
  }
  const parsed = schema.safeParse(raw)
  return parsed.success ? parsed.data : undefined
}

export const isId = (value: string): boolean => ID_PATTERN.test(value)
