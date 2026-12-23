import { render } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import en from '../../../assets/i18n/en.json'
import it from '../../../assets/i18n/it.json'
import { dailyPick } from '../../core/care/day'
import type { Slot } from '../../core/catalog/catalog'
import type { Translator } from '../../core/i18n/i18n'
import { createTranslator } from '../../core/i18n/i18n'
import type { Theme } from '../../core/settings/settings'
import type { Loadout, ProgressionView, SettingsView, StoreView } from '../../shared/ipc'
import { Bag } from './bag'
import { Friends } from './friends'
import { Home } from './home'
import { Journey } from './journey'
import type { Screen, Waiting } from './menu'
import { FACT_COUNT, MenuIcon, More, SCREENS, TabBar, useNow } from './menu'
import { Play } from './play'
import { Quests } from './quests'
import { Settings } from './settings'
import { Stats } from './stats'
import { Store } from './store'
import { Today } from './today'

const dictionaries = { en, it }

/** A screen name from main (the URL hash or `onGo`), if it is one. */
const screenOf = (name: string): Screen | undefined =>
  SCREENS.find((s) => s === (name === 'friends-reply' ? 'friends' : name))

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)')

/** Colors the panel: `system` follows the OS light/dark setting, also when it changes. */
function useTheme(theme: Theme): boolean {
  const [dark, setDark] = useState(false)
  useEffect(() => {
    const apply = () => {
      const isDark = theme === 'dark' || (theme === 'system' && darkQuery.matches)
      document.documentElement.dataset.theme = isDark ? 'dark' : 'light'
      setDark(isDark)
    }
    apply()
    if (theme !== 'system') return
    darkQuery.addEventListener('change', apply)
    return () => darkQuery.removeEventListener('change', apply)
  }, [theme])
  return dark
}

/** How many Journey rewards wait for a Claim (the red dot). */
function journeyReady(view: ProgressionView): number {
  return (
    view.levels.filter((l) => l.reached && !l.claimed).length +
    view.achievements.filter((a) => a.done && !a.claimed).length +
    view.sets.filter((s) => s.complete && !s.claimed).length +
    view.stamps.claimable +
    view.eggs.list.filter((e) => e.ready).length +
    (view.earlyBird.eligible && !view.earlyBird.claimed ? 1 : 0)
  )
}

function App() {
  const [t, setT] = useState<Translator>(() => createTranslator('en', dictionaries))
  const [pinned, setPinned] = useState(false)
  const [loadout, setLoadout] = useState<Loadout | undefined>()
  const [points, setPoints] = useState<number | undefined>()
  const [language, setLanguage] = useState('en')
  // Main may open the panel on a screen (the duck menu's Hold a Note… opens Play).
  const [screen, setScreen] = useState<Screen>(() => screenOf(location.hash.slice(1)) ?? 'home')
  // Counts up each time main opens Friends to write back: the message box takes the focus.
  const [replying, setReplying] = useState(() => (location.hash === '#friends-reply' ? 1 : 0))
  const [store, setStore] = useState<StoreView | undefined>()
  const [theme, setTheme] = useState<Theme>('system')
  const [progression, setProgression] = useState<ProgressionView | undefined>()
  const dark = useTheme(theme)
  const giftAt = store?.freeGift.readyAt
  const now = useNow(giftAt ?? 0)

  useEffect(() => {
    window.buddy.getConfig().then((config) => {
      setT(() => createTranslator(config.language, dictionaries))
      setLanguage(config.language)
      setTheme(config.theme)
      setLoadout(config.loadout)
      setPoints((shown) => shown ?? config.points)
    })
    window.buddy.panel
      .store()
      .then((view) => setStore((shown) => shown ?? view))
      .catch((error) => console.error('Store failed', error))
    const offStore = window.buddy.panel.onStore(setStore)
    const offPoints = window.buddy.onPoints(({ balance }) => setPoints(balance))
    window.buddy.panel
      .progression()
      .then((view) => setProgression((shown) => shown ?? view))
      .catch((error) => console.error('Progression failed', error))
    const offProgression = window.buddy.panel.onProgression(setProgression)
    const offGo = window.buddy.panel.onGo((name) => {
      const next = screenOf(name)
      if (next) setScreen(next)
      if (name === 'friends-reply') setReplying((n) => n + 1)
    })
    return () => {
      offGo()
      offStore()
      offPoints()
      offProgression()
    }
  }, [])

  // Esc closes the panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') window.buddy.panel.close()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const togglePin = () => {
    const next = !pinned
    setPinned(next)
    window.buddy.panel.setPinned(next)
  }

  const equip = (slot: Slot, id: string | null) => {
    window.buddy.panel
      .equip(slot, id)
      .then(setLoadout)
      .catch((error) => console.error('Equip failed', error))
  }
  /** A mini from the Store: "let it out" (main checks it is owned and there is room). */
  const letFriendOut = (id: string) =>
    window.buddy.panel
      .companions()
      .then((view) => {
        if (!view.out.includes(id)) return window.buddy.panel.toggleCompanion(id)
      })
      .catch((error) => console.error('Friend failed', error))

  /** Language and theme apply to the whole panel as soon as Settings saves them. */
  const settingsChanged = (view: SettingsView) => {
    if (view.language !== language) {
      setT(() => createTranslator(view.language, dictionaries))
      setLanguage(view.language)
    }
    setTheme(view.theme)
  }

  const waiting: Waiting = {
    quests: (store?.quests ?? []).filter((q) => !q.claimed && q.count >= q.target).length,
    gift: giftAt !== undefined && giftAt <= now,
    journey: progression ? journeyReady(progression) : 0,
  }

  return (
    <main class="panel">
      <header>
        <h1>{t(`nav.${screen}`)}</h1>
        {points !== undefined && (
          <button
            type="button"
            class="points"
            title={t('points.shop')}
            onClick={() => setScreen('store')}
          >
            {t('points.balance', { n: points.toLocaleString(language) })}
          </button>
        )}
        <button
          type="button"
          class="icon-button"
          aria-pressed={pinned}
          aria-label={t('panel.pin')}
          title={t(pinned ? 'panel.unpin' : 'panel.pin')}
          onClick={togglePin}
        >
          <MenuIcon name="pin" dark={dark} />
        </button>
        <button
          type="button"
          class="close"
          aria-label={t('panel.close')}
          title={t('panel.close')}
          onClick={() => window.buddy.panel.close()}
        >
          ×
        </button>
      </header>
      {/* Keyed by screen, so each one starts scrolled to its top. */}
      <div class="screen" key={screen}>
        {screen !== 'home' && screen !== 'more' && <p class="screen-help">{t(`help.${screen}`)}</p>}
        {loadout && screen === 'home' && (
          <Home
            t={t}
            language={language}
            loadout={loadout}
            store={store}
            waiting={waiting}
            dark={dark}
            onGo={setScreen}
          />
        )}
        {loadout && store && screen === 'bag' && (
          <Bag
            t={t}
            loadout={loadout}
            owned={new Set(store.owned)}
            onEquip={equip}
            onWorn={setLoadout}
          />
        )}
        {loadout && store && screen === 'store' && (
          <Store
            t={t}
            view={store}
            points={points ?? 0}
            loadout={loadout}
            onWear={(item) =>
              item.slot === 'friend' ? letFriendOut(item.id) : equip(item.slot, item.id)
            }
          />
        )}
        {store && screen === 'quests' && <Quests t={t} quests={store.quests} onGo={setScreen} />}
        {screen === 'journey' && <Journey t={t} language={language} />}
        {screen === 'play' && <Play t={t} dark={dark} />}
        {screen === 'friends' && <Friends t={t} replying={replying} />}
        {screen === 'today' && <Today t={t} />}
        {screen === 'stats' && <Stats t={t} language={language} onGo={setScreen} />}
        {screen === 'settings' && <Settings t={t} onChange={settingsChanged} />}
        {screen === 'more' && (
          <More
            t={t}
            waiting={waiting}
            fact={dailyPick(new Date(), FACT_COUNT)}
            dark={dark}
            onGo={setScreen}
          />
        )}
      </div>
      <TabBar t={t} screen={screen} waiting={waiting} dark={dark} onGo={setScreen} />
    </main>
  )
}

render(<App />, document.getElementById('app') as HTMLElement)
