import { getIronMultipliers, getMineFlow } from './mine'
import { BALANCE } from '../data/balance'
import { HAMMER } from '../data/hammer'
import { PRODUCERS } from '../data/producers'
import type { GameState } from '../types/game'
import { getAnvilEffects } from './anvil'
import { getGuildEffects } from './guild'
import { getLegacyBoosts } from './legacy'
import {
  getBlessingMultiplier,
  getClickProductionShare,
  getProducerUnitRate,
  getStrikerBonus,
  withDerivedValues,
} from './production'
import { getToolEffects } from './tools'
import { aggregateEffects } from './upgrades'

// v0.9: what a purchase really changes, and where the forge's output comes from. The cards show
// "+0.4/s (+9%)" before you buy; the production sheet (tap the balance) breaks the totals down.

/** What the forge makes without luck, combos or events: per second, and per strike. */
export interface Output {
  perSecond: number
  /** Your blow, the Strikers and the share of production each strike adds (Resonance). */
  perStrike: number
}

const outputs = new WeakMap<GameState, Output>()

export function getOutput(state: GameState): Output {
  const cached = outputs.get(state)
  if (cached) return cached
  const d = withDerivedValues(state)
  const share = getClickProductionShare(d.purchasedUpgrades, d.tools, d.anvil, d.hammer?.weight ?? 0)
  const output = { perSecond: d.productionPerSecond, perStrike: d.clickPower + d.productionPerSecond * share }
  outputs.set(state, output)
  return output
}

/** The difference a purchase makes. A ratio is null where there was nothing before (+100% of 0). */
export interface Gain {
  perSecond: number
  perStrike: number
  perSecondRatio: number | null
  perStrikeRatio: number | null
}

const ratio = (before: number, after: number) => (before > 1e-12 ? after / before - 1 : null)

export function getGain(before: Output, after: Output): Gain {
  return {
    perSecond: after.perSecond - before.perSecond,
    perStrike: after.perStrike - before.perStrike,
    perSecondRatio: ratio(before.perSecond, after.perSecond),
    perStrikeRatio: ratio(before.perStrike, after.perStrike),
  }
}

export function previewGain(state: GameState, change: (s: GameState) => GameState): Gain {
  return getGain(getOutput(state), getOutput(change(state)))
}

/** Hiring `count` more of a worker. */
export function gainOfWorkers(state: GameState, id: string, count: number): Gain {
  return previewGain(state, (s) => ({ ...s, producers: { ...s.producers, [id]: (s.producers[id] ?? 0) + count } }))
}

/** An upgrade, global or a worker's own. */
export function gainOfUpgrade(state: GameState, id: string): Gain {
  return previewGain(state, (s) => ({ ...s, purchasedUpgrades: [...s.purchasedUpgrades, id] }))
}

export function gainOfTool(state: GameState, id: string): Gain {
  return previewGain(state, (s) => ({ ...s, tools: { ...s.tools, [id]: (s.tools[id] ?? 0) + 1 } }))
}

export function gainOfAnvil(state: GameState): Gain {
  return previewGain(state, (s) => ({ ...s, anvil: s.anvil + 1 }))
}

/** v0.9.1: one more level of weight on the hammer. */
export function gainOfWeight(state: GameState): Gain {
  return previewGain(state, (s) => ({ ...s, hammer: { ...s.hammer, weight: s.hammer.weight + 1 } }))
}

/** The hammer's head, one level up (the old Hammer tool). */
export function gainOfHead(state: GameState): Gain {
  return gainOfTool(state, 'hammer')
}

export function gainOfGuild(state: GameState, id: string): Gain {
  return previewGain(state, (s) => ({ ...s, guild: { ...(s.guild ?? {}), [id]: (s.guild?.[id] ?? 0) + 1 } }))
}

/** Too small to be worth a line (rounding, a far-off worker). */
export function isGainShown(amount: number, ratioValue: number | null): boolean {
  return amount > 1e-9 && (ratioValue === null || ratioValue >= 0.0005)
}

// ------------------------------------------------------------------ the production sheet

export type FactorId = 'upgrades' | 'tools' | 'anvil' | 'legacy' | 'guild' | 'blessings' | 'iron'

export interface Factor {
  id: FactorId
  value: number
}

export interface WorkerLine {
  id: string
  owned: number
  /** What all of them make, every multiplier included. */
  perSecond: number
  /** Of the whole production. */
  share: number
}

export interface Breakdown {
  /** Most productive first. */
  workers: WorkerLine[]
  /** What the workers make before the multipliers below (their own upgrades included). */
  workersBase: number
  production: Factor[]
  perSecond: number
  strike: {
    base: number
    factors: Factor[]
    /** Your own blow: base × factors. */
    blow: number
    strikers: number
    /** Share of production per second each strike adds… */
    share: number
    /** …of which the hammer's weight (v0.9.1). */
    weightShare: number
    fromProduction: number
    total: number
  }
}

/** Multipliers worth listing: the ones that do something. */
const kept = (factors: Factor[]) => factors.filter((f) => Math.abs(f.value - 1) > 1e-9)

export function getBreakdown(state: GameState): Breakdown {
  const effects = aggregateEffects(state.purchasedUpgrades)
  const anvil = getAnvilEffects(state.anvil)
  const legacy = getLegacyBoosts(state.legacy)
  const guild = getGuildEffects(state.guild ?? {})
  const tools = getToolEffects(state.tools)
  const output = getOutput(state)

  const production: Factor[] = [
    { id: 'upgrades', value: effects.production },
    { id: 'anvil', value: anvil.productionMultiplier },
    { id: 'legacy', value: legacy.production },
    { id: 'guild', value: guild.production },
    { id: 'blessings', value: getBlessingMultiplier(state) },
    // v0.12: the iron from grandfather's mine, on the whole production (each kind of worker has its own: v0.12.1).
    { id: 'iron', value: state.mine.open ? getMineFlow(state).ironEffect : 1 },
  ]
  const after = effects.production * anvil.productionMultiplier * legacy.production * guild.production * getBlessingMultiplier(state)
  const iron = getIronMultipliers(state)

  let workersBase = 0
  const workers: WorkerLine[] = []
  for (const def of PRODUCERS) {
    const owned = state.producers[def.id] ?? 0
    if (owned <= 0 || def.baseProduction <= 0) continue
    // The unit rate holds "all production" already; the line shows the worker before it.
    const own = (owned * getProducerUnitRate(def, effects)) / effects.production
    workersBase += own
    const perSecond = own * after * (def.iron ? iron[def.iron] : 1)
    workers.push({ id: def.id, owned, perSecond, share: output.perSecond > 0 ? perSecond / output.perSecond : 0 })
  }
  workers.sort((a, b) => b.perSecond - a.perSecond)

  const strikeFactors: Factor[] = [
    { id: 'upgrades', value: effects.click },
    { id: 'tools', value: tools.clickMultiplier },
    { id: 'anvil', value: anvil.strikeMultiplier },
    { id: 'legacy', value: legacy.strike },
    { id: 'guild', value: guild.strike },
  ]
  const blow = strikeFactors.reduce<number>((product, f) => product * f.value, BALANCE.baseClickPower)
  const strikers = getStrikerBonus(state.producers, state.purchasedUpgrades)
  const weight = state.hammer?.weight ?? 0
  const share = getClickProductionShare(state.purchasedUpgrades, state.tools, state.anvil, weight)
  const weightShare = weight * HAMMER.weight.perLevel

  return {
    workers,
    workersBase,
    production: kept(production),
    perSecond: output.perSecond,
    strike: {
      base: BALANCE.baseClickPower,
      factors: kept(strikeFactors),
      blow,
      strikers,
      share,
      weightShare,
      fromProduction: output.perSecond * share,
      total: output.perStrike,
    },
  }
}
