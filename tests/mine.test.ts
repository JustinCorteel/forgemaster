import { describe, expect, it } from 'vitest'
import { MINE, MINE_GEAR_MAP, MINE_LAYER_MAP } from '../src/data/mine'
import { PRODUCER_MAP } from '../src/data/producers'
import { getOrderingClients } from '../src/systems/armory'
import { GameEngine } from '../src/systems/engine'
import { currentGoal, GOALS, isSectionOpen } from '../src/systems/guide'
import { getMaterialRates, isMaterialDiscovered } from '../src/systems/materials'
import {
  createMine,
  getForgeDemand,
  getGearCost,
  getLiftCapacity,
  getLiftCost,
  getMineFlow,
  getMinerCost,
  getMinerTierMultiplier,
  MINE_MAX_DEPTH,
  mineForOldSave,
  openedMine,
} from '../src/systems/mine'
import { getProductionPerSecond, withDerivedValues } from '../src/systems/production'
import { createInitialState, createMemoryStorage, parseSave, serializeState, validateState } from '../src/systems/saveSystem'
import type { GameState, MineState } from '../src/types/game'
import { deepMine } from './helpers/mine'

const T0 = 1_700_000_000_000

function makeEngine(storage = createMemoryStorage(), start = T0, random: () => number = () => 0.5) {
  const clock = { t: start }
  const engine = new GameEngine({ storage, now: () => clock.t, random, attachToDocument: false })
  return { engine, clock }
}

const live = (engine: GameEngine) => engine.debugState as unknown as GameState

const mineWith = (patch: Partial<MineState>): MineState => ({ ...openedMine(), ...patch })

describe('the flow of the mine', () => {
  it('a closed mine changes nothing: the forge works its own scrap', () => {
    const s = { ...createInitialState(0), producers: { apprentice: 10, blacksmith: 5 } }
    expect(getMineFlow(s).ironEffect).toBe(1)
    expect(withDerivedValues(s).productionPerSecond).toBeCloseTo(getProductionPerSecond(s.producers, []))
  })

  it('each worker asks iron for what it forges: artisans raw, machines quality, Strikers none', () => {
    const base = (id: string) => PRODUCER_MAP[id].baseProduction
    const demand = getForgeDemand({ apprentice: 10, blacksmith: 5, striker: 30, mechanical_hammer: 4, forge_golem: 2 })
    expect(demand.raw).toBeCloseTo((10 * base('apprentice') + 5 * base('blacksmith')) / MINE.ingotsPerIron)
    expect(demand.quality).toBeCloseTo((4 * base('mechanical_hammer') + 2 * base('forge_golem')) / MINE.ingotsPerIron)
    // Its own upgrades count: a worker that forges twice as much asks twice the iron.
    const doubled = getForgeDemand({ apprentice: 10 }, { production: 1, producer: { apprentice: 2 } })
    expect(doubled.raw).toBeCloseTo((20 * base('apprentice')) / MINE.ingotsPerIron)
  })

  it('each kind of worker takes its own iron, scrap fills the rest', () => {
    // 200 apprentices forge 8 ingots/s, so ask 2 raw iron/s; 2 miners bring 1/s: half raw (×1.5), half scrap.
    const s = { producers: { apprentice: 200 }, mine: mineWith({ miners: { raw_iron: 2 } }) }
    const flow = getMineFlow(s)
    expect(flow.iron.raw).toEqual({ demand: expect.closeTo(2), used: expect.closeTo(1), multiplier: expect.closeTo((1 * 1.5 + 1 * 1) / 2) })
    expect(flow.iron.quality).toEqual({ demand: 0, used: 0, multiplier: 1 })
    // Quality iron does not stand in for raw iron: the artisans keep only what the seam sends…
    const deep = getMineFlow({ producers: { apprentice: 200 }, mine: { ...deepMine(), miners: { raw_iron: 2, quality_iron: 10 } } })
    expect(deep.iron.raw.multiplier).toBeCloseTo(1.25)
    // …and raw iron does not feed the machines.
    const machines = getMineFlow({ producers: { mechanical_hammer: 20 }, mine: { ...deepMine(), miners: { raw_iron: 10 } } })
    expect(machines.iron.quality.multiplier).toBe(1)
    expect(machines.iron.raw.demand).toBe(0)
  })

  it('the whole forge: each worker weighed by its own iron', () => {
    // As much output from artisans as from machines: artisans ×1.5, machines ×2.5 → ×2 overall.
    const hammer = PRODUCER_MAP.mechanical_hammer.baseProduction
    const apprentice = PRODUCER_MAP.apprentice.baseProduction
    const apprentices = 100
    const hammers = Math.round((apprentices * apprentice) / hammer)
    const mine = { ...deepMine(), lift: 40, miners: { raw_iron: 100, quality_iron: 100 } }
    const flow = getMineFlow({ producers: { apprentice: apprentices, mechanical_hammer: hammers }, mine })
    expect(flow.iron.raw.multiplier).toBeCloseTo(1.5)
    expect(flow.iron.quality.multiplier).toBeCloseTo(2.5)
    const share = (apprentices * apprentice) / (apprentices * apprentice + hammers * hammer)
    expect(flow.ironEffect).toBeCloseTo(share * 1.5 + (1 - share) * 2.5)
    expect(getProductionPerSecond({ apprentice: apprentices, mechanical_hammer: hammers }, [], 0, 1, { raw: 1.5, quality: 2.5 })).toBeCloseTo(
      (apprentices * apprentice + hammers * hammer) * flow.ironEffect,
    )
  })

  it('the lift carries a share of every gallery when it cannot keep up', () => {
    const mine = { ...deepMine(), lift: 1, miners: { raw_iron: 4, copper: 4, quality_iron: 0 } }
    const flow = getMineFlow({ producers: {}, mine })
    expect(flow.load).toBeCloseTo(4 * 0.5 + 4 * 0.3)
    expect(flow.liftCapacity).toBeCloseTo(MINE.lift.capacity)
    expect(flow.liftShare).toBeCloseTo(MINE.lift.capacity / flow.load)
    expect(flow.delivered.copper).toBeCloseTo(4 * 0.3 * flow.liftShare)
  })

  it('miners extract ×2 at 10, 25, 50 and 100; pickaxes ×2 a level; cable ×2 for the lift', () => {
    expect([9, 10, 25, 50, 100].map(getMinerTierMultiplier)).toEqual([1, 2, 4, 8, 16])
    const flow = getMineFlow({ producers: {}, mine: mineWith({ miners: { raw_iron: 10 }, gear: { pickaxes: 2 }, lift: 30 }) })
    expect(flow.extraction.raw_iron).toBeCloseTo(10 * 0.5 * 2 * 4)
    expect(getLiftCapacity(mineWith({ lift: 3, gear: { cable: 1 } }))).toBeCloseTo(MINE.lift.capacity * MINE.lift.growth ** 2 * 2)
  })

  it('prices: miners ×1.15 each, the lift by its growth, gear asks a material from level 2', () => {
    expect(getMinerCost(MINE_LAYER_MAP.copper, 2)).toBeCloseTo(1500 * 1.15 ** 2)
    expect(getLiftCost(2)).toBe(MINE.lift.cost)
    expect(getLiftCost(4)).toBeCloseTo(MINE.lift.cost * MINE.lift.costGrowth ** 2)
    const pick = MINE_GEAR_MAP.pickaxes
    expect(getGearCost(pick, 1)).toEqual({ ingots: pick.ingots, material: null })
    expect(getGearCost(pick, 3)).toEqual({
      ingots: pick.ingots * pick.ingotGrowth ** 2,
      material: { id: 'copper', amount: Math.round(pick.material!.amount * pick.material!.growth) },
    })
  })
})

describe('materials from the mine', () => {
  it('copper and steel are found with their layer', () => {
    const shallow = mineWith({ depth: 39 })
    expect(isMaterialDiscovered('copper', { totalProduced: 1e9, mine: shallow })).toBe(false)
    expect(isMaterialDiscovered('copper', { totalProduced: 0, mine: { ...shallow, depth: 40 } })).toBe(true)
    expect(isMaterialDiscovered('steel', { totalProduced: 0, mine: { ...shallow, depth: 119 } })).toBe(false)
    expect(isMaterialDiscovered('steel', { totalProduced: 0, mine: deepMine() })).toBe(true)
  })

  it('the furnaces smelt what arrives, up to what they could make', () => {
    const base = { ...createInitialState(0), producers: { improved_furnace: 10 } }
    // Plenty of ore: their own limit (0.2/s each).
    expect(getMaterialRates({ ...base, mine: deepMine() }).copper).toBeCloseTo(2)
    // 2 copper miners bring 0.6 ore/s: that is all they get.
    expect(getMaterialRates({ ...base, mine: { ...deepMine(), miners: { copper: 2 } } }).copper).toBeCloseTo(0.6)
  })

  it('quality iron makes steel without leaving the forge any less', () => {
    const producers = { apprentice: 10, industrial_workshop: 10 }
    const mine = { ...deepMine(), miners: { quality_iron: 5 } }
    const flow = getMineFlow({ producers, mine })
    // 5 miners: 2 quality iron/s, a little more than the workshops (machines) ask: they have all they need…
    expect(flow.iron.quality.demand).toBeLessThan(2)
    expect(flow.iron.quality.used).toBeCloseTo(flow.iron.quality.demand)
    expect(flow.iron.quality.multiplier).toBeCloseTo(2.5)
    // …and the workshops still turn it into steel (2 for 1, up to 0.1/s each).
    expect(getMaterialRates({ ...createInitialState(0), producers, mine }).steel).toBeCloseTo(1)
    expect(getMaterialRates({ ...createInitialState(0), producers: { industrial_workshop: 10 }, mine }).steel).toBeCloseTo(1)
  })
})

describe('the mine in the engine', () => {
  it('reopens once the anvil is reforged, with one miner at the iron seam', () => {
    const { engine } = makeEngine()
    expect(engine.openMine()).toBe(false)
    live(engine).anvil = 1
    expect(isSectionOpen(live(engine), 'mine')).toBe(true)
    expect(engine.openMine()).toBe(true)
    expect(live(engine).mine).toMatchObject({ open: true, depth: 10, miners: { raw_iron: 1 } })
    expect(engine.openMine()).toBe(false)
  })

  it('raw iron lifts the artisans’ production', () => {
    const { engine } = makeEngine()
    const s = live(engine)
    s.anvil = 1
    // 200 apprentices ask 2 raw iron/s: the first miner covers a quarter of it.
    s.producers = { apprentice: 200 }
    s.ingots = 1e6
    s.totalProduced = 1e6
    engine.openMine()
    const before = live(engine).productionPerSecond
    engine.setBuyMode(10)
    expect(engine.buyMiners('raw_iron')).toBe(true)
    expect(live(engine).mine.miners.raw_iron).toBe(11)
    expect(engine.getSnapshot().mine.flow.iron.raw.multiplier).toBeCloseTo(1.5)
    expect(engine.getSnapshot().mine.flow.ironEffect).toBeCloseTo(1.5)
    expect(live(engine).productionPerSecond).toBeCloseTo(before * (1.5 / ((0.5 * 1.5 + 1.5 * 1) / 2)))
  })

  it('miners dig down, a layer reached opens its gallery and finds its material', () => {
    const { engine, clock } = makeEngine()
    const s = live(engine)
    s.anvil = 1
    s.producers = { improved_furnace: 5 }
    engine.openMine()
    live(engine).mine.miners.raw_iron = 40 // 0.4 m/s once recalculated
    live(engine).ingots = 1e6
    live(engine).totalProduced = 1e6
    engine.buyMiners('raw_iron') // 41 miners: 0.41 m/s
    for (let i = 0; i < 100; i++) {
      clock.t += 1000
      engine.tick(clock.t)
    }
    const mine = live(engine).mine
    expect(mine.depth).toBeGreaterThanOrEqual(40)
    expect(mine.miners.copper).toBe(1)
    expect(isMaterialDiscovered('copper', live(engine))).toBe(true)
  })

  it('a pickaxe strike digs; one in 400 breaks a geode', () => {
    const lucky = makeEngine(createMemoryStorage(), T0, () => 0)
    live(lucky.engine).anvil = 1
    lucky.engine.openMine()
    live(lucky.engine).productionPerSecond = 10
    const { dug, geode } = lucky.engine.strikeRock()
    expect(dug).toBeCloseTo(MINE.digPerStrike)
    expect(geode).toBeGreaterThan(0)
    expect(live(lucky.engine).mine.strikes).toBe(1)
  })

  it('the lift and gear are bought with ingots, then materials', () => {
    const { engine } = makeEngine()
    const s = live(engine)
    s.anvil = 1
    engine.openMine()
    live(engine).ingots = 1e9
    live(engine).totalProduced = 1e9
    expect(engine.buyLift()).toBe(true)
    expect(live(engine).mine.lift).toBe(2)
    expect(engine.buyGear('pickaxes')).toBe(true)
    expect(engine.buyGear('pickaxes')).toBe(false) // level 2 needs copper
    live(engine).materials = { copper: 1000 }
    expect(engine.buyGear('pickaxes')).toBe(true)
    expect(live(engine).materials.copper).toBe(850)
    expect(live(engine).mine.gear.pickaxes).toBe(2)
  })

  it('a rich vein sparkles; tapped, its gallery runs rich for a minute', () => {
    const { engine, clock } = makeEngine()
    const s = live(engine)
    s.anvil = 1
    s.producers = { apprentice: 100 }
    engine.openMine()
    live(engine).mine = { ...live(engine).mine, miners: { raw_iron: 4 }, lift: 10 }
    live(engine).ingots = 1e9
    live(engine).totalProduced = 1e9
    engine.buyLift() // recalculates
    clock.t += 100
    engine.tick(clock.t)
    clock.t += MINE.richVein.delayMs[1] + 1000
    engine.tick(clock.t)
    // The miners dug while the page was idle: the vein may be in the copper gallery.
    const layer = engine.getSnapshot().mine.richVein!.layer
    const before = engine.getSnapshot().mine.flow.extraction[layer]
    expect(before).toBeGreaterThan(0)
    expect(engine.tapRichVein()).toBe(true)
    expect(engine.getSnapshot().mine.flow.extraction[layer]).toBeCloseTo(before * MINE.richVein.multiplier)
    clock.t += MINE.richVein.durationMs + 100
    engine.tick(clock.t)
    expect(engine.getSnapshot().mine.richVein).toBeNull()
    expect(engine.getSnapshot().mine.flow.extraction[layer]).toBeCloseTo(before)
  })

  it('a cave-in shored in time holds; ignored, the gallery stops for 2 minutes', () => {
    const { engine, clock } = makeEngine()
    live(engine).anvil = 1
    engine.openMine()
    clock.t += 100
    engine.tick(clock.t)
    clock.t += MINE.caveIn.delayMs[1] + 1000
    engine.tick(clock.t)
    expect(engine.getSnapshot().mine.caveIn?.layer).toBe('raw_iron')
    expect(engine.shoreCaveIn()).toBe(true)
    expect(engine.getSnapshot().mine.caveIn).toBeNull()
    clock.t += MINE.caveIn.delayMs[1] + 1000
    engine.tick(clock.t)
    // The miners dug while the page was idle: the next cave-in may hit the copper gallery.
    const layer = engine.getSnapshot().mine.caveIn!.layer
    clock.t += MINE.caveIn.windowMs + 100
    engine.tick(clock.t)
    expect(engine.getSnapshot().mine.caveIn?.downUntil).toBeGreaterThan(clock.t)
    expect(engine.getSnapshot().mine.flow.extraction[layer]).toBe(0)
    clock.t += MINE.caveIn.downMs + 100
    engine.tick(clock.t)
    expect(engine.getSnapshot().mine.caveIn).toBeNull()
    expect(engine.getSnapshot().mine.flow.extraction[layer]).toBeGreaterThan(0)
  })

  it('miners keep digging while you are away', () => {
    const storage = createMemoryStorage()
    const first = makeEngine(storage)
    live(first.engine).anvil = 1
    first.engine.openMine()
    live(first.engine).mine.miners.raw_iron = 10 // 0.5 m/s once recalculated
    live(first.engine).ingots = 1e6
    live(first.engine).totalProduced = 1e6
    first.engine.buyLift()
    first.engine.save(first.clock.t)
    const { engine } = makeEngine(storage, first.clock.t + 60_000)
    expect(live(engine).mine.depth).toBeGreaterThan(10)
    expect(live(engine).mine.depth).toBeLessThanOrEqual(MINE_MAX_DEPTH)
  })

  it('an heir finds grandfather’s mine open again, from the iron seam', () => {
    const { engine } = makeEngine()
    const s = live(engine)
    s.anvil = 1
    engine.openMine()
    const st = live(engine)
    st.mine = deepMine()
    st.totalProduced = 2e9
    st.ingots = 1e9
    expect(engine.retire()).toBeGreaterThan(0)
    expect(live(engine).mine).toEqual(openedMine())
  })
})

describe('the guide and the armory', () => {
  it('two goals after the anvil: reopen the mine, dig to the copper vein', () => {
    const ids = GOALS.map((g) => g.id)
    expect(ids.slice(ids.indexOf('anvil'), ids.indexOf('anvil') + 4)).toEqual(['anvil', 'mine', 'copperVein', 'million'])
    const s = { ...createInitialState(0), anvil: 1, armory: { ...createInitialState(0).armory, delivered: 1 }, tools: { bellows: 1 } }
    const ready = {
      ...s,
      totalClicks: 20,
      producers: { apprentice: 5, blacksmith: 1 },
      purchasedUpgrades: ['steel_hammer'],
      productionPerSecond: 10,
      totalProduced: 30_000,
    }
    expect(GOALS[currentGoal(ready)].id).toBe('mine')
    expect(GOALS[currentGoal({ ...ready, mine: openedMine() })].id).toBe('copperVein')
    expect(GOALS[currentGoal({ ...ready, mine: mineWith({ depth: 40 }) })].id).toBe('million')
  })

  it('a customer who asks for copper only comes once copper is made', () => {
    expect(getOrderingClients(1e5, {}).every((c) => !c.material)).toBe(true)
    expect(getOrderingClients(1e5, { copper: 1 }).some((c) => c.material?.id === 'copper')).toBe(true)
  })
})

describe('saves', () => {
  it('keep the mine', () => {
    const s = { ...createInitialState(T0), totalProduced: 1e6, mine: deepMine() }
    expect(parseSave(serializeState(s, T0)!).state?.mine).toEqual(deepMine())
  })

  it('a save from before the mine that had copper finds it open, keeping its copper and steel', () => {
    const fresh = mineForOldSave({ totalProduced: 5_000, producers: {}, purchasedUpgrades: [] })
    expect(fresh).toEqual(createMine())
    const old = { totalProduced: 5e6, producers: { improved_furnace: 30, industrial_workshop: 12 }, purchasedUpgrades: [] }
    const mine = mineForOldSave(old)
    expect(mine.open).toBe(true)
    expect(mine.depth).toBe(MINE_MAX_DEPTH)
    const rates = getMaterialRates({ ...createInitialState(0), ...old, mine })
    expect(rates.copper).toBeCloseTo(30 * 0.2)
    expect(rates.steel).toBeCloseTo(12 * 0.1)
    const raw = JSON.parse(serializeState({ ...createInitialState(T0), ...old, ingots: 0 }, T0)!)
    delete raw.mine
    expect(parseSave(JSON.stringify(raw)).state?.mine).toEqual(mine)
  })

  it('reject a broken mine', () => {
    const s = { ...createInitialState(T0), mine: { ...deepMine(), lift: 0 } }
    expect(serializeState(s, T0)).toBeNull()
  })
})

describe('v0.12.1: the iron follows the forge’s output', () => {
  const bigForge = (): GameState => ({
    ...createInitialState(T0),
    producers: { apprentice: 300, blacksmith: 200, improved_furnace: 100, mechanical_hammer: 120, industrial_workshop: 80 },
    purchasedUpgrades: [],
    mine: { ...deepMine(), miners: { raw_iron: 12, copper: 10, quality_iron: 5 }, lift: 6, gear: {} },
  })

  it('a forge twice as big asks twice the iron', () => {
    const one = getForgeDemand({ apprentice: 100, mechanical_hammer: 50 })
    const two = getForgeDemand({ apprentice: 200, mechanical_hammer: 100 })
    expect(two.raw).toBeCloseTo(one.raw * 2)
    expect(two.quality).toBeCloseTo(one.quality * 2)
  })

  it('a mine from a 0.12.0 save is topped up to cover its forge, and keeps what it had', () => {
    const raw = JSON.parse(serializeState(bigForge(), T0)!) as Record<string, unknown>
    raw.gameVersion = '0.12.0'
    const state = validateState(raw)!
    const flow = getMineFlow(state)
    expect(flow.iron.raw.multiplier).toBeCloseTo(1.5)
    expect(flow.iron.quality.multiplier).toBeCloseTo(2.5)
    expect(flow.liftShare).toBeCloseTo(1)
    for (const [id, n] of Object.entries(bigForge().mine.miners)) expect(state.mine.miners[id]).toBeGreaterThanOrEqual(n)
  })

  it('a save from this version is left as it is', () => {
    const raw = JSON.parse(serializeState(bigForge(), T0)!) as Record<string, unknown>
    const state = validateState(raw)!
    expect(state.mine).toEqual(bigForge().mine)
  })
})
