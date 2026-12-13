import { MINE_GEAR, MINE_LAYERS, type MineGearDef, type MineLayerDef } from '../data/mine'
import { L } from '../i18n'
import { MINE_WORDS } from '../i18n/mine'
import { canAfford } from '../systems/economy'
import type { GameSnapshot } from '../systems/engine'
import { getGearCost, getGearLevel, getLiftCost, getMaxMiners, getMinersCost, isLayerOpen } from '../systems/mine'
import type { BuyMode, GameState } from '../types/game'

// v0.12: the mine's tabs and what can be bought in them (MinePanel, the phone's bottom bar).

export type MineTab = 'galleries' | 'lift' | 'gear'

export interface MineTabInfo {
  id: MineTab
  label: string
  ready: boolean
  hint: string
}

export function minerQuote(state: GameState, layer: MineLayerDef, mode: BuyMode): { quantity: number; cost: number; affordable: boolean } {
  const owned = state.mine.miners[layer.id] ?? 0
  if (mode === 'max') {
    const max = getMaxMiners(layer, owned, state.ingots)
    if (max.quantity === 0) return { quantity: 0, cost: getMinersCost(layer, owned, 1), affordable: false }
    return { ...max, affordable: true }
  }
  const cost = getMinersCost(layer, owned, mode)
  return { quantity: mode, cost, affordable: canAfford(state.ingots, cost) }
}

export function gearAffordable(state: GameState, def: MineGearDef): boolean {
  const level = getGearLevel(state.mine, def.id)
  if (level >= def.maxLevel) return false
  const cost = getGearCost(def, level + 1)
  return canAfford(state.ingots, cost.ingots) && (!cost.material || (state.materials[cost.material.id] ?? 0) + 1e-9 >= cost.material.amount)
}

/** The mine's tabs, each with a "something to buy here" flag (shared with the phone's bottom bar). */
export function getMineTabs(snapshot: GameSnapshot): MineTabInfo[] {
  const { state } = snapshot
  return [
    {
      id: 'galleries',
      label: MINE_WORDS.galleries(),
      ready: MINE_LAYERS.some((l) => isLayerOpen(state.mine, l) && minerQuote(state, l, 1).affordable),
      hint: L('You can hire a miner', 'Vous pouvez embaucher un mineur'),
    },
    {
      id: 'lift',
      label: MINE_WORDS.lift(),
      ready: state.mine.open && canAfford(state.ingots, getLiftCost(state.mine.lift + 1)),
      hint: L('You can improve the lift', 'Vous pouvez améliorer le monte-charge'),
    },
    {
      id: 'gear',
      label: MINE_WORDS.gear(),
      ready: state.mine.open && MINE_GEAR.some((g) => gearAffordable(state, g)),
      hint: L('You can forge gear for the mine', 'Vous pouvez forger de l’équipement pour la mine'),
    },
  ]
}
