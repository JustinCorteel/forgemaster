import { describe, expect, it } from 'vitest'
import { mineForOldSave } from '../src/systems/mine'
import { BALANCE } from '../src/data/balance'
import { MERCHANT } from '../src/data/merchant'
import { GLOBAL_UPGRADES } from '../src/data/upgrades'
import { getAnvilBlocker } from '../src/systems/anvil'
import { GameEngine } from '../src/systems/engine'
import { ALL_TIPS, currentGoal, GOALS, guideForOldSave, isSectionOpen, newSections } from '../src/systems/guide'
import { createInitialState, createMemoryStorage, parseSave, serializeState } from '../src/systems/saveSystem'
import type { GameState } from '../src/types/game'

// v0.9: the first hour, step by step — sections that appear when useful, goals, the tutorial.

const T0 = 1_700_000_000_000

function makeEngine(storage = createMemoryStorage(), start = T0) {
  const clock = { t: start }
  const engine = new GameEngine({ storage, now: () => clock.t, random: () => 0.5, attachToDocument: false })
  return { engine, clock }
}

const live = (engine: GameEngine) => engine.debugState as unknown as GameState
const cheapest = Math.min(...GLOBAL_UPGRADES.map((u) => u.cost))

describe('sections appear when they become useful', () => {
  it('a new forge shows only the workers', () => {
    const s = createInitialState(0)
    for (const section of ['upgrades', 'stock', 'armory', 'tools', 'anvil', 'relics'] as const) {
      expect(isSectionOpen(s, section)).toBe(false)
    }
  })

  it('upgrades show up at half the price of the first one, the armory at its threshold', () => {
    const s = createInitialState(0)
    expect(isSectionOpen({ ...s, totalProduced: cheapest / 2 - 1 }, 'upgrades')).toBe(false)
    expect(isSectionOpen({ ...s, totalProduced: cheapest / 2 }, 'upgrades')).toBe(true)
    expect(isSectionOpen({ ...s, totalProduced: BALANCE.armory.unlockAt - 1 }, 'armory')).toBe(false)
    expect(isSectionOpen({ ...s, totalProduced: BALANCE.armory.unlockAt }, 'armory')).toBe(true)
  })

  it('the tools come with the first Gold Coin, the anvil with the first tool', () => {
    const s = createInitialState(0)
    expect(isSectionOpen({ ...s, totalGoldCoins: 1 }, 'tools')).toBe(true)
    expect(isSectionOpen({ ...s, totalGoldCoins: 1 }, 'anvil')).toBe(false)
    expect(isSectionOpen({ ...s, tools: { hammer: 1 } }, 'anvil')).toBe(true)
    expect(getAnvilBlocker({ ...s, ingots: 1e9 })).toBe('locked')
    expect(getAnvilBlocker({ ...s, ingots: 1e9, tools: { hammer: 1 } })).toBeNull()
  })

  it('a section once shown stays, even after passing the forge on', () => {
    const s = createInitialState(0)
    const shown = { ...s, guide: { ...s.guide, revealed: ['armory' as const] } }
    expect(isSectionOpen(shown, 'armory')).toBe(true)
    // v0.12: copper (the stock) comes from the mine now.
    expect(newSections({ ...s, totalProduced: BALANCE.armory.unlockAt })).toEqual(['upgrades', 'armory'])
  })

  it('the engine records what appeared, and keeps it through a retirement', () => {
    const { engine, clock } = makeEngine()
    live(engine).totalProduced = BALANCE.armory.unlockAt
    clock.t += 100
    engine.tick(clock.t)
    expect(live(engine).guide.revealed).toEqual(['upgrades', 'armory'])
  })
})

describe('goals for the first hour', () => {
  it('go one after the other', () => {
    const s = createInitialState(0)
    expect(GOALS[currentGoal(s)].id).toBe('strike')
    const struck = { ...s, totalClicks: 20 }
    expect(GOALS[currentGoal(struck)].id).toBe('apprentice')
    const hired = { ...struck, producers: { ...s.producers, apprentice: 5 } }
    expect(GOALS[currentGoal(hired)].id).toBe('upgrade')
  })

  it('never go back once done', () => {
    const s = createInitialState(0)
    const later = { ...s, guide: { ...s.guide, goal: 3 } }
    expect(currentGoal(later)).toBe(3) // fewer apprentices now doesn't bring the goal back
  })

  it('end after the last one', () => {
    const s = createInitialState(0)
    expect(currentGoal({ ...s, guide: { ...s.guide, goal: GOALS.length } })).toBe(GOALS.length)
  })

  it('the engine moves the goal on', () => {
    const { engine, clock } = makeEngine()
    for (let i = 0; i < 20; i++) engine.click()
    clock.t += 100
    engine.tick(clock.t)
    expect(GOALS[live(engine).guide.goal].id).toBe('apprentice')
  })
})

describe('the tutorial', () => {
  it('remembers the bubbles read, and can start over', () => {
    const { engine } = makeEngine()
    engine.seeTip('strike')
    expect(live(engine).guide.tips).toEqual(['strike'])
    engine.seeTip('strike')
    expect(live(engine).guide.tips).toEqual(['strike'])
    engine.replayTips()
    expect(live(engine).guide.tips).toEqual([])
  })

  it('with the tutorial skipped, a notice tells of a new section', () => {
    const { engine, clock } = makeEngine()
    engine.seeTip(ALL_TIPS)
    live(engine).totalProduced = BALANCE.armory.unlockAt
    clock.t += 100
    engine.tick(clock.t)
    const titles = engine.getSnapshot().toasts.filter((t) => t.kind === 'info').map((t) => t.title)
    expect(titles).toContain('The armory')
  })

  it('without it skipped, the bubbles do the telling: no notice', () => {
    const { engine, clock } = makeEngine()
    live(engine).totalProduced = BALANCE.armory.unlockAt
    clock.t += 100
    engine.tick(clock.t)
    expect(engine.getSnapshot().toasts.some((t) => t.title === 'The armory')).toBe(false)
  })
})

describe('the merchant waits for gold to spend', () => {
  it('does not count down before the tools are open', () => {
    const { engine, clock } = makeEngine()
    const before = live(engine).merchant.nextVisitIn
    for (let i = 0; i < 10; i++) {
      clock.t += 4000
      engine.tick(clock.t)
    }
    expect(live(engine).merchant.nextVisitIn).toBe(before)
  })

  it('comes soon after the first Gold Coin', () => {
    const { engine, clock } = makeEngine()
    live(engine).totalGoldCoins = 1
    clock.t += 100
    engine.tick(clock.t)
    expect(live(engine).merchant.nextVisitIn).toBeLessThanOrEqual(MERCHANT.firstVisitSeconds)
  })
})

describe('saves', () => {
  it('keep the guide', () => {
    const s = createInitialState(T0)
    const saved = { ...s, guide: { revealed: ['upgrades' as const], tips: ['strike'], goal: 2, commission: 0 } }
    const { state } = parseSave(serializeState(saved, T0)!)
    expect(state?.guide).toEqual(saved.guide)
  })

  it('a save from before 0.9 shows what it reached; a veteran skips the tutorial', () => {
    const s = createInitialState(T0)
    const fresh = guideForOldSave({ ...s, totalProduced: 600 })
    expect(fresh.revealed).toEqual(['upgrades'])
    expect(fresh.tips).toEqual([])
    // v0.12: a real old save gets its mine first (mineForOldSave), which shows the stock too.
    const veteran = guideForOldSave({ ...s, totalProduced: 5e6, mine: mineForOldSave({ ...s, totalProduced: 5e6 }) })
    expect(veteran.revealed).toEqual(['upgrades', 'stock', 'armory', 'mine'])
    expect(veteran.tips).toEqual([ALL_TIPS])
  })

  it('a save without a guide gets one when loaded', () => {
    const s = createInitialState(T0)
    const raw = JSON.parse(serializeState({ ...s, totalProduced: 5e6 }, T0)!)
    delete raw.guide
    const { state } = parseSave(JSON.stringify(raw))
    expect(state?.guide.tips).toEqual([ALL_TIPS])
  })
})
