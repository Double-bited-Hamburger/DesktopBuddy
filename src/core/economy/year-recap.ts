import type { LedgerEntry } from './ledger'
import { localDayKey } from './ledger'

/**
 * "Your year with the duck" (New Year update): a little card on Home from 26 December to
 * 7 January, worked out from the points history the app already keeps. Nothing new is saved or
 * sent anywhere; a player with no history that year just doesn't see the card.
 */
export interface YearRecap {
  readonly year: number
  /** Days with anything in the history (a pet, a snack, a quest…). */
  readonly days: number
  /** Points earned (spending and duplicate refunds left out). */
  readonly points: number
  /** Pets, fish caught and quests done that paid points. */
  readonly pets: number
  readonly fish: number
  readonly quests: number
  /** The play that earned the most points, if any. */
  readonly favourite: string | undefined
}

/** Sources that are play with the duck (a favourite pastime), not rewards or time. */
const PLAY = new Set([
  'pet',
  'click',
  'snack',
  'ball',
  'bounce',
  'bubble',
  'flower',
  'fishing',
  'laser',
])

/** Which year's card shows `now`: this year from 26 December, last year until 7 January. */
export function recapYear(now: Date): number | undefined {
  const month = now.getMonth()
  const day = now.getDate()
  if (month === 11 && day >= 26) return now.getFullYear()
  if (month === 0 && day <= 7) return now.getFullYear() - 1
  return undefined
}

export function yearRecap(entries: readonly LedgerEntry[], year: number): YearRecap | undefined {
  const days = new Set<number>()
  const byPlay = new Map<string, number>()
  let points = 0
  let pets = 0
  let fish = 0
  let quests = 0
  for (const entry of entries) {
    if (new Date(entry.ts).getFullYear() !== year) continue
    days.add(localDayKey(entry.ts))
    if (entry.delta <= 0 || entry.source.endsWith('refund')) continue
    points += entry.delta
    if (entry.source === 'pet') pets++
    else if (entry.source === 'fishing') fish++
    else if (entry.source === 'quest') quests++
    if (PLAY.has(entry.source))
      byPlay.set(entry.source, (byPlay.get(entry.source) ?? 0) + entry.delta)
  }
  if (days.size === 0) return undefined
  let favourite: string | undefined
  let best = 0
  for (const [source, total] of byPlay) {
    if (total > best) {
      best = total
      favourite = source
    }
  }
  return { year, days: days.size, points, pets, fish, quests, favourite }
}
