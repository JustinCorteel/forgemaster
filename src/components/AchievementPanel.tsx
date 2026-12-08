import type { CSSProperties } from 'react'
import { ACHIEVEMENTS } from '../data/achievements'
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
          Achievements
        </h2>
        <span className="panel__count">
          {count} of {ACHIEVEMENTS.length}
        </span>
      </div>
      <ul className="achievement-grid">
        {ACHIEVEMENTS.map((a) => {
          const done = unlocked.has(a.id)
          const progress = getConditionProgress(a.condition, stats)
          return (
            <li
              key={a.id}
              className={`achievement${done ? ' achievement--unlocked' : ''}`}
              tabIndex={0}
              aria-label={`${a.name}: ${a.description} ${done ? 'Unlocked.' : `${Math.floor(progress.ratio * 100)}% done.`}`}
            >
              <span className="medal" style={{ '--progress': done ? 1 : progress.ratio } as CSSProperties}>
                <Icon id={a.icon} size={34} />
              </span>
              <span className="achievement__name">{a.name}</span>
              <span className="achievement__tip" role="tooltip">
                <strong>{a.name}</strong>
                {a.description}
                {!done && <em>{Math.floor(progress.ratio * 100)}% done</em>}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
