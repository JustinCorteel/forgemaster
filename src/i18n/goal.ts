import type { ProducerDef, UpgradeEffect } from '../types/game'
import { describeEffect } from '../systems/upgrades'
import { formatDecimal, formatDuration } from '../utils/format'
import { L } from '.'

// v0.11: the words of a worker's next goal (the card shows them, and memo compares them).

/** v0.11: the next upgrade still out of reach, and what the workers missing for it cost. */
export interface WorkerGoal {
  /** Workers needed to reveal it. */
  at: number
  effect: UpgradeEffect
  /** A farther tier that reaches the whole forge, when the next one only boosts this worker. */
  then: { at: number; effect: UpgradeEffect } | null
  /** Price of the workers missing (worker discounts included). */
  cost: number
  /** How long the forge takes to make that many ingots, null while it makes none. */
  seconds: number | null
  affordable: boolean
  /** Embers of mastery waiting at that count (once the Legacy is known), 0 otherwise. */
  masteryEmbers: number
}

/** What a goal does, said for this worker: "their production ×4", "all production ×1.1". */
export function goalEffect(effect: UpgradeEffect, def: ProducerDef): string {
  if (effect.type === 'producerMultiplier' && effect.producerId === def.id) {
    const times = `×${formatDecimal(effect.value, 2)}`
    return def.clickBonus
      ? L(`their strike bonus ${times}`, `leur bonus de frappe ${times}`)
      : L(`their production ${times}`, `leur production ${times}`)
  }
  const text = describeEffect(effect)
  return text.charAt(0).toLowerCase() + text.slice(1)
}

/** A rough time, so the card doesn't redraw every second: "under a minute", "12 min", "3 h 20 min". */
export function roughDuration(seconds: number): string {
  if (seconds < 60) return L('under a minute', 'moins d’une minute')
  return formatDuration(Math.round(seconds / 60) * 60)
}

/** The goal line, as text (the memo key, and the tooltip). */
export function goalText(goal: WorkerGoal, owned: number, def: ProducerDef): string {
  const missing = Math.max(0, goal.at - owned)
  const reach = goal.affordable
    ? L('within reach now', 'déjà à votre portée')
    : goal.seconds !== null
      ? L(`about ${roughDuration(goal.seconds)} of production`, `soit environ ${roughDuration(goal.seconds)} de production`)
      : ''
  return [
    L(`At ${goal.at}: ${goalEffect(goal.effect, def)}`, `À ${goal.at} : ${goalEffect(goal.effect, def)}`),
    goal.masteryEmbers > 0 ? L(`+${goal.masteryEmbers} Ember of mastery`, `+${goal.masteryEmbers} Braise de maîtrise`) : '',
    goal.then
      ? L(`then at ${goal.then.at}: ${goalEffect(goal.then.effect, def)}`, `puis à ${goal.then.at} : ${goalEffect(goal.then.effect, def)}`)
      : '',
    L(`${missing} more${reach ? `, ${reach}` : ''}`, `Encore ${missing}${reach ? `, ${reach}` : ''}`),
  ]
    .filter(Boolean)
    .join(' | ')
}
