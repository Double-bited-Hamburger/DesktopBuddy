import { useEffect, useState } from 'preact/hooks'
import { isCocoaSeason } from '../../core/care/day'
import type { Translator } from '../../core/i18n/i18n'
import type { Snack } from '../../core/toys/snacks'
import { SNACKS } from '../../core/toys/snacks'
import { MenuIcon } from './menu'

/** The food choices under Home's Feed button: what goes in the user's hand for the duck. */
const ICON: Record<Snack, string> = {
  bread: 'bread',
  cigar: 'cigar',
  coffee: 'coffee',
  quack: 'can',
  seeds: 'seeds',
}

export function FoodPicker({
  t,
  dark,
  onDone,
}: {
  t: Translator
  dark: boolean
  onDone: () => void
}) {
  const [noCigar, setNoCigar] = useState(false)
  useEffect(() => {
    window.buddy.panel.smokeBar().then(
      (bar) => setNoCigar(bar.refuses),
      () => {},
    )
  }, [])
  const give = (snack: Snack) => {
    onDone()
    window.buddy.panel.feed(snack)
  }
  const handful = () => {
    onDone()
    window.buddy.panel.feedHandful()
  }
  return (
    <div class="card food-picker">
      <span class="muted">{t('home.pick')}</span>
      <div class="toy-grid">
        {SNACKS.map((snack) => (
          <button key={snack} type="button" class="food" onClick={() => give(snack)}>
            <MenuIcon
              name={snack === 'coffee' && isCocoaSeason(new Date()) ? 'cocoa' : ICON[snack]}
              dark={dark}
            />
            {t(
              snack === 'cigar' && noCigar
                ? 'snack.cigarNo'
                : snack === 'coffee' && isCocoaSeason(new Date())
                  ? 'snack.cocoa'
                  : `snack.${snack}`,
            )}
          </button>
        ))}
        <button type="button" class="food" onClick={handful}>
          <MenuIcon name="crumbs" dark={dark} />
          {t('snack.handful')}
        </button>
      </div>
    </div>
  )
}
