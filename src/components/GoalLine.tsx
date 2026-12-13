import { useEffect, useRef, useState } from 'react'
import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import { COACH_WORDS, COMMISSION_TEXT, COMMISSION_WORDS, describeCommissionReward, GOAL_TEXT } from '../i18n/guide'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import { currentCommission, GOALS } from '../systems/guide'
import { COMMISSIONS } from '../data/commissions'
import { formatNumber, formatRate } from '../utils/format'
import { UiGlyph } from './Icon'
import { afterPaint, bounce, byTestId, flash } from './juice'

/**
 * v0.9: the next thing to do, under the forge, for the first hour. A goal just reached stays a
 * moment, ticked, before the next one comes. v0.10: then come the king's commissions, longer, each
 * with a reward to collect; after the last one the line is gone for good.
 */
export function GoalLine({ snapshot, engine }: { snapshot: GameSnapshot; engine: GameEngine }) {
  const { state } = snapshot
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
  if (shown >= GOALS.length) return <Commission snapshot={snapshot} engine={engine} />
  const goal = GOALS[shown]
  const done = reached != null
  const value = done ? goal.target : Math.min(goal.target, goal.progress(state))
  const counted = goal.target > 1
  // v0.12: the copper vein counts metres dug.
  const format = goal.id === 'rate' ? formatRate : goal.id === 'copperVein' ? (v: number) => formatNumber(Math.floor(v)) : formatNumber
  const unit = goal.id === 'rate' ? '/s' : goal.id === 'copperVein' ? '\u00a0m' : ''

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

/** v0.10: the king's commission on offer, its reward, and Collect once it is done. */
function Commission({ snapshot, engine }: { snapshot: GameSnapshot; engine: GameEngine }) {
  const view = currentCommission(snapshot.state)
  if (!view) return null
  const { def, value, done } = view
  const reward = describeCommissionReward(def.reward)
  const waiting = done && def.reward.type === 'merchant' && snapshot.state.merchant.offer != null
  const counted = def.target > 1

  const collect = () => {
    if (!engine.collectCommission()) return
    sound.jackpot(false)
    haptics.play('jackpot')
    afterPaint(() => {
      const line = byTestId('goal-line')
      flash(line, 'rgba(241, 204, 125, 0.75)')
      bounce(line)
    })
  }

  return (
    <div
      className={`goal-line goal-line--commission${done ? ' goal-line--ready' : ''}`}
      data-testid="goal-line"
      data-goal={`commission-${def.id}`}
    >
      <span className="goal-line__mark" aria-hidden="true">
        {done ? <UiGlyph name="check" size={16} /> : <span className="goal-line__seal" />}
      </span>
      <span className="goal-line__label">
        {COMMISSION_WORDS.label()}
        <span className="goal-line__step">
          {view.index + 1}/{COMMISSIONS.length}
        </span>
      </span>
      {/* On a phone (v0.10.1) the label moves under the task, beside the reward: two full-width lines. */}
      <span className="goal-line__body">
        <span className="goal-line__text">{COMMISSION_TEXT[def.id]()}</span>
        <span className="goal-line__meta">
          <span className="goal-line__label goal-line__label--inline" aria-hidden="true">
            {COMMISSION_WORDS.label()}
            <span className="goal-line__step">
              {view.index + 1}/{COMMISSIONS.length}
            </span>
          </span>
          <span className="goal-line__reward" data-testid="commission-reward">
            {COMMISSION_WORDS.reward()} {reward}
          </span>
        </span>
      </span>
      {done ? (
        <button
          type="button"
          className="button button--buy button--small goal-line__collect"
          disabled={waiting}
          title={waiting ? COMMISSION_WORDS.merchantBusy() : reward}
          onClick={collect}
          data-testid="collect-commission"
        >
          {COMMISSION_WORDS.collect()}
        </button>
      ) : (
        counted && (
          <span className="goal-line__count" data-testid="goal-count">
            {formatNumber(value)} / {formatNumber(def.target)}
          </span>
        )
      )}
      {counted && !done && (
        <span className="goal-line__bar" aria-hidden="true">
          <span style={{ transform: `scaleX(${value / def.target})` }} />
        </span>
      )}
    </div>
  )
}
