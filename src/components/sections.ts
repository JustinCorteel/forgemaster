import { GUILD_UPGRADES } from '../data/guild'
import { L } from '../i18n'
import { MASTERS } from '../data/legacy'
import { TOOLS, TOOL_MAP } from '../data/tools'
import { RUNES } from '../data/hammer'
import { getRuneBlocker, getRuneUpgradeBlocker, getWeightCost } from '../systems/hammer'
import { PRODUCER_UPGRADES } from '../data/upgrades'
import { canUpgradeAnvil } from '../systems/anvil'
import { canDeliverOrder } from '../systems/armory'
import { canAfford } from '../systems/economy'
import type { GameSnapshot } from '../systems/engine'
import { canBuyGuild } from '../systems/guild'
import { isSectionOpen } from '../systems/guide'
import { canBuyMaster } from '../systems/legacy'
import { canUpgradeTool } from '../systems/tools'
import { canPurchaseUpgrade, getUpgradeShelf } from '../systems/upgrades'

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
    // v0.9.1: the hammer has its own place in Upgrades.
    TOOLS.some((def) => def.id !== 'hammer' && canUpgradeTool(def, state)) ||
    GUILD_UPGRADES.some((def) => canBuyGuild(state, def, snapshot.guild.discount))
  const workerUpgradeReady = PRODUCER_UPGRADES.some((def) => canPurchaseUpgrade(def, state))
  const anvilReady = canUpgradeAnvil(state)
  const legacyReady = snapshot.legacy.canRetire || MASTERS.some((m) => canBuyMaster(state.legacy, m))

  // v0.9: a tab appears once its section is open (systems/guide.ts).
  const open = (section: 'armory' | 'tools' | 'anvil') => isSectionOpen(state, section)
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
  ].filter((t) => t.id === 'workers' || open(t.id as 'armory' | 'tools' | 'anvil')) as SideTabInfo[]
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

/**
 * The phone's bottom bar (v0.8.6): five buttons at most. Upgrades gathers what makes the forge
 * stronger, picked at the top of the section: the forge's upgrades, the tools, the anvil.
 */
export type PhoneNavId = 'workers' | 'improve' | 'armory' | 'legacy' | 'stock'
export type ImproveTab = 'forge' | 'hammer' | 'tools' | 'anvil'
/** What the Upgrades panel shows (v0.9.1): the forge's upgrades or the hammer. */
export type UpgradesPart = 'forge' | 'hammer'

export interface ImproveTabInfo {
  id: ImproveTab
  label: string
  ready: boolean
  hint: string
}

/** v0.9.1: something to buy for the hammer (its head, its weight, a rune). */
export function isHammerReady(state: GameSnapshot['state']): boolean {
  if (!isSectionOpen(state, 'hammer')) return false
  return (
    canUpgradeTool(TOOL_MAP.hammer, state) ||
    canAfford(state.ingots, getWeightCost(state.hammer.weight + 1)) ||
    RUNES.some((def) => getRuneBlocker(state, def) === null || getRuneUpgradeBlocker(state, def.id) === null)
  )
}

/** The parts of Upgrades on a phone, each with its "something to buy here" flag. */
export function getImproveTabs(snapshot: GameSnapshot, sideTabs: SideTabInfo[] = getSideTabs(snapshot)): ImproveTabInfo[] {
  const { state } = snapshot
  const side = (id: SideTab) => sideTabs.find((t) => t.id === id)
  const forgeReady = getUpgradeShelf(state).available.some((def) => canAfford(state.ingots, def.cost))
  const tabs: ImproveTabInfo[] = []
  if (isSectionOpen(state, 'upgrades')) {
    tabs.push({ id: 'forge', label: L('Forge', 'Forge'), ready: forgeReady, hint: L('You can afford an upgrade', 'Vous pouvez payer une amélioration') })
  }
  if (isSectionOpen(state, 'hammer')) {
    tabs.push({
      id: 'hammer',
      label: L('Hammer', 'Marteau'),
      ready: isHammerReady(state),
      hint: L('You can improve your hammer', 'Vous pouvez améliorer votre marteau'),
    })
  }
  for (const id of ['tools', 'anvil'] as const) {
    const t = side(id)
    if (t) tabs.push({ id, label: t.label, ready: t.ready, hint: t.hint })
  }
  return tabs
}

export interface PhoneNavItem {
  id: PhoneNavId
  label: string
  ready: boolean
  hint: string
}

/**
 * The buttons of the phone's bottom bar. v0.9: only the sections already open; at the very start
 * there is only the workers, and the bar stays hidden until a second section appears.
 */
export function getPhoneNav(snapshot: GameSnapshot, sideTabs: SideTabInfo[] = getSideTabs(snapshot)): PhoneNavItem[] {
  const { state } = snapshot
  const info = (id: SideTab) => sideTabs.find((t) => t.id === id)
  const improve = getImproveTabs(snapshot, sideTabs)
  const items: PhoneNavItem[] = []
  const add = (t: SideTabInfo | undefined) => {
    if (t) items.push({ id: t.id as PhoneNavId, label: t.label, ready: t.ready, hint: t.hint })
  }
  add(info('workers'))
  if (improve.length) {
    items.push({
      id: 'improve',
      label: L('Upgrades', 'Améliorations'),
      ready: improve.some((t) => t.ready),
      hint: L('Something to upgrade', 'Quelque chose à améliorer'),
    })
  }
  add(info('armory'))
  add(info('legacy'))
  if (isSectionOpen(state, 'stock') || isSectionOpen(state, 'relics')) {
    items.push({ id: 'stock', label: L('Stock', 'Stock'), ready: false, hint: '' })
  }
  return items
}

/** Which part of Upgrades is on screen, if any. */
export function improveShown(view: PhoneView, side: SideTab, part: UpgradesPart = 'forge'): ImproveTab | null {
  if (view === 'upgrades') return part
  if (view === 'side' && (side === 'tools' || side === 'anvil')) return side
  return null
}

/** The button of the bottom bar that is lit. */
export function phoneNavShown(view: PhoneView, side: SideTab): PhoneNavId {
  if (view === 'stock') return 'stock'
  if (view === 'upgrades' || improveShown(view, side)) return 'improve'
  return side === 'armory' || side === 'legacy' ? side : 'workers'
}
