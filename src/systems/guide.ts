import { BALANCE } from '../data/balance'
import { COMMISSIONS, type CommissionDef } from '../data/commissions'
import { MINE_LAYER_MAP } from '../data/mine'
import { isMinedMaterialFound } from './mine'
import { GLOBAL_UPGRADES } from '../data/upgrades'
import type { GameState, GuideState, Section } from '../types/game'

// v0.9: the first hour, step by step.
//
// Sections appear when they become useful (the upgrades when the first one is nearly affordable,
// the armory at 20,000 ingots, the tools with the first Gold Coin, the anvil with the first tool…)
// and stay once shown, across generations. A short line of goals walks a new smith through the
// loop. What the tutorial bubbles say lives with the interface (components/Coach.tsx); which ones
// were seen is kept here, in the save.

export const SECTIONS: readonly Section[] = ['upgrades', 'stock', 'armory', 'hammer', 'tools', 'anvil', 'mine', 'relics']

const CHEAPEST_UPGRADE = Math.min(...GLOBAL_UPGRADES.map((u) => u.cost))

type Progress = Pick<
  GameState,
  'totalProduced' | 'purchasedUpgrades' | 'totalGoldCoins' | 'tools' | 'anvil' | 'legacy' | 'producers' | 'totalClicks' | 'productionPerSecond' | 'armory' | 'mine'
> & { hammer?: Pick<GameState['hammer'], 'weight'> }

/** When each section is worth showing. */
const REACHED: Record<Section, (s: Progress) => boolean> = {
  // Half the price of the cheapest upgrade produced: it shows up just before you can buy it.
  upgrades: (s) => s.purchasedUpgrades.length > 0 || s.totalProduced + 1e-9 >= CHEAPEST_UPGRADE / 2,
  // Copper, the first material (v0.12: found in the mine).
  stock: (s) => isMinedMaterialFound(s.mine, 'copper'),
  armory: (s) => s.totalProduced + 1e-9 >= BALANCE.armory.unlockAt,
  // v0.9.1: the hammer's head costs Gold Coins; it comes with the tools (or with weight, from an old save).
  hammer: (s) => s.totalGoldCoins > 0 || hasTool(s) || (s.hammer?.weight ?? 0) > 0,
  // The first Gold Coin: something to spend it on.
  tools: (s) => s.totalGoldCoins > 0 || hasTool(s),
  // The first tool bought: the anvil makes the whole forge stronger next.
  anvil: (s) => s.anvil > 0 || hasTool(s),
  // v0.12: the first reforge done, grandfather's mine is next (and an heir finds it open).
  mine: (s) => s.mine.open || s.anvil > 0,
  relics: (s) => s.legacy.relics.length > 0,
}

function hasTool(s: Pick<GameState, 'tools'>): boolean {
  return Object.values(s.tools).some((level) => level > 0)
}

export function createGuide(): GuideState {
  return { revealed: [], tips: [], goal: 0, commission: 0 }
}

/** Shown already, or reached now. */
export function isSectionOpen(state: Progress & { guide: GuideState }, section: Section): boolean {
  return state.guide.revealed.includes(section) || REACHED[section](state)
}

/** Sections reached but not shown yet, in the order they appear in the game. */
export function newSections(state: Progress & { guide: GuideState }): Section[] {
  return SECTIONS.filter((s) => !state.guide.revealed.includes(s) && REACHED[s](state))
}

// ------------------------------------------------------------------ goals for the first hour

export interface GoalDef {
  id: string
  /** Where the goal is done. */
  target: number
  progress: (s: Progress) => number
}

const owned = (id: string) => (s: Progress) => s.producers[id] ?? 0

/** In order; each one waits for the one before. Their words live with the interface (GoalLine). */
export const GOALS: readonly GoalDef[] = [
  { id: 'strike', target: 20, progress: (s) => s.totalClicks },
  { id: 'apprentice', target: 1, progress: owned('apprentice') },
  { id: 'apprentices', target: 5, progress: owned('apprentice') },
  { id: 'upgrade', target: 1, progress: (s) => s.purchasedUpgrades.length },
  { id: 'blacksmith', target: 1, progress: owned('blacksmith') },
  { id: 'rate', target: 10, progress: (s) => s.productionPerSecond },
  // The armory only opens at 20,000 ingots: the goal says so rather than point at nothing.
  { id: 'armory', target: BALANCE.armory.unlockAt, progress: (s) => s.totalProduced },
  { id: 'order', target: 1, progress: (s) => s.armory.delivered },
  { id: 'tool', target: 1, progress: (s) => Object.values(s.tools).filter((l) => l > 0).length },
  { id: 'anvil', target: 1, progress: (s) => s.anvil },
  // v0.12: grandfather's mine, then its copper vein.
  { id: 'mine', target: 1, progress: (s) => (s.mine.open ? 1 : 0) },
  { id: 'copperVein', target: MINE_LAYER_MAP.copper.depth, progress: (s) => (s.mine.open ? s.mine.depth : 0) },
  { id: 'million', target: 1e6, progress: (s) => s.totalProduced },
]

/** The goal to show: the first one not done yet, from where the save stands. */
export function currentGoal(state: Progress & { guide: GuideState }): number {
  let g = Math.max(0, Math.min(GOALS.length, state.guide.goal))
  while (g < GOALS.length && GOALS[g].progress(state) + 1e-9 >= GOALS[g].target) g++
  return g
}

/**
 * A save from before 0.9 has no guide: what it has reached is shown, and a smith past the first
 * steps (the armory reached) doesn't get the tutorial again.
 */
export function guideForOldSave(state: Progress & { guide?: GuideState }): GuideState {
  const base = { ...createGuide(), revealed: [] as Section[] }
  const withGuide = { ...state, guide: base }
  const revealed = SECTIONS.filter((s) => REACHED[s](withGuide))
  const veteran = state.totalProduced >= BALANCE.armory.unlockAt || state.legacy.retirements > 0
  const guide: GuideState = { revealed, tips: veteran ? [ALL_TIPS] : [], goal: 0, commission: firstCommission(state) }
  return { ...guide, goal: currentGoal({ ...state, guide }) }
}

/** In `tips`: the player said "I know" to the tutorial. */
export const ALL_TIPS = 'all'

// ------------------------------------------------------------------ the king's commissions (v0.10)

/** A smith who has already passed the forge on doesn't get the commissions (they lead to that). */
export function firstCommission(state: { legacy: { retirements: number } }): number {
  return state.legacy.retirements > 0 ? COMMISSIONS.length : 0
}

export interface CommissionView {
  index: number
  def: CommissionDef
  value: number
  done: boolean
}

/** The commission on offer: after the first hour's goals, until all ten are collected. */
export function currentCommission(state: GameState): CommissionView | null {
  if (state.guide.goal < GOALS.length) return null
  const index = state.guide.commission
  const def = COMMISSIONS[index]
  if (!def) return null
  const value = def.progress(state)
  return { index, def, value: Math.min(def.target, value), done: value + 1e-9 >= def.target }
}
