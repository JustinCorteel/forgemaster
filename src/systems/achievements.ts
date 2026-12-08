import { ACHIEVEMENTS } from '../data/achievements'
import type { AchievementCondition, AchievementDef, GameState } from '../types/game'
import { getTotalOwned } from './production'

export interface ProgressStats {
  totalClicks: number
  totalProduced: number
  producersOwned: number
  retirements: number
  sparks: number
  starfalls: number
  scrolls: number
  legendaryOrders: number
  relics: number
}

export function getProgressStats(state: GameState): ProgressStats {
  return {
    totalClicks: state.totalClicks,
    totalProduced: state.totalProduced,
    producersOwned: getTotalOwned(state.producers),
    retirements: state.legacy.retirements,
    sparks: state.records.sparks,
    starfalls: state.records.starfalls,
    scrolls: state.records.scrolls,
    legendaryOrders: state.records.legendaryOrders,
    relics: state.legacy.relics.length,
  }
}

export function getConditionProgress(
  condition: AchievementCondition,
  stats: ProgressStats,
): { current: number; target: number; ratio: number } {
  const current =
    condition.type === 'totalClicks'
      ? stats.totalClicks
      : condition.type === 'totalProduced'
        ? stats.totalProduced
        : condition.type === 'retirements'
          ? stats.retirements
          : condition.type === 'producersOwned'
            ? stats.producersOwned
            : stats[condition.type]
  return { current, target: condition.value, ratio: Math.min(1, current / condition.value) }
}

export function isAchievementMet(def: AchievementDef, stats: ProgressStats): boolean {
  const { current, target } = getConditionProgress(def.condition, stats)
  return current + 1e-9 >= target
}

/** Achievements whose condition is met but that are not unlocked yet. Unlocks are permanent. */
export function findNewAchievements(state: GameState): AchievementDef[] {
  const stats = getProgressStats(state)
  return ACHIEVEMENTS.filter(
    (a) => !state.unlockedAchievements.includes(a.id) && isAchievementMet(a, stats),
  )
}
