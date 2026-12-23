import type { FriendsAction } from '../../core/friends/actions'
import { REACTIONS } from '../../core/friends/reactions'
import type { Translator } from '../../core/i18n/i18n'

/** One-click reactions to the group: a wave, or a short ready-made message. */
export function Reactions({
  t,
  busy,
  act,
}: {
  t: Translator
  busy: boolean
  act: (action: FriendsAction) => void
}) {
  return (
    <div class="reactions">
      <button
        type="button"
        class="reaction"
        disabled={busy}
        title={t('friends.wave')}
        aria-label={t('friends.wave')}
        onClick={() => act({ do: 'wave' })}
      >
        👋
      </button>
      {REACTIONS.map(({ id, emoji }) => {
        const words = t(`friends.react.${id}`)
        return (
          <button
            key={id}
            type="button"
            class="reaction"
            disabled={busy}
            title={words}
            aria-label={words}
            onClick={() => act({ do: 'send', text: `${emoji} ${words}` })}
          >
            {emoji}
          </button>
        )
      })}
    </div>
  )
}
