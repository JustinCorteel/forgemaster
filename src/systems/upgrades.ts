import { MILESTONES } from '../data/milestones'
import { PRODUCER_MAP } from '../data/producers'
import { L } from '../i18n'
import { tMaterial, tProducerPlural } from '../i18n/data'
import { formatDecimal, formatInteger, formatPercent } from '../utils/format'
import { GLOBAL_UPGRADES, UPGRADE_MAP, UPGRADES_BY_PRODUCER } from '../data/upgrades'
import type { GameState, UnlockCondition, UpgradeDef, UpgradeEffect } from '../types/game'
import { canAfford } from './economy'

export interface AggregatedEffects {
  click: number
  production: number
  producer: Record<string, number>
  clickProductionShare: number
  /** Material production multipliers (copper, steel…). */
  material: Record<string, number>
}

/** Combine the effects of every purchased upgrade. Multipliers stack multiplicatively. */
export function aggregateEffects(purchased: readonly string[]): AggregatedEffects {
  const result: AggregatedEffects = { click: 1, production: 1, producer: {}, clickProductionShare: 0, material: {} }
  for (const id of purchased) {
    const def = UPGRADE_MAP[id]
    if (!def) continue
    const e = def.effect
    switch (e.type) {
      case 'clickMultiplier':
        result.click *= e.value
        break
      case 'productionMultiplier':
        result.production *= e.value
        break
      case 'producerMultiplier':
        result.producer[e.producerId] = (result.producer[e.producerId] ?? 1) * e.value
        break
      case 'clickProductionShare':
        result.clickProductionShare += e.value
        break
      case 'materialMultiplier':
        result.material[e.material] = (result.material[e.material] ?? 1) * e.value
        break
    }
  }
  return result
}

type ProgressFields = Pick<GameState, 'totalProduced' | 'totalClicks' | 'producers'>

export function isConditionMet(condition: UnlockCondition, state: ProgressFields): boolean {
  switch (condition.type) {
    case 'always':
      return true
    case 'totalProduced':
      return state.totalProduced + 1e-9 >= condition.value
    case 'totalClicks':
      return state.totalClicks >= condition.value
    case 'producerOwned':
      return (state.producers[condition.producerId] ?? 0) >= condition.value
  }
}

export function isUpgradePurchased(id: string, state: Pick<GameState, 'purchasedUpgrades'>): boolean {
  return state.purchasedUpgrades.includes(id)
}

export function isUpgradeUnlocked(def: UpgradeDef, state: ProgressFields): boolean {
  return isConditionMet(def.unlock, state)
}

export function canPurchaseUpgrade(def: UpgradeDef, state: GameState): boolean {
  return (
    !isUpgradePurchased(def.id, state) && isUpgradeUnlocked(def, state) && canAfford(state.ingots, def.cost)
  )
}

export interface UpgradeShelf {
  available: UpgradeDef[]
  purchased: UpgradeDef[]
  /** The next upgrade that will be revealed, if any. */
  next: UpgradeDef | null
}

/** The bottom strip: global upgrades only (worker upgrades live under each worker card). */
export function getUpgradeShelf(state: GameState): UpgradeShelf {
  const available: UpgradeDef[] = []
  const purchased: UpgradeDef[] = []
  const locked: UpgradeDef[] = []
  for (const def of GLOBAL_UPGRADES) {
    if (isUpgradePurchased(def.id, state)) purchased.push(def)
    else if (isUpgradeUnlocked(def, state)) available.push(def)
    else locked.push(def)
  }
  available.sort((a, b) => a.cost - b.cost)
  // The locked upgrade closest to being revealed (highest progress, then cheapest).
  const next =
    locked
      .map((d) => ({ d, progress: unlockProgress(d.unlock, state) }))
      .sort((a, b) => b.progress - a.progress || a.d.cost - b.d.cost)[0]?.d ?? null
  return { available, purchased, next }
}

export type TierStatus = 'owned' | 'available' | 'locked'

export interface ProducerUpgradeTrack {
  tiers: { def: UpgradeDef; status: TierStatus; owned: number }[]
  /** The cheapest revealed upgrade not bought yet. */
  available: UpgradeDef | null
  /** The next tier still hidden, with the number of workers it needs. */
  nextLocked: { def: UpgradeDef; owned: number } | null
}

/** The four upgrades of one worker and where the player stands on them. */
export function getProducerUpgradeTrack(producerId: string, state: GameState): ProducerUpgradeTrack {
  const defs = UPGRADES_BY_PRODUCER[producerId] ?? []
  const tiers = defs.map((def) => {
    const owned = def.unlock.type === 'producerOwned' ? def.unlock.value : 0
    const status: TierStatus = isUpgradePurchased(def.id, state)
      ? 'owned'
      : isUpgradeUnlocked(def, state)
        ? 'available'
        : 'locked'
    return { def, status, owned }
  })
  const available = tiers.find((t) => t.status === 'available')?.def ?? null
  const locked = tiers.find((t) => t.status === 'locked')
  return { tiers, available, nextLocked: locked ? { def: locked.def, owned: locked.owned } : null }
}

/** 0..1 progress towards an unlock condition. */
export function unlockProgress(c: UnlockCondition, state: ProgressFields): number {
  switch (c.type) {
    case 'always':
      return 1
    case 'totalProduced':
      return Math.min(1, state.totalProduced / c.value)
    case 'totalClicks':
      return Math.min(1, state.totalClicks / c.value)
    case 'producerOwned':
      return Math.min(1, (state.producers[c.producerId] ?? 0) / c.value)
  }
}

function pluralOf(producerId: string): string {
  const def = PRODUCER_MAP[producerId]
  return def ? tProducerPlural(def) : producerId
}

function materialName(id: string): string {
  const def = MILESTONES.find((m) => m.id === id)
  return def ? tMaterial(def).resource : id
}

const x = (v: number) => `×${formatDecimal(v, 2)}`

export function describeEffect(effect: UpgradeEffect): string {
  switch (effect.type) {
    case 'clickMultiplier':
      return L(`Click power ${x(effect.value)}`, `Puissance de frappe ${x(effect.value)}`)
    case 'productionMultiplier':
      return L(`All production ${x(effect.value)}`, `Toute la production ${x(effect.value)}`)
    case 'producerMultiplier':
      return PRODUCER_MAP[effect.producerId]?.clickBonus
        ? L(`${pluralOf(effect.producerId)} add ${x(effect.value)} strike power`, `${pluralOf(effect.producerId)} : bonus de frappe ${x(effect.value)}`)
        : L(`${pluralOf(effect.producerId)} produce ${x(effect.value)}`, `${pluralOf(effect.producerId)} : production ${x(effect.value)}`)
    case 'clickProductionShare':
      return L(
        `Strikes also yield ${formatPercent(effect.value)} of ingots/s`,
        `Chaque coup rapporte aussi ${formatPercent(effect.value)} des lingots/s`,
      )
    case 'materialMultiplier':
      return L(`${materialName(effect.material)} made ${x(effect.value)}`, `${materialName(effect.material)} produit ${x(effect.value)}`)
  }
}

/** A few characters for the worker card: "×3", "All ×1.2", "Strike ×1.5", "Copper ×3". */
export function shortEffect(effect: UpgradeEffect): string {
  switch (effect.type) {
    case 'producerMultiplier':
      return x(effect.value)
    case 'productionMultiplier':
      return L(`All ${x(effect.value)}`, `Tout ${x(effect.value)}`)
    case 'clickMultiplier':
      return L(`Strike ${x(effect.value)}`, `Frappe ${x(effect.value)}`)
    case 'clickProductionShare':
      return L(`Strike +${formatPercent(effect.value)}/s`, `Frappe +${formatPercent(effect.value)}/s`)
    case 'materialMultiplier':
      return `${materialName(effect.material)} ${x(effect.value)}`
  }
}

/** True for effects that reach beyond the worker itself (shown in gold on the card). */
export function isWideEffect(effect: UpgradeEffect): boolean {
  return effect.type === 'productionMultiplier' || effect.type === 'clickMultiplier' || effect.type === 'clickProductionShare'
}

/** "Revealed at 150 ingots produced." / "Revealed when you own 5 Blacksmiths (3 so far)." */
export function describeReveal(condition: UnlockCondition, state: ProgressFields): string {
  switch (condition.type) {
    case 'always':
      return L('Available now.', 'Disponible maintenant.')
    case 'totalProduced':
      return L(
        `Revealed at ${formatInteger(condition.value)} ingots produced.`,
        `Apparaît à ${formatInteger(condition.value)} lingots produits.`,
      )
    case 'totalClicks':
      return L(`Revealed after ${formatInteger(condition.value)} strikes.`, `Apparaît après ${formatInteger(condition.value)} coups.`)
    case 'producerOwned': {
      const owned = state.producers[condition.producerId] ?? 0
      return L(
        `Revealed when you own ${condition.value} ${pluralOf(condition.producerId)} (${owned} so far).`,
        `Apparaît quand vous avez ${condition.value} ${pluralOf(condition.producerId)} (${owned} pour l’instant).`,
      )
    }
  }
}
