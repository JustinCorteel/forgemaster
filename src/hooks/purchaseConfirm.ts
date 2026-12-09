import { useSyncExternalStore } from 'react'
import type { IconId } from '../types/game'
import type { Gain } from '../systems/preview'
import { SETTINGS_KEY } from '../systems/saveSystem'

// v0.10.2 (player feedback): a purchase asks first, so nothing is spent by a slip of the thumb.
// Everything but the Workers tab (workers and their upgrades, bought often and cheaply) goes through
// confirmPurchase(): the forge's upgrades, the hammer and its runes, the tools, the Guild Hall, the
// anvil and the Old Masters. The question can be turned off ("Don't ask again"), and back on in
// Save & load; the choice belongs to this device, beside sound and music.

export interface PurchaseCost {
  icon: IconId
  amount: number
  /** The currency or material, in words: "ingots", "Gold Coins", "steel". */
  name: string
}

export interface PurchaseRequest {
  /** What is bought, as its card names it: "Steel Hammer", "Weight, level 7". */
  name: string
  /** What it does, in a sentence. */
  detail?: string
  /** What it adds right now (the card's gain tag), when there is one. */
  gain?: Gain | null
  costs: PurchaseCost[]
  /** The confirm button: Buy, Upgrade, Reforge, Learn… */
  verb: string
}

interface Pending {
  request: PurchaseRequest
  act: () => void
}

let pending: Pending | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function readSettings(): Record<string, unknown> {
  try {
    const raw = globalThis.localStorage?.getItem(SETTINGS_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

let asking = readSettings().confirmBuys !== false

/** Whether purchases ask first on this device. */
export function confirmsPurchases(): boolean {
  return asking
}

export function setConfirmPurchases(on: boolean): void {
  asking = on
  try {
    globalThis.localStorage?.setItem(SETTINGS_KEY, JSON.stringify({ ...readSettings(), confirmBuys: on }))
  } catch {
    /* the choice holds for this visit */
  }
  emit()
}

/** Ask before `act` spends anything; runs it at once when purchases don't ask on this device. */
export function confirmPurchase(request: PurchaseRequest, act: () => void): void {
  if (!asking) {
    act()
    return
  }
  pending = { request, act }
  emit()
}

/** The player's answer: buy (and maybe stop asking) or keep the money. */
export function answerPurchase(buy: boolean, stopAsking = false): void {
  const current = pending
  pending = null
  if (buy && stopAsking) setConfirmPurchases(false)
  emit()
  if (buy) current?.act()
}

export function usePendingPurchase(): PurchaseRequest | null {
  return useSyncExternalStore(
    subscribe,
    () => pending?.request ?? null,
    () => null,
  )
}

export function useConfirmPurchases(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribe, confirmsPurchases, () => true)
  return [on, setConfirmPurchases]
}
