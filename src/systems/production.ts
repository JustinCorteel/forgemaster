import { BALANCE } from '../data/balance'
import { PRODUCERS } from '../data/producers'
import type { GameState, IronKind, ProducerDef } from '../types/game'
import { getAnvilEffects } from './anvil'
import { HAMMER } from '../data/hammer'
import { SCROLL_MAP } from '../data/merchant'
import { getGuildEffects } from './guild'
import { getLegacyBoosts } from './legacy'
import { getToolEffects } from './tools'
import { aggregateEffects, type AggregatedEffects } from './upgrades'
import { getIronMultipliers, type MineMods } from './mine'

/** Production per second of ONE unit of this producer, with upgrade multipliers. */
export function getProducerUnitRate(def: ProducerDef, effects: AggregatedEffects): number {
  return def.baseProduction * effects.production * (effects.producer[def.id] ?? 1)
}

/** Ingots ONE unit adds to every strike (Strikers), with this worker's own upgrades. */
export function getProducerUnitClickBonus(def: ProducerDef, effects: AggregatedEffects): number {
  return (def.clickBonus ?? 0) * (effects.producer[def.id] ?? 1)
}

const ON_SCRAP: Readonly<Record<IronKind, number>> = { raw: 1, quality: 1 }

/**
 * TotalProduction = Σ(OwnedQuantity × BaseProduction × ApplicableMultipliers × its iron) × anvil × legacy
 * `legacyMultiplier`: Embers earned and Aldric (see getLegacyBoosts).
 * `iron` (v0.12.1): each kind of worker's multiplier from the mine's iron (getIronMultipliers).
 * Temporary effects (events) are NOT included here; see getEffectiveProduction in the engine.
 */
export function getProductionPerSecond(
  producers: Readonly<Record<string, number>>,
  purchasedUpgrades: readonly string[],
  anvilLevel = 0,
  legacyMultiplier = 1,
  iron: Readonly<Record<IronKind, number>> = ON_SCRAP,
): number {
  const effects = aggregateEffects(purchasedUpgrades)
  let total = 0
  for (const def of PRODUCERS) {
    const owned = producers[def.id] ?? 0
    if (owned > 0) total += owned * getProducerUnitRate(def, effects) * (def.iron ? iron[def.iron] : 1)
  }
  return total * getAnvilEffects(anvilLevel).productionMultiplier * legacyMultiplier
}

/**
 * Ingots Strikers add to every strike: Σ owned × clickBonus × that worker's upgrades.
 * A flat amount: click upgrades and the Hammer only multiply your own blow, so Strikers
 * matter most early and never take over the late game. Combo and events still apply.
 */
export function getStrikerBonus(
  producers: Readonly<Record<string, number>>,
  purchasedUpgrades: readonly string[],
): number {
  const effects = aggregateEffects(purchasedUpgrades)
  let bonus = 0
  for (const def of PRODUCERS) {
    const owned = producers[def.id] ?? 0
    if (owned > 0 && def.clickBonus) bonus += owned * getProducerUnitClickBonus(def, effects)
  }
  return bonus
}

/**
 * BaseClickPower × click upgrades × hammer (tool workshop) × anvil × legacy, plus the Strikers' bonus.
 * `legacyStrike`: Embers earned and Brann (see getLegacyBoosts).
 */
export function getClickPower(
  purchasedUpgrades: readonly string[],
  tools: Readonly<Record<string, number>> = {},
  producers: Readonly<Record<string, number>> = {},
  anvilLevel = 0,
  legacyStrike = 1,
): number {
  return (
    BALANCE.baseClickPower *
      aggregateEffects(purchasedUpgrades).click *
      getToolEffects(tools).clickMultiplier *
      getAnvilEffects(anvilLevel).strikeMultiplier *
      legacyStrike +
    getStrikerBonus(producers, purchasedUpgrades)
  )
}

/**
 * Share of production each strike adds: the hammer's weight (v0.9.1, it replaced the Resonance
 * upgrades), worker upgrades and the anvil.
 */
export function getClickProductionShare(
  purchasedUpgrades: readonly string[],
  tools: Readonly<Record<string, number>> = {},
  anvilLevel = 0,
  weight = 0,
): number {
  return (
    Math.max(0, weight) * HAMMER.weight.perLevel +
    aggregateEffects(purchasedUpgrades).clickProductionShare +
    getToolEffects(tools).clickProductionShare +
    getAnvilEffects(anvilLevel).share
  )
}

export function getTotalOwned(producers: Readonly<Record<string, number>>): number {
  let total = 0
  for (const def of PRODUCERS) total += producers[def.id] ?? 0
  return total
}

/**
 * How many workers the list shows: the first two from the start, then each one once total
 * production reaches a share of its price (or as soon as you own one).
 */
export function getRevealedProducerCount(state: Pick<GameState, 'producers' | 'totalProduced' | 'legacy'>): number {
  const available = getAvailableProducers(state)
  let count = Math.min(2, available.length)
  available.forEach((def, index) => {
    const seen =
      (state.producers[def.id] ?? 0) > 0 || state.totalProduced + 1e-9 >= def.baseCost * BALANCE.producerRevealShare
    if (seen) count = Math.max(count, index + 1)
  })
  return count
}

/** Workers this forge can hire: heirs-only ones (Phoenix Hearth) need one retirement. */
export function getAvailableProducers(state: Pick<GameState, 'legacy'>): readonly ProducerDef[] {
  return state.legacy.retirements > 0 ? PRODUCERS : PRODUCERS.filter((p) => !p.heirOnly)
}

export function isProducerAvailable(def: ProducerDef, state: Pick<GameState, 'legacy'>): boolean {
  return !def.heirOnly || state.legacy.retirements > 0
}

export interface ClickGainInput {
  clickPower: number
  productionPerSecond: number
  /** Fraction of production per second added to each strike (the hammer's weight, worker upgrades, the anvil). */
  productionShare: number
  comboMultiplier: number
  /** Event multipliers (Hammer of Destiny). */
  temporaryMultiplier: number
  criticalMultiplier?: number
}

/**
 * ClickGain = (BaseClickPower × UpgradeMultipliers × Hammer + Strikers + share × production/s)
 *             × ComboMultiplier × TemporaryMultipliers × Critical
 */
export function computeClickGain(input: ClickGainInput): number {
  const base = input.clickPower + input.productionPerSecond * input.productionShare
  return base * input.comboMultiplier * input.temporaryMultiplier * (input.criticalMultiplier ?? 1)
}

/** Returns a copy of the state with derived values (click power, production) recomputed. */
/** Merchant's Forge Blessings: +5% production each, until the forge is passed on. */
export function getBlessingMultiplier(state: Pick<GameState, 'merchant'>): number {
  const blessing = SCROLL_MAP.forge_blessing.effect
  return 1 + state.merchant.blessings * (blessing.type === 'blessing' ? blessing.value : 0)
}

/**
 * v0.12: everything that lifts every worker at once, outside their upgrades: the lineage, the
 * Guild Hall and the merchant's blessings. (The mine's iron lifts each kind of worker apart: v0.12.1.)
 */
export function getWorkerBoost(state: GameState): number {
  return getLegacyBoosts(state.legacy).production * getGuildEffects(state.guild ?? {}).production * getBlessingMultiplier(state)
}

/** `mods`: what is happening in the mine right now (a rich vein, a cave-in), from the engine. */
export function withDerivedValues(state: GameState, mods: MineMods = {}): GameState {
  const legacy = getLegacyBoosts(state.legacy)
  const guild = getGuildEffects(state.guild ?? {})
  return {
    ...state,
    clickPower: getClickPower(state.purchasedUpgrades, state.tools, state.producers, state.anvil, legacy.strike * guild.strike),
    productionPerSecond: getProductionPerSecond(
      state.producers,
      state.purchasedUpgrades,
      state.anvil,
      getWorkerBoost(state),
      getIronMultipliers(state, mods),
    ),
  }
}
