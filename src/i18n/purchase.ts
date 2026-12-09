import { MILESTONES } from '../data/milestones'
import type { PurchaseCost } from '../hooks/purchaseConfirm'
import { tMaterial } from './data'
import { L, plural } from '.'

// v0.10.2: the price lines of the "Buy this?" dialog, in words.

export const costIngots = (amount: number): PurchaseCost => ({
  icon: 'iron',
  amount,
  name: L(plural(amount, 'ingot', 'ingots'), plural(amount, 'lingot', 'lingots')),
})

export const costCoins = (amount: number): PurchaseCost => ({
  icon: 'goldCoin',
  amount,
  name: L(plural(amount, 'Gold Coin', 'Gold Coins'), plural(amount, 'pièce d’or', 'pièces d’or')),
})

export const costEmbers = (amount: number): PurchaseCost => ({
  icon: 'ember',
  amount,
  name: L(plural(amount, 'Ember', 'Embers'), plural(amount, 'Braise', 'Braises')),
})

export function costMaterial(id: string, amount: number): PurchaseCost {
  const def = MILESTONES.find((m) => m.id === id)
  return { icon: def?.icon ?? 'iron', amount, name: def ? tMaterial(def).resource.toLowerCase() : id }
}

export const PURCHASE_VERBS = {
  buy: () => L('Buy', 'Acheter'),
  upgrade: () => L('Upgrade', 'Améliorer'),
  improve: () => L('Improve', 'Améliorer'),
  weight: () => L('Add weight', 'Alourdir'),
  reforge: () => L('Reforge', 'Reforger'),
  learn: () => L('Learn', 'Apprendre'),
}
