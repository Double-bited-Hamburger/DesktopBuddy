import type { YearRecap } from '../../core/economy/year-recap'
import type { Translator } from '../../core/i18n/i18n'

interface YearRecapProps {
  t: Translator
  language: string
  recap: YearRecap
  name: string
}

/**
 * "Your year with the duck" (New Year update): on Home from 26 December to 7 January, made from
 * the points history on this PC. Rows with nothing in them are left out.
 */
export function YearRecapCard({ t, language, recap, name }: YearRecapProps) {
  const number = (n: number) => n.toLocaleString(language)
  const rows: [string, string][] = [
    ['recap.days', number(recap.days)],
    ['recap.points', number(recap.points)],
  ]
  if (recap.pets > 0) rows.push(['recap.pets', number(recap.pets)])
  if (recap.fish > 0) rows.push(['recap.fish', number(recap.fish)])
  if (recap.quests > 0) rows.push(['recap.quests', number(recap.quests)])
  if (recap.favourite) rows.push(['recap.favourite', t(`source.${recap.favourite}`)])
  return (
    <div class="card recap">
      <strong>🎆 {t('recap.title', { year: recap.year, name })}</strong>
      <dl>
        {rows.map(([key, value]) => (
          <div key={key}>
            <dt>{t(key)}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
