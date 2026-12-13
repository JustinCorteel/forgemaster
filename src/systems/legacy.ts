import { BALANCE } from '../data/balance'
import { LEGACY, MASTERS } from '../data/legacy'
import { PRODUCERS } from '../data/producers'
import type { GameState, LegacyState, MasterDef } from '../types/game'
import { getRelicBoosts } from './relics'
import { L } from '../i18n'
import { formatCompact, formatDuration, formatPercent } from '../utils/format'

export function createLegacy(now: number): LegacyState {
  return {
    embers: 0,
    totalEmbers: 0,
    bonusEmbers: 0,
    pastProduced: 0,
    inherited: 0,
    retirements: 0,
    masters: {},
    relics: [],
    bestRun: 0,
    runStartedAt: now,
    runPlayed: 0,
    history: [],
  }
}

/** Embers earned over all runs for this many ingots produced over all runs. */
export function totalEmbersFor(lifetimeProduced: number): number {
  if (!(lifetimeProduced > LEGACY.emberBase)) return 0
  return Math.floor(LEGACY.embersPerDecade * Math.log10(lifetimeProduced / LEGACY.emberBase) + 1e-9)
}

/** Lifetime production needed for `embers` Embers in total. */
export function lifetimeFor(embers: number): number {
  return LEGACY.emberBase * 10 ** (embers / LEGACY.embersPerDecade)
}

type LegacyView = Pick<GameState, 'totalProduced' | 'legacy'>

/** Ingots produced this run, without the purse it started with. */
export function getRunProduced(state: LegacyView): number {
  return Math.max(0, state.totalProduced - state.legacy.inherited)
}

export function getLifetimeProduced(state: LegacyView): number {
  return state.legacy.pastProduced + getRunProduced(state)
}

/** Embers earned from production so far (the gifts left out). */
export function getEarnedEmbers(legacy: Pick<LegacyState, 'totalEmbers' | 'bonusEmbers'>): number {
  return Math.max(0, legacy.totalEmbers - (legacy.bonusEmbers ?? 0))
}

/** Embers of production that passing the forge on right now would give (mastery comes on top). */
export function getPendingEmbers(state: LegacyView): number {
  return Math.max(0, totalEmbersFor(getLifetimeProduced(state)) - getEarnedEmbers(state.legacy))
}

/** v0.11: the kinds of worker owned at least LEGACY.mastery.owned times. */
export function getMasteredWorkers(producers: Readonly<Record<string, number>>): string[] {
  return PRODUCERS.filter((p) => (producers[p.id] ?? 0) >= LEGACY.mastery.owned).map((p) => p.id)
}

/** Embers the mastered workers add when the forge is passed on now. */
export function getMasteryEmbers(producers: Readonly<Record<string, number>>): number {
  return getMasteredWorkers(producers).length * LEGACY.mastery.embers
}

/** The run's total production (as in GameState.totalProduced) at which one more Ember is earned. */
export function getNextEmberAt(state: LegacyView): number {
  const next = Math.max(getEarnedEmbers(state.legacy), totalEmbersFor(getLifetimeProduced(state))) + 1
  return Math.max(0, lifetimeFor(next) - state.legacy.pastProduced) + state.legacy.inherited
}

export function canRetire(state: LegacyView): boolean {
  return getRunProduced(state) + 1e-6 >= LEGACY.unlockAt && getPendingEmbers(state) >= 1
}

/** The Legacy tab shows up near the first chance to retire, and stays once used. */
export function isLegacyRevealed(state: LegacyView): boolean {
  const { legacy } = state
  return (
    legacy.retirements > 0 ||
    legacy.totalEmbers > 0 ||
    getRunProduced(state) + 1e-6 >= LEGACY.unlockAt * LEGACY.revealShare
  )
}

// ---------------------------------------------------------------------------
// Old Masters
// ---------------------------------------------------------------------------

export function getMasterLevel(legacy: LegacyState, id: string): number {
  return legacy.masters[id] ?? 0
}

/** Embers for level `level` (1-based). */
export function getMasterCost(def: MasterDef, level: number): number {
  return Math.ceil(def.cost * def.growth ** (level - 1) - 1e-9)
}

export function isMasterMaxed(def: MasterDef, level: number): boolean {
  return def.maxLevel !== undefined && level >= def.maxLevel
}

export function canBuyMaster(legacy: LegacyState, def: MasterDef): boolean {
  const level = getMasterLevel(legacy, def.id)
  if (isMasterMaxed(def, level)) return false
  return legacy.embers >= getMasterCost(def, level + 1)
}

export interface LegacyBoosts {
  /** What each Ember earned adds (0.03 = +3%), spent or not. */
  perEmber: number
  /** Multiplier from the Embers earned alone. */
  embers: number
  /** Production multiplier: Embers × Aldric. */
  production: number
  /** Multiplier on your blow: Embers × Brann. Strikers are not included. */
  strike: number
  /** Worker price multiplier (Hesta), ≤ 1. */
  workerPrice: number
  /** Ingots each new run starts with (Widow Marrow). */
  startIngots: number
  /** Offline limit in seconds (base + Old Tom). */
  offlineSeconds: number
  /** Materials multiplier (Ysolde). */
  materials: number
  /** Extra share of Gold Coins on armory orders (Corwin, Knight's Oath Ring). */
  orderCoins: number
  /** Relics (v0.7): Golden Spark and Starfall chance multiplier. */
  luck: number
  /** Relics: multiplier on what Golden Sparks and Starfalls pay. */
  jackpotPayout: number
  /** Relics: multiplier on the chance of uncommon and rarer orders. */
  rarity: number
  /** Relics: Guild Hall price multiplier (≤ 1). */
  guildPrice: number
  /** Relics: anvil iron multiplier (≤ 1). */
  anvilIron: number
}

/** Embers, Old Masters and relics (v0.7) together: everything the lineage passes on. */
export function getLegacyBoosts(legacy: LegacyState): LegacyBoosts {
  const level = (id: string) => legacy.masters[id] ?? 0
  const value = (id: string) => MASTERS.find((m) => m.id === id)?.value ?? 0
  const relic = getRelicBoosts(legacy.relics ?? [])
  const perEmber = LEGACY.emberBonus + level('keeper') * value('keeper') + relic.emberBonus
  // Every Ember earned counts, spent or not (v0.8.2): spending on the Old Masters is never a loss.
  const embers = 1 + perEmber * legacy.totalEmbers
  const purse = level('purse')
  return {
    perEmber,
    embers,
    production: embers * (1 + level('foreman') * value('foreman')) * relic.production,
    strike: embers * (1 + level('iron_fist') * value('iron_fist')) * relic.strike,
    workerPrice: (1 - value('haggler')) ** level('haggler') * relic.workerPrice,
    startIngots: purse > 0 ? value('purse') * 10 ** (purse - 1) : 0,
    offlineSeconds: BALANCE.offline.maxSeconds + level('watchman') * value('watchman') + relic.offlineSeconds,
    materials: (1 + level('alchemist') * value('alchemist')) * relic.materials,
    orderCoins: level('guildmaster') * value('guildmaster') + relic.orderCoins,
    luck: relic.luck,
    jackpotPayout: relic.jackpotPayout,
    rarity: relic.rarity,
    guildPrice: relic.guildPrice,
    anvilIron: relic.anvilIron,
  }
}

const pct = (x: number) => formatPercent(x)

/** What a master gives at a level, in a few words ("+75% production"). */
export function describeMaster(def: MasterDef, level: number): string {
  if (level <= 0 && def.effect !== 'offlineSeconds') return L('Nothing yet', 'Rien pour l’instant')
  switch (def.effect) {
    case 'production':
      return `+${pct(def.value * level)} production`
    case 'strike':
      return L(`+${pct(def.value * level)} to your blow`, `+${pct(def.value * level)} à votre frappe`)
    case 'workerPrice':
      return L(`Workers ${pct(1 - (1 - def.value) ** level)} cheaper`, `Ouvriers ${pct(1 - (1 - def.value) ** level)} moins chers`)
    case 'startIngots':
      return L(
        `Heirs start with ${formatCompact(def.value * 10 ** (level - 1))} ingots`,
        `Les héritiers commencent avec ${formatCompact(def.value * 10 ** (level - 1))} lingots`,
      )
    case 'offlineSeconds':
      return L(
        `Offline limit ${formatDuration(BALANCE.offline.maxSeconds + def.value * level)}`,
        `Limite hors ligne ${formatDuration(BALANCE.offline.maxSeconds + def.value * level)}`,
      )
    case 'materials':
      return L(`+${pct(def.value * level)} materials`, `+${pct(def.value * level)} de matériaux`)
    case 'orderCoins':
      return L(`+${pct(def.value * level)} Gold Coins from orders`, `+${pct(def.value * level)} de pièces d’or des commandes`)
    case 'emberBonus':
      return L(`Each Ember +${pct(LEGACY.emberBonus + def.value * level)}`, `Chaque Braise +${pct(LEGACY.emberBonus + def.value * level)}`)
  }
}
