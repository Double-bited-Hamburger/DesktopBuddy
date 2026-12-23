import type { QuestEvent, QuestView } from '../../core/economy/quests'
import type { Translator } from '../../core/i18n/i18n'
import type { Screen } from './menu'

/**
 * Where "Show me" goes for each kind of quest. Undefined: it is done on the desktop duck itself (or
 * in the tray), so the how-to line is all there is.
 */
const QUEST_SCREEN: Readonly<Record<QuestEvent, Screen | undefined>> = {
  click: undefined,
  pet: undefined,
  throw: undefined,
  bread: 'home',
  cigar: 'home',
  coffee: 'home',
  quack: 'home',
  gift: 'store',
  equip: 'bag',
  focus: 'today',
  kick: 'play',
  bounce: undefined,
  friend: 'bag',
  float: 'bag',
  rocket: 'store',
  seeds: 'home',
  nap: undefined,
  'pet-mini': 'bag',
  handful: 'home',
  ball: 'play',
  talk: undefined,
  trick: 'journey',
  bubble: 'play',
  fish: 'play',
  laser: 'play',
  'combo-5': 'play',
  'combo-10': 'play',
  note: 'play',
  debug: 'play',
}

function QuestRow({
  t,
  quest,
  onGo,
}: {
  t: Translator
  quest: QuestView
  onGo: (screen: Screen) => void
}) {
  const done = quest.count >= quest.target
  const screen = QUEST_SCREEN[quest.event]
  return (
    <li class={`quest${quest.claimed ? ' claimed' : ''}`}>
      <div class="grow">
        <span>{t(`quest.${quest.event}`)}</span>
        {!done && <span class="muted">{t(`questHow.${quest.event}`)}</span>}
        <div
          class="bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={quest.target}
          aria-valuenow={quest.count}
        >
          <div style={{ width: `${(quest.count / quest.target) * 100}%` }} />
        </div>
        <span class="muted">
          {quest.count}/{quest.target} · {t('quests.reward', { n: quest.reward })}
        </span>
      </div>
      {quest.claimed ? (
        <span class="muted">{t('quests.done')}</span>
      ) : done ? (
        <button
          type="button"
          class="primary"
          onClick={() =>
            window.buddy.panel
              .claimQuest(quest.id)
              .catch((error) => console.error('Claim failed', error))
          }
        >
          {t('quests.claim', { n: quest.reward })}
        </button>
      ) : (
        screen && (
          <button type="button" onClick={() => onGo(screen)}>
            {t('quests.how')}
          </button>
        )
      )}
    </li>
  )
}

/** Today's three quests and this week's: how to do each one, progress, and Claim when done. */
export function Quests({
  t,
  quests,
  onGo,
}: {
  t: Translator
  quests: readonly QuestView[]
  onGo: (screen: Screen) => void
}) {
  const daily = quests.filter((q) => q.period === 'daily')
  const weekly = quests.filter((q) => q.period === 'weekly')
  return (
    <section class="quests">
      <h2>{t('quests.daily')}</h2>
      <ul>
        {daily.map((quest) => (
          <QuestRow key={quest.id} t={t} quest={quest} onGo={onGo} />
        ))}
      </ul>
      <h2>{t('quests.weekly')}</h2>
      <ul>
        {weekly.map((quest) => (
          <QuestRow key={quest.id} t={t} quest={quest} onGo={onGo} />
        ))}
      </ul>
      <p class="muted note">{t('quests.reset')}</p>
    </section>
  )
}
