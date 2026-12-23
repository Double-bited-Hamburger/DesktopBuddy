import { describe, expect, it } from 'vitest'
import { cleanText, MESSAGE_MAX } from '../../src/core/friends/payload'
import { isSharedSnack, REACTIONS } from '../../src/core/friends/reactions'

describe('quick reactions', () => {
  it('arrive as they were sent', () => {
    for (const { emoji } of REACTIONS)
      expect(cleanText(`${emoji} x`, MESSAGE_MAX).startsWith(emoji[0] as string)).toBe(true)
  })

  it('knows a shared snack', () => {
    expect(isSharedSnack(cleanText('🍞 Snack?', MESSAGE_MAX))).toBe(true)
    expect(isSharedSnack('bread 🍞')).toBe(false)
    expect(isSharedSnack(undefined)).toBe(false)
  })
})
