import { GUILD_UPGRADES } from '../data/guild'
import { L } from '../i18n'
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
    {
      id: 'workers',
      label: L('Workers', 'Ouvriers'),
      ready: workerUpgradeReady,
      hint: L('You can afford a worker upgrade', 'Vous pouvez payer une amélioration d’ouvrier'),
    },
    { id: 'armory', label: L('Armory', 'Armurerie'), ready: orderReady, hint: L('An order is ready to deliver', 'Une commande est prête à livrer') },
    {
      id: 'tools',
      label: L('Tools', 'Outils'),
      ready: toolReady,
      hint: L('You can afford a tool or Guild Hall upgrade', 'Vous pouvez payer un outil ou une amélioration de la guilde'),
    },
    { id: 'anvil', label: L('Anvil', 'Enclume'), ready: anvilReady, hint: L('You can reforge the anvil', 'Vous pouvez reforger l’enclume') },
  ]
  if (snapshot.legacy.revealed) {
    tabs.push({
      id: 'legacy',
      label: L('Legacy', 'Héritage'),
      ready: legacyReady,
      hint: L('You can pass the forge on or learn from an Old Master', 'Vous pouvez transmettre la forge ou apprendre d’un Ancien Maître'),
    })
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
