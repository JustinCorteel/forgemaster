import { describe, expect, it } from 'vitest'
import { PRODUCER_MAP } from '../src/data/producers'
import { withDerivedValues } from '../src/systems/production'
import {
  gainOfAnvil,
  gainOfTool,
  gainOfUpgrade,
  gainOfWorkers,
  getBreakdown,
  getOutput,
  isGainShown,
} from '../src/systems/preview'
import { createInitialState } from '../src/systems/saveSystem'
import type { GameState } from '../src/types/game'

// v0.9: what a purchase changes, and where the production comes from.

const forge = (patch: Partial<GameState> = {}): GameState => withDerivedValues({ ...createInitialState(0), ...patch })

describe('what a purchase changes', () => {
  it('the first worker: so much per second, no percentage of nothing', () => {
    const g = gainOfWorkers(forge(), 'apprentice', 1)
    expect(g.perSecond).toBeCloseTo(PRODUCER_MAP.apprentice.baseProduction)
    expect(g.perSecondRatio).toBeNull()
  })

  it('one more of ten workers is +10% of their part', () => {
    const s = forge({ producers: { apprentice: 10 } })
    const g = gainOfWorkers(s, 'apprentice', 1)
    expect(g.perSecondRatio).toBeCloseTo(0.1)
    expect(gainOfWorkers(s, 'apprentice', 10).perSecondRatio).toBeCloseTo(1)
  })

  it('a Striker adds to every strike, not to the production', () => {
    const g = gainOfWorkers(forge(), 'striker', 1)
    expect(g.perSecond).toBe(0)
    expect(g.perStrike).toBeCloseTo(PRODUCER_MAP.striker.clickBonus ?? 0)
    expect(g.perStrikeRatio).toBeGreaterThan(0)
  })

  it('a ×2 on strikes doubles the blow', () => {
    const g = gainOfUpgrade(forge(), 'steel_hammer')
    expect(g.perStrikeRatio).toBeCloseTo(1)
    expect(g.perSecond).toBe(0)
  })

  it('the anvil and the hammer make the forge stronger', () => {
    const s = forge({ producers: { apprentice: 10 }, tools: { hammer: 0 } })
    expect(gainOfAnvil(s).perSecond).toBeGreaterThan(0)
    expect(gainOfAnvil(s).perStrike).toBeGreaterThan(0)
    expect(gainOfTool(s, 'hammer').perStrikeRatio).toBeGreaterThan(0)
  })

  it('tiny gains are not shown', () => {
    expect(isGainShown(0, null)).toBe(false)
    expect(isGainShown(1, null)).toBe(true)
    expect(isGainShown(0.001, 0.0001)).toBe(false)
    expect(isGainShown(5, 0.02)).toBe(true)
  })
})

describe('the production sheet', () => {
  const s = forge({
    producers: { apprentice: 12, blacksmith: 4, striker: 3 },
    purchasedUpgrades: ['steel_hammer'],
    anvil: 3,
    tools: { hammer: 2 },
  })
  const b = getBreakdown(s)

  it('adds up to the production', () => {
    const sum = b.workers.reduce((total, w) => total + w.perSecond, 0)
    expect(sum).toBeCloseTo(s.productionPerSecond)
    expect(b.perSecond).toBeCloseTo(s.productionPerSecond)
    expect(b.workers.reduce((total, w) => total + w.share, 0)).toBeCloseTo(1)
    const product = b.production.reduce((p, f) => p * f.value, b.workersBase)
    expect(product).toBeCloseTo(s.productionPerSecond)
  })

  it('lists the best workers first, and only the ones that produce', () => {
    expect(b.workers.map((w) => w.id)).not.toContain('striker')
    for (let i = 1; i < b.workers.length; i++) expect(b.workers[i - 1].perSecond).toBeGreaterThanOrEqual(b.workers[i].perSecond)
  })

  it('a strike is the blow, the Strikers and a share of production', () => {
    const st = b.strike
    expect(st.factors.reduce((p, f) => p * f.value, st.base)).toBeCloseTo(st.blow)
    expect(st.blow + st.strikers).toBeCloseTo(s.clickPower)
    expect(st.blow + st.strikers + st.fromProduction).toBeCloseTo(getOutput(s).perStrike)
    expect(st.factors.map((f) => f.id)).toEqual(['upgrades', 'tools', 'anvil'])
  })

  it('leaves out multipliers that do nothing', () => {
    expect(getBreakdown(forge()).production).toEqual([])
  })
})
