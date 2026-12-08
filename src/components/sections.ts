import { GUILD_UPGRADES } from '../data/guild'
import { MASTERS } from '../data/legacy'
import { TOOLS } from '../data/tools'
import { PRODUCER_UPGRADES } from '../data/upgrades'
import { canUpgradeAnvil } from '../systems/anvil'
import { canDeliverOrder } from '../systems/armory'
import type { GameSnapshot } from '../systems/engine'
import { canBuyGuild } from '../systems/guild'
import { canBuyMaster } from '../systems/legacy'
import { canUpgradeTool } from '../systems/tools'
import { canPurchaseUpgrade } from '../systems/upgrades'

// Which panel shows where: the right column's tabs, and what a phone shows under the forge.

export type SideTab = 'workers' | 'armory' | 'tools' | 'anvil' | 'legacy'

export interface SideTabInfo {
  id: SideTab
  label: string
  /** Something can be bought or delivered there. */
  ready: boolean
  hint: string
}

/** The tabs of the right column, with a "something to do here" flag each. Shared with the phone's bottom bar. */
export function getSideTabs(snapshot: GameSnapshot): SideTabInfo[] {
  const { state } = snapshot
  const orderReady =
    snapshot.armory.unlocked && state.armory.orders.some((o) => canDeliverOrder(o, state.ingots, state.materials))
  const toolReady =
    TOOLS.some((def) => canUpgradeTool(def, state)) ||
    GUILD_UPGRADES.some((def) => canBuyGuild(state, def, snapshot.guild.discount))
  const workerUpgradeReady = PRODUCER_UPGRADES.some((def) => canPurchaseUpgrade(def, state))
  const anvilReady = canUpgradeAnvil(state)
  const legacyReady = snapshot.legacy.canRetire || MASTERS.some((m) => canBuyMaster(state.legacy, m))

  const tabs: SideTabInfo[] = [
    { id: 'workers', label: 'Workers', ready: workerUpgradeReady, hint: 'You can afford a worker upgrade' },
    { id: 'armory', label: 'Armory', ready: orderReady, hint: 'An order is ready to deliver' },
    { id: 'tools', label: 'Tools', ready: toolReady, hint: 'You can afford a tool or Guild Hall upgrade' },
    { id: 'anvil', label: 'Anvil', ready: anvilReady, hint: 'You can reforge the anvil' },
  ]
  if (snapshot.legacy.revealed) {
    tabs.push({ id: 'legacy', label: 'Legacy', ready: legacyReady, hint: 'You can pass the forge on or learn from an Old Master' })
  }
  return tabs
}

/** The tab actually shown: a tab that isn't there (yet) falls back to the workers. */
export function shownSideTab(tab: SideTab, tabs: SideTabInfo[]): SideTab {
  return tabs.some((t) => t.id === tab) ? tab : 'workers'
}

/** What fills the lower half of the screen on a phone: the right column, the upgrades, or materials and achievements. */
export type PhoneView = 'side' | 'upgrades' | 'stock'
export type PhoneNavId = SideTab | 'upgrades' | 'stock'

export function viewOf(id: PhoneNavId): PhoneView {
  return id === 'upgrades' ? 'upgrades' : id === 'stock' ? 'stock' : 'side'
}
