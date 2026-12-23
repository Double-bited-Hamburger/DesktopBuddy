/**
 * Quick reactions (docs/FRIENDS.md): one click sends a short ordinary message, so friends on any
 * version get it.
 */
export const REACTIONS = [
  { id: 'heart', emoji: '❤️' },
  { id: 'coffee', emoji: '☕' },
  { id: 'snack', emoji: '🍞' },
  { id: 'laugh', emoji: '😂' },
] as const
export type ReactionId = (typeof REACTIONS)[number]['id']

/** "🍞 Snack?" and friends: what a message starting with bread does to two ducks side by side. */
export const isSharedSnack = (text: string | undefined): boolean => text?.startsWith('🍞') === true
