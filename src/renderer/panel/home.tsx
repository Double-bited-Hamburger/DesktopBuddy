import type { ComponentChildren } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import type { DayForecast } from '../../core/care/forecast'
import type { Translator } from '../../core/i18n/i18n'
import type { Loadout, SettingsView, StoreView, WeatherView } from '../../shared/ipc'
import { FoodPicker } from './feed'
import { FriendsCard } from './friends-card'
import { HomePoints, useDashboard } from './home-points'
import type { Screen, Waiting } from './menu'
import { MenuIcon } from './menu'
import { wait } from './store'
import { DuckPreview, SpriteIcon } from './widgets'
import { YearRecapCard } from './year-recap'

interface HomeProps {
  t: Translator
  language: string
  loadout: Loadout
  /** Quests and the free gift. */
  store: StoreView | undefined
  waiting: Waiting
  dark: boolean
  /** Opens another screen (a button, a card, or Settings to type a city). */
  onGo(screen: Screen): void
}

/** "Not now" on the breaks card is remembered here, so it is never asked again. */
const BREAKS_ASKED = 'home.breaks-asked'

/** "Mon", "lun", or "Today" for the first day. */
function dayName(t: Translator, language: string, day: DayForecast, i: number): string {
  if (i === 0) return t('home.today')
  return new Date(`${day.date}T12:00`).toLocaleDateString(language, { weekday: 'short' })
}

/** Today's weather and what comes next: the rain alert line, or that it stays dry. */
function NowLine({
  t,
  language,
  weather,
}: {
  t: Translator
  language: string
  weather: WeatherView
}) {
  if (weather.state === 'checking') return <p class="muted">{t('settings.weather.checking')}</p>
  if (weather.state === 'notFound') return <p class="muted">{t('settings.weather.notFound')}</p>
  if (!weather.kind) return <p class="muted">{t('settings.weather.offline')}</p>
  const next = weather.next
  const raining = weather.raining
  const kind = raining?.snow ? 'snow' : 'rain'
  const soon = raining
    ? raining.stopsAt
      ? t(`home.stops.${kind}`, {
          time: new Date(raining.stopsAt).toLocaleTimeString(language, {
            hour: '2-digit',
            minute: '2-digit',
          }),
        })
      : t(`home.stops.${kind}.later`)
    : next
      ? t(`home.next.${next.snow ? 'snow' : 'rain'}${next.inHours === 1 ? '.one' : ''}`, {
          n: next.inHours,
        })
      : t('home.next.none')
  return (
    <div class="home-now">
      <SpriteIcon sprite="ui/weather" frame={weather.kind} size={36} />
      <div>
        <strong>
          {weather.place ?? weather.city}: {t(`weather.${weather.kind}`)}
        </strong>
        <p class="muted">{soon}</p>
      </div>
    </div>
  )
}

/** Something waiting, or offered: what it is, and the one button that acts on it. */
function Card({
  title,
  sub,
  children,
}: {
  title: string
  sub: string
  children: ComponentChildren
}) {
  return (
    <div class="card home-card">
      <div class="grow">
        <strong>{title}</strong>
        <span class="muted">{sub}</span>
      </div>
      {children}
    </div>
  )
}

/**
 * Home: the duck and its mood, the three things to do with it (feed, play, focus), only what is
 * waiting right now, today's points folded away, and the weather (opt-in: without a city there is
 * a short card pointing at Settings instead, and nothing is sent anywhere).
 */
/** Which pond the duck stands by: night on the dark panel, snowy from December to February. */
function pond(dark: boolean, now: Date): string {
  if (dark) return 'pond-night'
  return [11, 0, 1].includes(now.getMonth()) ? 'pond-winter' : 'pond-day'
}

export function Home({ t, language, loadout, store, waiting, dark, onGo }: HomeProps) {
  const dashboard = useDashboard()
  const [view, setView] = useState<SettingsView | undefined>()
  const [feeding, setFeeding] = useState(false)
  const [breaksAsked, setBreaksAsked] = useState(() => localStorage.getItem(BREAKS_ASKED) !== null)
  /** Turned on from the card just now: said once where the card was. */
  const [justOn, setJustOn] = useState(false)
  useEffect(() => {
    window.buddy.panel.settings
      .get()
      .then(setView)
      .catch((error) => console.error('Home failed', error))
  }, [])

  const answeredBreaks = () => {
    localStorage.setItem(BREAKS_ASKED, '1')
    setBreaksAsked(true)
  }
  const turnOnBreaks = () => {
    answeredBreaks()
    window.buddy.panel.settings
      .set({ breaks: { enabled: true } })
      .then((saved) => {
        setView(saved)
        setJustOn(true)
      })
      .catch((error) => console.error('Breaks failed', error))
  }

  const weather = view?.weather
  const days = weather?.days ?? []
  const actions = [
    { id: 'feed', icon: 'bread', go: () => setFeeding(!feeding) },
    { id: 'play', icon: 'ball', go: () => onGo('play') },
    { id: 'focus', icon: 'timer', go: () => onGo('today') },
  ]
  return (
    <section class="home">
      <div class="home-duck">
        <div class="pond">
          <SpriteIcon
            sprite={`scenes/${pond(dark, new Date())}`}
            frame="pond"
            size={318}
            height={144}
          />
          <DuckPreview loadout={loadout} class="big" />
        </div>
        {view?.names.duck && <strong>{view.names.duck}</strong>}
        {dashboard && (
          <span class="muted">
            {t(`home.mood.${dashboard.mood}`, { name: view?.names.duck || t('talk.duck') })}
          </span>
        )}
      </div>
      <div class="home-actions">
        {actions.map((action) => (
          <button
            key={action.id}
            type="button"
            aria-expanded={action.id === 'feed' ? feeding : undefined}
            onClick={action.go}
          >
            <MenuIcon name={action.icon} dark={dark} />
            <strong>{t(`home.${action.id}`)}</strong>
            <span class="sub">{t(`home.${action.id}.sub`)}</span>
          </button>
        ))}
      </div>
      {feeding && <FoodPicker t={t} dark={dark} onDone={() => setFeeding(false)} />}
      {dashboard?.recap && (
        <YearRecapCard
          t={t}
          language={language}
          recap={dashboard.recap}
          name={view?.names.duck || t('talk.duck')}
        />
      )}
      <FriendsCard t={t} onOpen={() => onGo('friends')} />
      {waiting.gift && (
        <Card title={t('home.gift.title')} sub={t('home.gift.sub')}>
          <button type="button" class="primary" onClick={() => onGo('store')}>
            {t('home.gift.open')}
          </button>
        </Card>
      )}
      {store && waiting.quests > 0 && (
        <Card title={t('home.quests.title', { n: waiting.quests })} sub={t('home.quests.sub')}>
          <button type="button" class="primary" onClick={() => onGo('quests')}>
            {t('home.see')}
          </button>
        </Card>
      )}
      {waiting.journey > 0 && (
        <Card title={t('home.journey.title', { n: waiting.journey })} sub={t('home.journey.sub')}>
          <button type="button" class="primary" onClick={() => onGo('journey')}>
            {t('home.see')}
          </button>
        </Card>
      )}
      {view && !view.breaks.enabled && !breaksAsked && (
        <Card
          title={t('home.breaks.title')}
          sub={t('home.breaks.sub', { n: view.breaks.workMinutes })}
        >
          <div class="stack">
            <button type="button" class="primary" onClick={turnOnBreaks}>
              {t('home.breaks.on')}
            </button>
            <button type="button" onClick={answeredBreaks}>
              {t('home.breaks.no')}
            </button>
          </div>
        </Card>
      )}
      {justOn ? (
        <p class="muted note" role="status">
          {t('home.breaks.done')}
        </p>
      ) : (
        view?.breaks.enabled &&
        dashboard?.untilBreak !== undefined && (
          <p class="muted note">{t('home.nextBreak', { time: wait(t, dashboard.untilBreak) })}</p>
        )
      )}
      {dashboard && <HomePoints t={t} language={language} view={dashboard} />}
      <h2>{t('settings.weather')}</h2>
      {!weather?.city ? (
        <div class="card home-card">
          <p class="grow">{t('home.noCity')}</p>
          <button type="button" onClick={() => onGo('settings')}>
            {t('home.toSettings')}
          </button>
        </div>
      ) : (
        <>
          <NowLine t={t} language={language} weather={weather} />
          {days.length > 0 && (
            <>
              <h3>{t('home.week')}</h3>
              <ol class="week">
                {days.map((day, i) => (
                  <li key={day.date} title={t('home.chance', { n: day.chance })}>
                    <span class="day">{dayName(t, language, day, i)}</span>
                    <SpriteIcon sprite="ui/weather" frame={day.kind} size={24} />
                    <span class="temp">
                      <span>{day.max}°</span>
                      <span class="muted">{day.min}°</span>
                    </span>
                    <span class="chance muted">{day.chance}%</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </>
      )}
    </section>
  )
}
