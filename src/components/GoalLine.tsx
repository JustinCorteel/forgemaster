import { useEffect, useRef, useState } from 'react'
import { COACH_WORDS, GOAL_TEXT } from '../i18n/guide'
import { GOALS } from '../systems/guide'
import type { GameState } from '../types/game'
import { formatNumber, formatRate } from '../utils/format'
import { UiGlyph } from './Icon'

/**
 * v0.9: the next thing to do, under the forge, for the first hour. A goal just reached stays a
 * moment, ticked, before the next one comes; after the last one the line is gone for good.
 */
export function GoalLine({ state }: { state: GameState }) {
  const index = state.guide.goal
  const before = useRef(index)
  const [reached, setReached] = useState<number | null>(null)

  useEffect(() => {
    const was = before.current
    before.current = index
    if (index <= was) return
    setReached(index - 1)
    const timer = window.setTimeout(() => setReached(null), 1800)
    return () => window.clearTimeout(timer)
  }, [index])

  const shown = reached ?? index
  if (shown >= GOALS.length) return null
  const goal = GOALS[shown]
  const done = reached != null
  const value = done ? goal.target : Math.min(goal.target, goal.progress(state))
  const counted = goal.target > 1
  const format = goal.id === 'rate' ? formatRate : formatNumber
  const unit = goal.id === 'rate' ? '/s' : ''

  return (
    <div className={`goal-line${done ? ' goal-line--done' : ''}`} data-testid="goal-line" data-goal={goal.id}>
      <span className="goal-line__mark" aria-hidden="true">
        {done ? <UiGlyph name="check" size={16} /> : <span className="goal-line__dot" />}
      </span>
      <span className="goal-line__label">{done ? COACH_WORDS.done() : COACH_WORDS.goal()}</span>
      <span className="goal-line__text">{GOAL_TEXT[goal.id]()}</span>
      {counted && (
        <span className="goal-line__count" data-testid="goal-count">
          {format(value)}
          {unit} / {format(goal.target)}
          {unit}
        </span>
      )}
      {counted && (
        <span className="goal-line__bar" aria-hidden="true">
          <span style={{ transform: `scaleX(${value / goal.target})` }} />
        </span>
      )}
    </div>
  )
}
