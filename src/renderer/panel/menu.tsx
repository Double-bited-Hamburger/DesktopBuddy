import { useEffect, useState } from 'preact/hooks'
import type { Translator } from '../../core/i18n/i18n'
import { SpriteIcon } from './widgets'

export const SCREENS = [
  'home',
  'bag',
  'store',
  'quests',
  'journey',
  'play',
  'friends',
  'today',
  'stats',
  'settings',
  'more',
] as const
export type Screen = (typeof SCREENS)[number]

/** Each section's pixel icon. */
const ICON: Readonly<Record<Screen, string>> = {
  home: 'nest',
  bag: 'bag',
  store: 'market',
  quests: 'flag',
  journey: 'level',
  play: 'ball',
  friends: 'friends',
  today: 'timer',
  stats: 'steps',
  settings: 'feather',
  more: 'menu',
}

/** The bottom bar: the things used every day. Everything else is listed on More. */
const TABS = ['home', 'play', 'today', 'bag', 'more'] as const
/** What More lists, in order. */
const MORE = ['store', 'quests', 'journey', 'stats', 'friends', 'settings'] as const
type MoreScreen = (typeof MORE)[number]

/** How many duck facts there are in the dictionaries (`fact.1` … `fact.N`). */
export const FACT_COUNT = 14

/** Icons drawn in `ui/journey-icons` (same outline color as the menu icons). */
const JOURNEY_ICONS: ReadonlySet<string> = new Set(['level'])

/** The outline color of the menu icons, and what it becomes on the dark panel so it shows. */
const OUTLINE = '#2a1f2d'
const OUTLINE_DARK = '#f1e6d4'

/** A 12×12 menu icon, drawn 2× (its dark outline turns light on the dark panel). */
export function MenuIcon({
  name,
  dark,
  size = 24,
}: {
  name: string
  dark: boolean
  size?: number
}) {
  return (
    <SpriteIcon
      sprite={JOURNEY_ICONS.has(name) ? 'ui/journey-icons' : 'ui/menu-icons'}
      frame={name}
      size={size}
      swap={dark ? [OUTLINE, OUTLINE_DARK] : undefined}
    />
  )
}

/** Re-renders once when `at` (epoch ms) comes, so a "ready" dot shows up on time. */
export function useNow(at: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const wait = at - Date.now()
    if (wait <= 0) return
    // A timer only until the moment comes (setTimeout caps at ~24.8 days).
    const timer = setTimeout(() => setNow(Date.now()), Math.min(wait + 50, 2 ** 31 - 1))
    return () => clearTimeout(timer)
  }, [at])
  return now
}

/** What is waiting to be picked up: quests to claim, the free gift, Progress rewards. */
export interface Waiting {
  quests: number
  gift: boolean
  journey: number
}

/** The named tabs along the bottom. More carries a red dot when something waits behind it. */
export function TabBar({
  t,
  screen,
  waiting,
  dark,
  onGo,
}: {
  t: Translator
  screen: Screen
  waiting: Waiting
  dark: boolean
  onGo: (screen: Screen) => void
}) {
  const current = TABS.find((tab) => tab === screen) ?? 'more'
  const dot = waiting.quests > 0 || waiting.gift || waiting.journey > 0
  return (
    <nav class="tabbar" aria-label={t('nav.label')}>
      {TABS.map((tab) => (
        <button
          key={tab}
          type="button"
          aria-current={tab === current ? 'page' : undefined}
          onClick={() => onGo(tab)}
        >
          <MenuIcon name={ICON[tab]} dark={dark} />
          <span>{t(`nav.${tab}`)}</span>
          {tab === 'more' && dot && <span class="dot" />}
        </button>
      ))}
    </nav>
  )
}

/**
 * Every other section as a row that says what is in it, a red dot where something is waiting, and
 * a true duck fact that changes every day.
 */
export function More({
  t,
  waiting,
  fact,
  dark,
  onGo,
}: {
  t: Translator
  waiting: Waiting
  /** 1-based number of today's fact. */
  fact: number
  dark: boolean
  onGo: (screen: Screen) => void
}) {
  const note = (name: MoreScreen): string | undefined => {
    if (name === 'store' && waiting.gift) return t('store.freeReady')
    if (name === 'quests' && waiting.quests > 0) return t('menu.questsReady', { n: waiting.quests })
    if (name === 'journey' && waiting.journey > 0)
      return t('menu.questsReady', { n: waiting.journey })
    return undefined
  }
  return (
    <section class="more">
      {MORE.map((name) => (
        <button key={name} type="button" class="choice" onClick={() => onGo(name)}>
          <MenuIcon name={ICON[name]} dark={dark} />
          <span class="grow">
            <strong>{t(`nav.${name}`)}</strong>
            <span class="muted">{note(name) ?? t(`more.${name}`)}</span>
          </span>
          {note(name) && <span class="dot" />}
        </button>
      ))}
      <aside class="fact">
        <b>{t('menu.fact')}</b>
        <p>{t(`fact.${fact}`)}</p>
      </aside>
    </section>
  )
}
