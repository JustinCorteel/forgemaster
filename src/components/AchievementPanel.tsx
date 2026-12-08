import type { CSSProperties } from 'react'
import { ACHIEVEMENTS } from '../data/achievements'
import { L } from '../i18n'
import { tAchievement } from '../i18n/data'
import { getConditionProgress, getProgressStats } from '../systems/achievements'
import type { GameState } from '../types/game'
import { Icon } from './Icon'

export function AchievementPanel({ state }: { state: GameState }) {
  const stats = getProgressStats(state)
  const unlocked = new Set(state.unlockedAchievements)
  const count = ACHIEVEMENTS.filter((a) => unlocked.has(a.id)).length
  return (
    <section className="panel achievements" aria-labelledby="achievements-title">
      <div className="panel__head">
        <h2 className="panel__title" id="achievements-title">
          {L('Achievements', 'Succès')}
        </h2>
        <span className="panel__count">{L(`${count} of ${ACHIEVEMENTS.length}`, `${count} sur ${ACHIEVEMENTS.length}`)}</span>
      </div>
      <ul className="achievement-grid">
        {ACHIEVEMENTS.map((def) => {
          const a = tAchievement(def)
          const done = unlocked.has(a.id)
          const progress = getConditionProgress(a.condition, stats)
          const pct = Math.floor(progress.ratio * 100)
          return (
            <li
              key={a.id}
              className={`achievement${done ? ' achievement--unlocked' : ''}`}
              tabIndex={0}
              aria-label={`${a.name}: ${a.description} ${done ? L('Unlocked.', 'Débloqué.') : L(`${pct}% done.`, `${pct} % fait.`)}`}
            >
              <span className="medal" style={{ '--progress': done ? 1 : progress.ratio } as CSSProperties}>
                <Icon id={a.icon} size={34} />
              </span>
              <span className="achievement__name">{a.name}</span>
              <span className="achievement__tip" role="tooltip">
                <strong>{a.name}</strong>
                {a.description}
                {!done && <em>{L(`${pct}% done`, `${pct} % fait`)}</em>}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
