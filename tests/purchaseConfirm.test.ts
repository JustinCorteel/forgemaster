import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SETTINGS_KEY } from '../src/systems/saveSystem'

// v0.10.2: purchases outside the Workers tab ask first; the question can be turned off per device.

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
    data,
  }
}

async function load(initial: Record<string, string> = {}) {
  const storage = fakeStorage(initial)
  vi.stubGlobal('localStorage', storage)
  vi.resetModules()
  const mod = await import('../src/hooks/purchaseConfirm')
  return { ...mod, storage }
}

const request = { name: 'Steel Hammer', costs: [{ icon: 'iron', amount: 400, name: 'ingots' }], verb: 'Buy' }

describe('asking before a purchase', () => {
  beforeEach(() => vi.unstubAllGlobals())

  it('asks by default, and spends nothing until the answer', async () => {
    const { confirmPurchase, answerPurchase, confirmsPurchases } = await load()
    expect(confirmsPurchases()).toBe(true)
    const act = vi.fn()
    confirmPurchase(request, act)
    expect(act).not.toHaveBeenCalled()
    answerPurchase(false)
    expect(act).not.toHaveBeenCalled()
    confirmPurchase(request, act)
    answerPurchase(true)
    expect(act).toHaveBeenCalledTimes(1)
    // Answered once: a second answer does nothing.
    answerPurchase(true)
    expect(act).toHaveBeenCalledTimes(1)
  })

  it('"Don’t ask again" buys, then stops asking on this device, keeping the other settings', async () => {
    const { confirmPurchase, answerPurchase, confirmsPurchases, storage } = await load({
      [SETTINGS_KEY]: JSON.stringify({ sound: false, music: true }),
    })
    const first = vi.fn()
    confirmPurchase(request, first)
    answerPurchase(true, true)
    expect(first).toHaveBeenCalledTimes(1)
    expect(confirmsPurchases()).toBe(false)
    expect(JSON.parse(storage.data.get(SETTINGS_KEY)!)).toEqual({ sound: false, music: true, confirmBuys: false })
    const second = vi.fn()
    confirmPurchase(request, second)
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('"Don’t ask again" with Cancel changes nothing', async () => {
    const { confirmPurchase, answerPurchase, confirmsPurchases } = await load()
    confirmPurchase(request, vi.fn())
    answerPurchase(false, true)
    expect(confirmsPurchases()).toBe(true)
  })

  it('the choice is read back, and can be turned on again', async () => {
    const { confirmsPurchases, setConfirmPurchases, storage } = await load({ [SETTINGS_KEY]: JSON.stringify({ confirmBuys: false }) })
    expect(confirmsPurchases()).toBe(false)
    setConfirmPurchases(true)
    expect(confirmsPurchases()).toBe(true)
    expect(JSON.parse(storage.data.get(SETTINGS_KEY)!).confirmBuys).toBe(true)
  })

  it('a broken settings entry still asks', async () => {
    const { confirmsPurchases } = await load({ [SETTINGS_KEY]: '{not json' })
    expect(confirmsPurchases()).toBe(true)
  })
})
