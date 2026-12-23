import { describe, expect, it } from 'vitest'
import en from '../../assets/i18n/en.json'
import itDictionary from '../../assets/i18n/it.json'
import { QUEST_EVENTS } from '../../src/core/economy/quests'

describe('quest words', () => {
  // The Quests screen shows both under each quest: what to do, and how to do it.
  it.each([
    ['en', en],
    ['it', itDictionary],
  ])('has a name and a how-to line for every quest (%s)', (_language, dictionary) => {
    const words: Record<string, string> = dictionary
    const missing = QUEST_EVENTS.flatMap((event) =>
      [`quest.${event}`, `questHow.${event}`].filter((key) => !words[key]),
    )
    expect(missing).toEqual([])
  })
})
