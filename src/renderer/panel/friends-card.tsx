import { useEffect, useState } from 'preact/hooks'
import type { FriendsAction } from '../../core/friends/actions'
import type { Translator } from '../../core/i18n/i18n'
import type { FriendsView } from '../../shared/ipc'
import { statusLine } from './friends'
import { Reactions } from './reactions'
import { DuckPreview } from './widgets'

/** How many friends the card lists. */
const MOST = 3

/**
 * Home's friends card: only while a friend is around or wrote today. Visit, react and read the
 * last message without opening More.
 */
export function FriendsCard({ t, onOpen }: { t: Translator; onOpen(): void }) {
  const [view, setView] = useState<FriendsView | undefined>()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | undefined>()

  useEffect(() => {
    window.buddy.panel.friends
      .view()
      .then(setView, (error) => console.error('Friends failed', error))
    return window.buddy.panel.friends.onChange(setView)
  }, [])

  if (!view?.enabled || !view.invite) return null
  const around = view.friends.filter((friend) => friend.presence !== 'offline')
  const last = [...view.today].reverse().find((line) => !line.mine)
  if (around.length === 0 && !last) return null

  const act = (action: FriendsAction) => {
    setBusy(true)
    setNote(undefined)
    window.buddy.panel.friends
      .do(action)
      .then((result) => {
        setView(result.view)
        if (!result.ok) setNote(t('friends.error.offline'))
        else if (action.do === 'send' || action.do === 'wave') {
          const line = [...result.view.today].reverse().find((l) => l.mine)
          if (!line?.mine || line.delivered) setNote(t('friends.sent'))
          else setNote(t(line.later ? 'friends.waiting' : 'friends.notDelivered'))
        }
      })
      .catch(() => setNote(t('panel.failed')))
      .finally(() => setBusy(false))
  }

  return (
    <div class="card home-friends">
      <h3>{t('nav.friends')}</h3>
      {around.slice(0, MOST).map((friend) => (
        <div key={friend.member} class="home-friend">
          {friend.look ? (
            <DuckPreview loadout={friend.look} class="small" />
          ) : (
            <span class="friend-blank">?</span>
          )}
          <div class="grow">
            <strong>{friend.name || t('friends.someone')}</strong>
            <span class="muted">{statusLine(t, friend)}</span>
          </div>
          {friend.look && (
            <button
              type="button"
              disabled={busy}
              aria-pressed={friend.visiting}
              onClick={() => act({ do: 'visit', member: friend.visiting ? null : friend.member })}
            >
              {friend.visiting ? t('friends.sendHome') : t('friends.visit')}
            </button>
          )}
        </div>
      ))}
      {last && !last.mine && (
        <p class="friend-last">
          <strong>{last.name || t('friends.someone')}:</strong> {last.text ?? '👋'}
        </p>
      )}
      <Reactions t={t} busy={busy} act={act} />
      {note && (
        <p class="muted" role="status">
          {note}
        </p>
      )}
      <button type="button" onClick={onOpen}>
        {t('home.friends.open')}
      </button>
    </div>
  )
}
