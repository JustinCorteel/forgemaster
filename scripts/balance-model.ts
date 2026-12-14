/**
 * Balance model used by `npm run simulate`: a bot plays FORGEMASTER on a set of data
 * (workers, upgrades, tools, armory) and records the pacing.
 *
 * The bot buys whatever pays for itself fastest (worker or upgrade), clicks at a fixed
 * rate, delivers armory orders as soon as it can afford them and buys the cheapest tool
 * level it can afford. Random events and offline time are ignored, so a human typically
 * takes about 1.5× longer.
 */
import { BALANCE } from '../src/data/balance'
import { TOOLS } from '../src/data/tools'
import {
  canDeliverOrder,
  completeOrder,
  EMPTY_ARMORY,
  gainReputation,
  getCoinDropValue,
  getStrikeReputation,
} from '../src/systems/armory'
import { addMaterials, isMaterialDiscovered } from '../src/systems/materials'
import { ANVIL } from '../src/data/anvil'
import { getAnvilEffects, getAnvilLevelCost } from '../src/systems/anvil'
import { getUnitPrice } from '../src/systems/economy'
import { getNextToolLevel, getToolEffects, getToolLevel, type ToolEffects } from '../src/systems/tools'
import type { ArmoryState, ProducerDef, ScrollDef, UpgradeDef } from '../src/types/game'
import { JACKPOTS } from '../src/data/luck'
import { MERCHANT, SCROLL_MAP, SCROLLS } from '../src/data/merchant'
import { getDiscoveredMaterials } from '../src/systems/materials'
import { createLegacy } from '../src/systems/legacy'
import { drawOffer, scrollCoins, scrollMaterial, scrollWorkers } from '../src/systems/merchant'
import { GUILD_UPGRADES } from '../src/data/guild'
import { RELIC_DROPS, relicChance } from '../src/data/relics'
import { getGuildCost, getGuildEffects } from '../src/systems/guild'
import { getRelicBoosts, rollRelic } from '../src/systems/relics'
import { HAMMER, RUNE_MAP, type RuneId } from '../src/data/hammer'
import { getSocketCount, getWeightCost } from '../src/systems/hammer'
import { MINE_GEAR, MINE_LAYERS } from '../src/data/mine'
import {
  createMine,
  digMine,
  getGearCost,
  getGearLevel,
  getLiftCost,
  getMineFlow,
  getMinerCost,
  getOreSupply,
  isLayerOpen,
  MINED_MATERIALS,
  openedMine,
  type MineFlow,
} from '../src/systems/mine'
import type { MineState } from '../src/types/game'

export interface Profile {
  name: string
  clicksPerSecond: number
  /** Combo tier bonus held while clicking (0.5 = White heat). */
  comboBonus: number
  /** v0.9.1: runes this player sets in the hammer, first choice first. */
  runes?: RuneId[]
}

export const PROFILES: Profile[] = [
  // The Rune of Temper pays for time away, which the bot never takes: it is left out here.
  { name: 'active (4 clicks/s, combo)', clicksPerSecond: 4, comboBonus: 0.5, runes: ['elan', 'finisher', 'hammering'] },
  { name: 'casual (1 click/s)', clicksPerSecond: 1, comboBonus: 0, runes: ['hammering'] },
  { name: 'idle (1 click every 10 s)', clicksPerSecond: 0.1, comboBonus: 0, runes: [] },
]

export interface Economy {
  producers: readonly ProducerDef[]
  upgrades: readonly UpgradeDef[]
}

export interface SimOptions {
  milestones: number[]
  /** Exploration only: how Strikers' bonus is multiplied (default: like the game). */
  strikerMode?: 'all' | 'upgrades' | 'flat'
  maxSeconds: number
  /** Print every upgrade and every first worker as it is bought. */
  timeline?: boolean
  /** v0.9.3: false to keep every rune at level 1 (to measure what the levels add). */
  runeLevels?: boolean
  /** v0.9.3: called every 30 minutes with the material stock and rates (to price rune levels). */
  onHalfHour?: (s: { t: number; total: number; materials: Record<string, number>; rates: Record<string, number> }) => void
  /** Legacy boosts of this run (Embers earned and Old Masters); neutral by default. */
  legacy?: Partial<SimLegacy>
  /** Ends the run early (the bot passes the forge on). Checked every simulated second. */
  stopWhen?: (s: { t: number; total: number; pps: number; income: number }) => boolean
  /** v0.7: relics the lineage already has when the run starts. */
  relics?: string[]
  /** Exploration (v0.7.6): at each merchant visit, what the Guild Workers scroll would give. */
  onMerchant?: (visit: MerchantProbe) => void
}

export interface MerchantProbe {
  t: number
  total: number
  bank: number
  pps: number
  clicking: number
  /** The workers the scroll gives, their price and how much production they add (0.05 = +5%). */
  workers: { id: string; count: number; cost: number; gain: number } | null
  /** What the bot reckons each scroll is worth, in ingots (workers excepted: see `workers`). */
  worth: Record<string, number>
}

/** The parts of systems/legacy.ts LegacyBoosts the bot plays with. */
export interface SimLegacy {
  production: number
  strike: number
  workerPrice: number
  startIngots: number
  materials: number
  orderCoins: number
}

const BLESSING = (() => {
  const e = SCROLL_MAP.forge_blessing.effect
  return e.type === 'blessing' ? e.value : 0
})()

const NO_LEGACY: SimLegacy = { production: 1, strike: 1, workerPrice: 1, startIngots: 0, materials: 1, orderCoins: 0 }

export interface SimResult {
  milestoneTimes: (number | null)[]
  endTime: number
  upgradesBought: number
  /** Longest stretch without buying any upgrade. */
  longestUpgradeWait: number
  /** Longest stretch without buying anything (worker or upgrade), and when it ended. */
  longestPurchaseWait: number
  longestPurchaseWaitEnd: number
  ordersDelivered: number
  coinsEarned: number
  toolsMaxedAt: number | null
  toolLevels: string
  clickShareAtEnd: number
  /** When the first unit of each worker was bought. */
  firstBought: Record<string, number>
  ownedAtEnd: Record<string, number>
  /** Every hour: the best payback (seconds) among everything on sale, i.e. how worthwhile buying feels. */
  hourlyBestPayback: number[]
  /** Income per second when each milestone was reached. */
  milestoneIncome: (number | null)[]
  /** Passive production per second (what offline time pays from) when each milestone was reached. */
  milestoneProduction: (number | null)[]
  /** Gold Coins minted from gold. */
  coinsMinted: number
  anvilLevel: number
  /** When each anvil form was reached (by form id). */
  anvilForms: Record<string, number>
  /** v0.7.4: share of income from the steel rhythm and the crystal song, at each new form and each form's last level. */
  anvilPowers: { t: number; level: number; rhythm: number; song: number }[]
  /** Workers bought only to reach the next tier. */
  pushes: number
  /** Worker tier upgrades bought, by id. */
  tiersBought: string[]
  /** Ingots produced in the run (including the heir's purse). */
  totalProduced: number
  /** Scrolls the bot took from the merchant, by id. */
  scrollsTaken: Record<string, number>
  blessings: number
  /** Ingots from Golden Sparks and Starfalls (expected value). */
  jackpotIngots: number
  /** v0.7: Guild Hall levels at the end, and when it opened. */
  guildLevels: Record<string, number>
  guildOpenedAt: number | null
  /** v0.7: relics found during the run, with the time each one was found. */
  relicsFound: { id: string; t: number }[]
  /** Gold Coins left unspent at the end. */
  coinsAtEnd: number
  /** v0.12: the mine: when it opened, when each layer was reached, and how it stood at the end. */
  mine: { openedAt: number | null; layers: Record<string, number>; end: MineState; iron: { raw: number; quality: number; effect: number }; spent: number }
}

interface Fx {
  click: number
  production: number
  share: number
  producer: Record<string, number>
  material: Record<string, number>
}

/** Deterministic random numbers, so runs are comparable. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** How the game multiplies Strikers' bonus (keep in sync with systems/production.ts). */
const STRIKER_MODE: 'all' | 'upgrades' | 'flat' = 'flat'

export const fmtTime = (s: number | null): string => {
  if (s === null) return '—'
  const m = Math.floor(s / 60)
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`
}

export function simulate(economy: Economy, profile: Profile, options: SimOptions): SimResult {
  const { producers, upgrades } = economy
  const L: SimLegacy = { ...NO_LEGACY, ...options.legacy }
  const baseCostOf = (p: ProducerDef) => p.baseCost * L.workerPrice * R.workerPrice
  const random = mulberry32(42)
  const owned: Record<string, number> = {}
  const bought = new Set<string>()
  const tools: Record<string, number> = {}
  const fx: Fx = { click: 1, production: 1, share: 0, producer: {}, material: {} }
  let anvilLevel = 0
  // v0.9.1: the hammer's weight and the runes set in it.
  let weight = 0
  const runes = new Set<RuneId>()
  const rune = (id: RuneId) => runes.has(id)
  // v0.9.3: rune levels, and what each rune does at its level.
  const runeLevels: Partial<Record<RuneId, number>> = {}
  const runeValue = (id: RuneId) => RUNE_MAP[id].values[(runeLevels[id] ?? 1) - 1]
  // v0.6: the merchant's lasting gifts, and his visits.
  let blessings = 0
  let anvilDiscount = 0
  let merchantIn = MERCHANT.visitEverySeconds
  let merchantSeen = false
  let materialsFound = 0
  const scrollsTaken: Record<string, number> = {}
  let jackpotIngots = 0
  let anvilFx = getAnvilEffects(0)
  const anvilForms: Record<string, number> = {}
  const anvilPowers: SimResult['anvilPowers'] = []
  // v0.7: Guild Hall levels, relics found this run (on top of the lineage's), Starfalls owed.
  const guild: Record<string, number> = {}
  let guildFx = getGuildEffects(guild)
  let guildOpenedAt: number | null = null
  const relics: string[] = []
  const relicsFound: { id: string; t: number }[] = []
  let R = getRelicBoosts(options.relics ?? [])
  let starfallsOwed = 0
  let toolFx: ToolEffects = getToolEffects(tools)
  const armoryBonus = () => ({
    capacity: BALANCE.armory.capacity + toolFx.armoryCapacity,
    reputationFactor: toolFx.reputation,
    customerFactor: guildFx.customers,
    rarityLuck: guildFx.rarity * R.rarity,
  })
  let armory: ArmoryState = EMPTY_ARMORY
  let ingots = L.startIngots
  let total = L.startIngots
  let coins = 0
  let coinsEarned = 0
  let t = 0
  let lastUpgradeAt = 0
  let lastPurchaseAt = 0
  let longestUpgradeWait = 0
  let longestPurchaseWait = 0
  let longestPurchaseWaitEnd = 0
  let toolsMaxedAt: number | null = null
  let materials: Record<string, number> = {}
  let coinsMinted = 0
  // v0.12: grandfather's mine (opened with the first reforge, as the guide's goal asks).
  let mine: MineState = createMine()
  let mineOpenedAt: number | null = null
  const layersReached: Record<string, number> = {}
  let mineSpent = 0
  // v0.12.2: the forge's iron demand follows what each worker forges (its upgrades): fx.
  const flowOf = (m: MineState = mine): MineFlow => getMineFlow({ mine: m, producers: owned, effects: fx })
  const found = (material: string) => isMaterialDiscovered(material, { totalProduced: total, mine })
  const spent = { orders: 0, anvil: 0, matUpg: 0, buys: 0 }
  const materialRates = () => {
    const rates: Record<string, number> = {}
    for (const p of producers) {
      const n = owned[p.id]
      if (!n || !p.byproduct || !found(p.byproduct.material)) continue
      rates[p.byproduct.material] =
        (rates[p.byproduct.material] ?? 0) + n * p.byproduct.perSecond * (fx.producer[p.id] ?? 1) * (fx.material[p.byproduct.material] ?? 1)
    }
    // v0.12: copper and steel are smelted from the ore the mine sends up.
    const flow = flowOf()
    for (const id of Object.keys(rates)) {
      if (id in MINED_MATERIALS) rates[id] = Math.min(rates[id], getOreSupply(flow, id))
      rates[id] *= L.materials * guildFx.materials * R.materials
    }
    return rates
  }
  const milestoneTimes: (number | null)[] = options.milestones.map(() => null)
  const milestoneIncome: (number | null)[] = options.milestones.map(() => null)
  const milestoneProduction: (number | null)[] = options.milestones.map(() => null)
  const firstBought: Record<string, number> = {}
  const goal = options.milestones[options.milestones.length - 1]
  const hourlyBestPayback: number[] = []

  const evaluate = () => {
    let pps = 0
    let strikers = 0
    // v0.12.1: the artisans work raw iron, the machines quality iron.
    const ironFlow = mine.open ? flowOf().iron : null
    for (const p of producers) {
      const n = owned[p.id]
      if (!n) continue
      const m = fx.producer[p.id] ?? 1
      const iron = ironFlow && p.iron ? ironFlow[p.iron].multiplier : 1
      pps +=
        n * p.baseProduction * fx.production * m * anvilFx.productionMultiplier * L.production * (1 + BLESSING * blessings) *
        guildFx.production * R.production * iron
      if (p.clickBonus) strikers += n * p.clickBonus * m
    }
    const mode = options.strikerMode ?? STRIKER_MODE
    const strikerPart =
      mode === 'all' ? strikers * fx.click * toolFx.clickMultiplier : mode === 'upgrades' ? strikers * fx.click : strikers
    // v0.7 adamantite: a player striking about once a second keeps the combo at its first tier.
    const floorCombo = anvilFx.comboFloor && profile.clicksPerSecond >= 1 ? 1 + BALANCE.combo.tiers[0].bonus + toolFx.combo.bonus : 1
    const topCombo = profile.comboBonus > 0 ? 1 + profile.comboBonus + toolFx.combo.bonus : floorCombo
    // v0.9.1 Final Blow: the combo cycles from Hot iron up to White heat, 25 strikes, the last one
    // worth the rune's value in strikes; meanwhile it sits at Hot iron's bonus.
    const firstTier = 1 + BALANCE.combo.tiers[0].bonus + toolFx.combo.bonus
    const cycle = BALANCE.combo.tiers[1].threshold - BALANCE.combo.tiers[0].threshold
    const finishing = rune('finisher') && profile.comboBonus > 0
    const combo = finishing ? ((cycle - 1) * firstTier + runeValue('finisher') * topCombo) / cycle : topCombo
    // v0.9.1 Drive: the workers get the combo's bonus (Hot iron's, when the Final Blow keeps it there).
    const elan = rune('elan') && profile.comboBonus > 0 ? 1 + ((finishing ? firstTier : topCombo) - 1) * runeValue('elan') : 1
    const base =
      BALANCE.baseClickPower * fx.click * toolFx.clickMultiplier * anvilFx.strikeMultiplier * L.strike * guildFx.strike * R.strike +
      strikerPart +
      (fx.share + toolFx.clickProductionShare + anvilFx.share + weight * HAMMER.weight.perLevel) * pps
    const critical = 1 + anvilFx.critChance * (anvilFx.critMultiplier - 1)
    // v0.7 steel: in a steady rhythm (a strike at least every couple of seconds) every Nth strike rings.
    const rhythm =
      anvilFx.rhythmEvery > 0 && profile.clicksPerSecond >= 0.5 ? 1 + (anvilFx.rhythmMultiplier - 1) / anvilFx.rhythmEvery : 1
    // v0.7.4 crystal: N strikes fill it, then it sings S seconds (production ×M) and does not fill
    // meanwhile, so a player striking non-stop has it singing S / (S + N / clicks per second) of the time.
    const songUptime =
      anvilFx.songStrikes > 0 && profile.clicksPerSecond > 0
        ? anvilFx.songSeconds / (anvilFx.songSeconds + anvilFx.songStrikes / profile.clicksPerSecond)
        : 0
    const song = 1 + (anvilFx.songMultiplier - 1) * songUptime
    // The anvil striking on its own: no combo, no crits.
    const auto = anvilFx.autoPerSecond * anvilFx.autoPower * base
    // Golden Sparks and Starfalls, as their expected value per strike.
    const strike = base * combo * critical * rhythm
    const sp = JACKPOTS.spark
    const sf = JACKPOTS.starfall
    const jackpots =
      R.luck *
      R.jackpotPayout *
      (sp.chance * (Math.max(strike * sp.strikes, pps * sp.seconds) - strike) +
        sf.chance * (Math.max(strike * sf.strikes, pps * sf.seconds) - strike))
    const clicking = (strike + jackpots) * profile.clicksPerSecond + auto
    const income = pps * song * elan + clicking
    return {
      pps,
      clicking,
      income,
      jackpotsPerSecond: jackpots * profile.clicksPerSecond,
      // What the steel and crystal powers add, per second (to compare them).
      rhythmPart: (strike - strike / rhythm) * profile.clicksPerSecond,
      songPart: pps * (song - 1),
    }
  }

  /** Income with one upgrade applied, without keeping it. */
  const incomeWith = (u: UpgradeDef): number => {
    const e = u.effect
    switch (e.type) {
      case 'clickMultiplier': {
        const old = fx.click
        fx.click *= e.value
        const v = evaluate().income
        fx.click = old
        return v
      }
      case 'productionMultiplier': {
        const old = fx.production
        fx.production *= e.value
        const v = evaluate().income
        fx.production = old
        return v
      }
      case 'producerMultiplier': {
        const old = fx.producer[e.producerId]
        fx.producer[e.producerId] = (old ?? 1) * e.value
        const v = evaluate().income
        if (old === undefined) delete fx.producer[e.producerId]
        else fx.producer[e.producerId] = old
        return v
      }
      case 'clickProductionShare': {
        const old = fx.share
        fx.share += e.value
        const v = evaluate().income
        fx.share = old
        return v
      }
      case 'materialMultiplier':
        return evaluate().income // no income of its own; bought as a cheap convenience below
    }
  }

  const apply = (u: UpgradeDef) => {
    const e = u.effect
    if (e.type === 'clickMultiplier') fx.click *= e.value
    else if (e.type === 'productionMultiplier') fx.production *= e.value
    else if (e.type === 'producerMultiplier') fx.producer[e.producerId] = (fx.producer[e.producerId] ?? 1) * e.value
    else if (e.type === 'materialMultiplier') fx.material[e.material] = (fx.material[e.material] ?? 1) * e.value
    else fx.share += e.value
  }

  /** Income with two upgrades bought (v0.11: a worker pushed through two tiers at once). */
  const incomeWithBoth = (a: UpgradeDef, b: UpgradeDef): number => {
    const saved = { ...fx, producer: { ...fx.producer }, material: { ...fx.material } }
    apply(a)
    const v = incomeWith(b)
    Object.assign(fx, saved)
    return v
  }

  /** The next anvil level, if its material is discovered and in stock and the coins are there. */
  const anvilCandidate = () => {
    const next = getAnvilLevelCost(anvilLevel + 1)
    if (!next) return null
    // v0.9: the anvil opens with the first tool bought.
    if (anvilLevel === 0 && !Object.values(tools).some((l) => l > 0)) return null
    if (next.material && !found(next.material)) return null
    if (next.material && (materials[next.material] ?? 0) < next.materialAmount) return null
    if (coins < next.coins) return null
    return next
  }

  /** Tier upgrades by worker, sorted by the number owned that unlocks them. */
  const tiersByProducer: Record<string, UpgradeDef[]> = {}
  for (const u of upgrades) {
    if (u.unlock.type !== 'producerOwned') continue
    ;(tiersByProducer[u.unlock.producerId] ??= []).push(u)
  }
  for (const list of Object.values(tiersByProducer)) list.sort((a, b) => (a.unlock as { value: number }).value - (b.unlock as { value: number }).value)
  const sumPrices = (baseCost: number, from: number, to: number) => {
    let sum = 0
    for (let i = from; i < to; i++) sum += getUnitPrice(baseCost, i)
    return sum
  }
  let pushes = 0

  const unlocked = (u: UpgradeDef) => {
    const c = u.unlock
    if (c.type === 'always') return true
    if (c.type === 'totalProduced') return total >= c.value
    if (c.type === 'totalClicks') return t * profile.clicksPerSecond >= c.value
    return (owned[c.producerId] ?? 0) >= c.value
  }

  const log = (label: string) => {
    if (options.timeline) console.log(`      ${fmtTime(t).padStart(8)}  ${label}  (total ${Math.round(total).toLocaleString('en-US')})`)
  }

  while (t < options.maxSeconds && total < goal) {
    if (options.stopWhen) {
      const e = evaluate()
      if (options.stopWhen({ t, total, pps: e.pps, income: e.income })) break
    }
    // Workers and upgrades: buy as long as the best option is affordable.
    for (;;) {
      const now = evaluate().income
      let best: { kind: 'producer' | 'upgrade' | 'anvil' | 'weight' | 'miner' | 'lift' | 'gear'; index: number; cost: number; score: number; push?: boolean; id?: string } | null = null
      producers.forEach((p, index) => {
        const n = owned[p.id] ?? 0
        const cost = getUnitPrice(baseCostOf(p), n)
        owned[p.id] = n + 1
        const gain = evaluate().income - now
        owned[p.id] = n
        if (gain <= 0) return
        const score = Math.max(0, cost - ingots) / now + cost / gain
        if (!best || score < best.score) best = { kind: 'producer', index, cost, score }
      })
      upgrades.forEach((u, index) => {
        if (bought.has(u.id) || !unlocked(u)) return
        const gain = incomeWith(u) - now
        if (gain <= 0) return
        const score = Math.max(0, u.cost - ingots) / now + u.cost / gain
        if (!best || score < best.score) best = { kind: 'upgrade', index, cost: u.cost, score }
      })
      // Pushing a worker to its next tier (like levelling a hero to 200 in Clicker Heroes):
      // the whole run of units plus the tier upgrade is judged as one purchase; the bot then
      // buys the next unit of that run.
      producers.forEach((p, index) => {
        const n = owned[p.id] ?? 0
        if (n === 0) return
        const tier = tiersByProducer[p.id]?.find((u) => !bought.has(u.id) && (u.unlock as { value: number }).value > n)
        if (!tier) return
        const target = (tier.unlock as { value: number }).value
        const cost = sumPrices(baseCostOf(p), n, target) + tier.cost
        owned[p.id] = target
        const gain = incomeWith(tier) - now
        owned[p.id] = n
        if (gain > 0) {
          const score = Math.max(0, cost - ingots) / now + cost / gain
          const current = best as { score: number } | null
          if (!current || score < current.score) best = { kind: 'producer', index, cost: getUnitPrice(baseCostOf(p), n), score, push: true }
        }
        // v0.11: the card shows the next tier that reaches beyond the worker, so a player looks two
        // tiers ahead (an own ×4 at 100 is worth little late, the all ×1.1 at 125 behind it is).
        const list = tiersByProducer[p.id] ?? []
        const after = list[list.indexOf(tier) + 1]
        if (!after || bought.has(after.id)) return
        const target2 = (after.unlock as { value: number }).value
        const cost2 = sumPrices(baseCostOf(p), n, target2) + tier.cost + after.cost
        owned[p.id] = target2
        const gain2 = incomeWithBoth(tier, after) - now
        owned[p.id] = n
        if (gain2 <= 0) return
        const score2 = Math.max(0, cost2 - ingots) / now + cost2 / gain2
        const current2 = best as { score: number } | null
        if (!current2 || score2 < current2.score) best = { kind: 'producer', index, cost: getUnitPrice(baseCostOf(p), n), score: score2, push: true }
      })
      if (t % 3600 === 0 && hourlyBestPayback.length < t / 3600 + 1) {
        let paybackMin = Infinity
        producers.forEach((p) => {
          const n = owned[p.id] ?? 0
          owned[p.id] = n + 1
          const gain = evaluate().income - now
          owned[p.id] = n
          if (gain > 0) paybackMin = Math.min(paybackMin, getUnitPrice(baseCostOf(p), n) / gain)
        })
        upgrades.forEach((u) => {
          if (bought.has(u.id) || !unlocked(u)) return
          const gain = incomeWith(u) - now
          if (gain > 0) paybackMin = Math.min(paybackMin, u.cost / gain)
        })
        hourlyBestPayback.push(paybackMin)
      }
      const nextAnvil = anvilCandidate()
      if (nextAnvil) {
        const before = anvilFx
        anvilFx = getAnvilEffects(anvilLevel + 1)
        const gain = evaluate().income - now
        anvilFx = before
        if (gain > 0) {
          const iron = Math.ceil(nextAnvil.iron * (1 - anvilDiscount) * R.anvilIron)
          const score = Math.max(0, iron - ingots) / now + iron / gain
          const current = best as { score: number } | null
          if (!current || score < current.score) best = { kind: 'anvil', index: 0, cost: iron, score }
        }
      }
      // v0.9.1: the hammer's weight, once the hammer is open (the first Gold Coin, as the tools).
      if (coinsEarned > 0 || Object.values(tools).some((l) => l > 0)) {
        const cost = getWeightCost(weight + 1)
        weight += 1
        const gain = evaluate().income - now
        weight -= 1
        if (gain > 0) {
          const score = Math.max(0, cost - ingots) / now + cost / gain
          const current = best as { score: number } | null
          if (!current || score < current.score) best = { kind: 'weight', index: 0, cost, score }
        }
      }
      // v0.12: the mine. Miners, the lift and the gear, judged by what the better iron adds.
      // (SIM_NO_MINE: a player who opens the mine and never invests in it, to measure what that costs.)
      if (mine.open && !process.env.SIM_NO_MINE) {
        const consider = (kind: 'miner' | 'lift' | 'gear', id: string, cost: number, next: MineState) => {
          const saved = mine
          mine = next
          const gain = evaluate().income - now
          mine = saved
          if (gain <= 0) return
          const score = Math.max(0, cost - ingots) / now + cost / gain
          const current = best as { score: number } | null
          if (!current || score < current.score) best = { kind, index: 0, cost, score, id }
        }
        for (const layer of MINE_LAYERS) {
          if (!isLayerOpen(mine, layer)) continue
          const n = mine.miners[layer.id] ?? 0
          consider('miner', layer.id, getMinerCost(layer, n), { ...mine, miners: { ...mine.miners, [layer.id]: n + 1 } })
        }
        consider('lift', 'lift', getLiftCost(mine.lift + 1), { ...mine, lift: mine.lift + 1 })
        for (const def of MINE_GEAR) {
          const level = getGearLevel(mine, def.id)
          if (level >= def.maxLevel || def.id === 'props') continue
          const cost = getGearCost(def, level + 1)
          if (cost.material && (materials[cost.material.id] ?? 0) < cost.material.amount) continue
          consider('gear', def.id, cost.ingots, { ...mine, gear: { ...mine.gear, [def.id]: level + 1 } })
        }
      }
      const pick = best as {
        kind: 'producer' | 'upgrade' | 'anvil' | 'weight' | 'miner' | 'lift' | 'gear'
        index: number
        cost: number
        score: number
        push?: boolean
        id?: string
      } | null
      if (process.env.SIM_DEBUG && t % 1800 === 0 && t > 0) {
        const name = !pick ? 'none' : pick.kind === 'producer' ? producers[pick.index].id : pick.kind === 'upgrade' ? upgrades[pick.index].id : 'anvil'
        console.log(`DEBUG ${fmtTime(t)} best=${name} cost=${pick?.cost.toExponential(2)} ingots=${ingots.toExponential(2)} income=${now.toExponential(2)} orders=${armory.orders.length} coins=${coins} anvil=${anvilLevel} spent ${JSON.stringify(Object.fromEntries(Object.entries(spent).map(([k, v]) => [k, v.toExponential(1)])))}`)
        spent.orders = spent.anvil = spent.matUpg = spent.buys = 0
      }
      if (!pick || pick.cost > ingots) break
      ingots -= pick.cost
      if (pick.kind === 'anvil') spent.anvil += pick.cost
      else spent.buys += pick.cost
      if (t - lastPurchaseAt > longestPurchaseWait) {
        longestPurchaseWait = t - lastPurchaseAt
        longestPurchaseWaitEnd = t
      }
      lastPurchaseAt = t
      if (pick.kind === 'miner' && pick.id) {
        mine = { ...mine, miners: { ...mine.miners, [pick.id]: (mine.miners[pick.id] ?? 0) + 1 } }
        mineSpent += pick.cost
      } else if (pick.kind === 'lift') {
        mine = { ...mine, lift: mine.lift + 1 }
        mineSpent += pick.cost
      } else if (pick.kind === 'gear' && pick.id) {
        const def = MINE_GEAR.find((g) => g.id === pick.id)!
        const level = getGearLevel(mine, def.id)
        const cost = getGearCost(def, level + 1)
        if (cost.material) materials[cost.material.id] -= cost.material.amount
        mine = { ...mine, gear: { ...mine.gear, [def.id]: level + 1 } }
        mineSpent += pick.cost
        log(`mine: ${def.name} ${level + 1}`)
      } else if (pick.kind === 'weight') {
        weight += 1
        log(`hammer weight ${weight}`)
      } else if (pick.kind === 'anvil' && nextAnvil) {
        if (nextAnvil.material) materials[nextAnvil.material] -= nextAnvil.materialAmount
        coins -= nextAnvil.coins
        anvilDiscount = 0
        anvilLevel = nextAnvil.level
        anvilFx = getAnvilEffects(anvilLevel)
        if (nextAnvil.newForm) {
          anvilForms[nextAnvil.form.id] = t
          log(`anvil: ${nextAnvil.form.name}`)
        }
        if (nextAnvil.newForm || anvilLevel % ANVIL.levelsPerForm === 0) {
          const e = evaluate()
          anvilPowers.push({ t, level: anvilLevel, rhythm: e.rhythmPart / e.income, song: e.songPart / e.income })
        }
      } else if (pick.kind === 'producer') {
        const p = producers[pick.index]
        owned[p.id] = (owned[p.id] ?? 0) + 1
        if (pick.push) pushes++
        if (firstBought[p.id] === undefined) {
          firstBought[p.id] = t
          log(`first ${p.name}`)
        }
      } else {
        const u = upgrades[pick.index]
        bought.add(u.id)
        apply(u)
        longestUpgradeWait = Math.max(longestUpgradeWait, t - lastUpgradeAt)
        lastUpgradeAt = t
        log(u.id)
      }
    }

    // Armory: customers come with production (+ a bonus per strike). Deliver what is affordable,
    // as long as Gold Coins still buy something (a player stops once every tool is maxed).
    const { pps } = evaluate()
    const rates = materialRates()
    // v0.7: the Guild Hall never runs out, so Gold Coins are always worth earning.
    const coinsUseful = true
    for (const order of [...armory.orders]) {
      // A player delivers when it is cheap compared to what they earn (here: under 2 minutes of income).
      if (coinsUseful && canDeliverOrder(order, ingots, materials) && order.cost <= evaluate().income * 120) {
        ingots -= order.cost
        spent.orders += order.cost
        if (order.material && order.materialAmount) materials[order.material] -= order.materialAmount
        const reward = Math.round(order.reward * (1 + anvilFx.orderCoins + L.orderCoins))
        coins += reward
        coinsEarned += reward
        armory = completeOrder(armory, order.id)
        armory = gainReputation(armory, 0, total, pps, t * 1000, random, rates, armoryBonus())
        if (order.rarity === 'legendary') {
          const have = [...(options.relics ?? []), ...relics]
          const relic = rollRelic({ relics: have }, relicChance(RELIC_DROPS.legendaryOrder, have.length), random)
          if (relic) {
            relics.push(relic.id)
            relicsFound.push({ id: relic.id, t })
            R = getRelicBoosts([...(options.relics ?? []), ...relics])
            log(`relic: ${relic.name} (legendary order)`)
          }
        }
      }
    }
    // Gold Mint: keep what waiting orders need, mint the rest while coins still buy something.
    if (coinsUseful) {
      const nextLevel = getAnvilLevelCost(anvilLevel + 1)
      const forAnvil = nextLevel?.material === BALANCE.mint.material ? nextLevel.materialAmount : 0
      const reserved =
        forAnvil +
        armory.orders.reduce((sum, o) => sum + (o.material === BALANCE.mint.material ? o.materialAmount ?? 0 : 0), 0)
      const spare = (materials[BALANCE.mint.material] ?? 0) - reserved
      const minted = Math.floor(spare / BALANCE.mint.perCoin)
      if (minted > 0) {
        materials[BALANCE.mint.material] -= minted * BALANCE.mint.perCoin
        coins += minted
        coinsEarned += minted
        coinsMinted += minted
      }
    }
    // Material upgrades have no income of their own: buy them when they are cheap (< 10 min of income).
    {
      const now = evaluate().income
      for (const u of upgrades) {
        if (u.effect.type !== 'materialMultiplier' || bought.has(u.id) || !unlocked(u)) continue
        if (u.cost <= ingots && u.cost < now * 600) {
          ingots -= u.cost
          spent.matUpg += u.cost
          bought.add(u.id)
          apply(u)
          log(u.id)
        }
      }
    }
    // v0.12: the mine. Grandfather's mine opens with the first reforge (the guide's goal).
    if (!mine.open && anvilLevel >= 1) {
      mine = openedMine()
      mineOpenedAt = t
      log('mine opened')
    }
    // What has no income of its own, bought while cheap (under 10 min of income): copper miners
    // while the furnaces wait for ore, the lift while it is full, and diggers while the next
    // layer is more than a quarter of an hour away.
    if (mine.open && !process.env.SIM_NO_MINE) {
      const now = evaluate().income
      for (let guard = 0; guard < 200; guard++) {
        const flow = flowOf()
        let capacity = 0
        for (const p of producers) {
          if (p.byproduct?.material !== 'copper') continue
          capacity += (owned[p.id] ?? 0) * p.byproduct.perSecond * (fx.producer[p.id] ?? 1) * (fx.material.copper ?? 1)
        }
        const copperLayer = MINE_LAYERS.find((l) => l.id === 'copper')!
        const deepest = [...MINE_LAYERS].reverse().find((l) => isLayerOpen(mine, l))!
        const next = MINE_LAYERS.find((l) => !isLayerOpen(mine, l))
        const options: { kind: 'miner' | 'lift'; id: string; cost: number }[] = []
        if (isLayerOpen(mine, copperLayer) && flow.delivered.copper < capacity * 0.95 && flow.liftShare >= 0.999) {
          options.push({ kind: 'miner', id: 'copper', cost: getMinerCost(copperLayer, mine.miners.copper ?? 0) })
        }
        if (flow.liftShare < 0.999) options.push({ kind: 'lift', id: 'lift', cost: getLiftCost(mine.lift + 1) })
        if (next && flow.digRate > 0 && (next.depth - mine.depth) / flow.digRate > 900) {
          options.push({ kind: 'miner', id: deepest.id, cost: getMinerCost(deepest, mine.miners[deepest.id] ?? 0) })
        }
        const cheapest = options.sort((a, b) => a.cost - b.cost)[0]
        if (!cheapest || cheapest.cost > ingots || cheapest.cost > now * 600) break
        ingots -= cheapest.cost
        mineSpent += cheapest.cost
        mine = cheapest.kind === 'lift' ? { ...mine, lift: mine.lift + 1 } : { ...mine, miners: { ...mine.miners, [cheapest.id]: (mine.miners[cheapest.id] ?? 0) + 1 } }
      }
    }

    // Tools: cheapest affordable next level, keeping the coins the next anvil form needs.
    const anvilNext = getAnvilLevelCost(anvilLevel + 1)
    const reservedCoins =
      anvilNext && (!anvilNext.material || found(anvilNext.material)) ? anvilNext.coins : 0
    for (;;) {
      let pick: { id: string; cost: number } | null = null
      for (const def of TOOLS) {
        const next = getNextToolLevel(def, getToolLevel(tools, def.id))
        if (next && next.cost <= coins - reservedCoins && (!pick || next.cost < pick.cost)) pick = { id: def.id, cost: next.cost }
      }
      if (!pick) break
      coins -= pick.cost
      tools[pick.id] = (tools[pick.id] ?? 0) + 1
      toolFx = getToolEffects(tools)
      if (toolsMaxedAt === null && TOOLS.every((d) => getToolLevel(tools, d.id) >= d.levels.length)) toolsMaxedAt = t
    }
    // v0.9.1 runes: the profile's choices, bought with their material as soon as a socket is free.
    for (const id of profile.runes ?? []) {
      if (runes.has(id) || runes.size >= getSocketCount(getToolLevel(tools, 'hammer'))) continue
      const { material, amount } = RUNE_MAP[id].cost
      if (!found(material) || (materials[material] ?? 0) < amount) continue
      materials[material] -= amount
      runes.add(id)
      log(`rune: ${RUNE_MAP[id].name}`)
    }
    // v0.9.3: rune levels, with what the next anvil level does not need of that material.
    if (options.runeLevels !== false) {
      const nextAnvil = getAnvilLevelCost(anvilLevel + 1)
      for (const id of runes) {
        const level = runeLevels[id] ?? 1
        const cost = RUNE_MAP[id].upgrades[level - 1]
        if (!cost || !found(cost.material)) continue
        const keep = nextAnvil?.material === cost.material ? nextAnvil.materialAmount : 0
        if ((materials[cost.material] ?? 0) - keep < cost.amount) continue
        materials[cost.material] -= cost.amount
        runeLevels[id] = level + 1
        log(`rune: ${RUNE_MAP[id].name} level ${level + 1}`)
      }
    }
    // v0.7 Guild Hall: once the workshop is complete, the cheapest next level, again and again.
    if (toolsMaxedAt !== null) {
      if (guildOpenedAt === null) guildOpenedAt = t
      for (;;) {
        let pick: { id: string; cost: number } | null = null
        for (const def of GUILD_UPGRADES) {
          const cost = getGuildCost(def, (guild[def.id] ?? 0) + 1, R.guildPrice)
          if (cost <= coins - reservedCoins && (!pick || cost < pick.cost)) pick = { id: def.id, cost }
        }
        if (!pick) break
        coins -= pick.cost
        guild[pick.id] = (guild[pick.id] ?? 0) + 1
        guildFx = getGuildEffects(guild)
      }
    }

    const income = evaluate().income
    ingots += income
    total += income
    // v0.12: the deepest miners dig; a layer reached opens its gallery with one miner.
    if (mine.open) {
      const before = mine.depth
      mine = digMine(mine, flowOf(), 1)
      for (const layer of MINE_LAYERS) {
        if (before + 1e-9 < layer.depth && isLayerOpen(mine, layer)) {
          mine = { ...mine, miners: { ...mine.miners, [layer.id]: Math.max(1, mine.miners[layer.id] ?? 0) } }
          layersReached[layer.id] = t
          log(`mine: ${layer.name} reached`)
        }
      }
    }
    // v0.9.1 Hammering: every strike also forges the rune's value in seconds of materials.
    materials = addMaterials(materials, rates, 1 + (rune('hammering') ? runeValue('hammering') * profile.clicksPerSecond : 0))
    const strikeBonus = profile.clicksPerSecond * getStrikeReputation(pps)
    armory = gainReputation(armory, pps + strikeBonus, total, pps, t * 1000, random, rates, armoryBonus())
    // Coin Mold: expected Gold Coins from this second's strikes.
    if (toolFx.coinChance > 0) {
      const dropped = profile.clicksPerSecond * toolFx.coinChance * getCoinDropValue(total)
      coins += dropped
      coinsEarned += dropped
    }
    // The wandering merchant: every visitEverySeconds of play, and at each new material from Copper on.
    {
      const discovered = getDiscoveredMaterials({ totalProduced: total, mine }).length
      const newMaterial = discovered > Math.max(1, materialsFound)
      materialsFound = discovered
      // v0.9: he first comes once there is gold to spend, firstVisitSeconds after the first coin.
      const goldOpen = coinsEarned > 0 || Object.values(tools).some((l) => l > 0)
      if (goldOpen && !merchantSeen) {
        merchantSeen = true
        merchantIn = Math.min(merchantIn, MERCHANT.firstVisitSeconds)
      }
      if (goldOpen) merchantIn -= 1
      if (goldOpen && (newMaterial || merchantIn <= 0)) {
        merchantIn = MERCHANT.visitEverySeconds
        const e = evaluate()
        const rates = materialRates()
        const view = {
          productionPerSecond: e.pps,
          producers: owned,
          totalProduced: total,
          anvil: anvilLevel,
          merchant: { offer: null, nextVisitIn: 0, blessings, anvilDiscount },
          legacy: createLegacy(0),
          materials,
          purchasedUpgrades: [...bought],
          mine,
        }
        const nextAnvil = getAnvilLevelCost(anvilLevel + 1)
        // What each scroll is worth to the bot, in ingots.
        const worth = (def: ScrollDef): number => {
          const f = def.effect
          switch (f.type) {
            case 'productionFrenzy':
              return e.pps * (f.multiplier - 1) * f.seconds
            case 'clickFrenzy':
              return e.clicking * (f.multiplier - 1) * f.seconds
            case 'ingots':
              return e.pps * f.minutes * 60
            case 'workers':
              // A lasting gain, diluted as production grows: about an hour of it.
              return e.pps * f.gain * 3600
            case 'comboLock':
              return profile.comboBonus > 0 ? 0 : e.clicking * (0.5 + toolFx.combo.bonus) * f.seconds
            case 'luck':
              return e.jackpotsPerSecond * (f.multiplier - 1) * f.seconds
            case 'wager':
              return f.odds * e.pps * (f.multiplier - 1) * f.seconds
            case 'anvilDiscount':
              return nextAnvil ? nextAnvil.iron * f.share : 0
            case 'blessing':
              return e.pps * f.value * 4 * 3600
            case 'material': {
              const m = scrollMaterial(view, rates, f.minutes)
              return m && nextAnvil?.material === m.id ? e.pps * 600 : 0
            }
            case 'coins':
              return 0
          }
        }
        if (options.onMerchant) {
          const guild = SCROLL_MAP.guild_workers?.effect
          const w = guild?.type === 'workers' ? scrollWorkers(view, guild.gain) : null
          let probe: MerchantProbe['workers'] = null
          if (w) {
            const n = owned[w.def.id] ?? 0
            let cost = 0
            for (let i = 0; i < w.count; i++) cost += getUnitPrice(baseCostOf(w.def), n + i)
            owned[w.def.id] = n + w.count
            const gain = evaluate().pps / e.pps - 1
            owned[w.def.id] = n
            probe = { id: w.def.id, count: w.count, cost, gain }
          }
          const worthAll = Object.fromEntries(SCROLLS.map((d) => [d.id, worth(d)]))
          options.onMerchant({ t, total, bank: ingots, pps: e.pps, clicking: e.clicking, workers: probe, worth: worthAll })
        }
        const offer = drawOffer(random, view, rates).map((id) => SCROLL_MAP[id])
        const pickScroll = offer.reduce<ScrollDef | null>((a, b) => (!a || worth(b) > worth(a) ? b : a), null)
        if (pickScroll) {
          scrollsTaken[pickScroll.id] = (scrollsTaken[pickScroll.id] ?? 0) + 1
          const f = pickScroll.effect
          if (f.type === 'blessing') blessings += 1
          else if (f.type === 'anvilDiscount') anvilDiscount = f.share
          else if (f.type === 'workers') {
            const w = scrollWorkers(view, f.gain)
            if (w) owned[w.def.id] = (owned[w.def.id] ?? 0) + w.count
          } else if (f.type === 'coins') coins += scrollCoins(view, f.customers)
          else if (f.type === 'material') {
            const m = scrollMaterial(view, rates, f.minutes)
            if (m) materials[m.id] = (materials[m.id] ?? 0) + m.amount
          } else {
            // Timed effects and lump sums: their value, in ingots.
            const value = worth(pickScroll)
            ingots += value
            total += value
          }
        }
      }
      jackpotIngots += evaluate().jackpotsPerSecond
      // v0.7: Starfalls as they come on average; each may bring a relic.
      starfallsOwed += profile.clicksPerSecond * JACKPOTS.starfall.chance * R.luck
      while (starfallsOwed >= 1) {
        starfallsOwed -= 1
        const have = [...(options.relics ?? []), ...relics]
        const relic = rollRelic({ relics: have }, relicChance(RELIC_DROPS.starfall, have.length), random)
        if (relic) {
          relics.push(relic.id)
          relicsFound.push({ id: relic.id, t })
          R = getRelicBoosts([...(options.relics ?? []), ...relics])
          log(`relic: ${relic.name} (Starfall)`)
        }
      }
    }
    if (options.onHalfHour && t % 1800 === 0 && t > 0) options.onHalfHour({ t, total, materials: { ...materials }, rates: materialRates() })
    t += 1
    options.milestones.forEach((m, i) => {
      if (milestoneTimes[i] === null && total >= m) {
        milestoneTimes[i] = t
        milestoneIncome[i] = income
        milestoneProduction[i] = pps
      }
    })
  }

  longestUpgradeWait = Math.max(longestUpgradeWait, t - lastUpgradeAt)
  if (t - lastPurchaseAt > longestPurchaseWait) {
    longestPurchaseWait = t - lastPurchaseAt
    longestPurchaseWaitEnd = t
  }
  const end = evaluate()
  return {
    milestoneTimes,
    endTime: t,
    upgradesBought: bought.size,
    longestUpgradeWait,
    longestPurchaseWait,
    longestPurchaseWaitEnd,
    ordersDelivered: armory.delivered,
    coinsEarned,
    toolsMaxedAt,
    toolLevels:
      TOOLS.map((d) => `${d.name} ${getToolLevel(tools, d.id)}/${d.levels.length}`).join(', ') +
      `; hammer weight ${weight}, runes ${[...runes].map((id) => `${id} ${runeLevels[id] ?? 1}`).join(', ') || 'none'}`,
    clickShareAtEnd: end.income > 0 ? end.clicking / end.income : 0,
    firstBought,
    ownedAtEnd: { ...owned },
    hourlyBestPayback,
    milestoneIncome,
    milestoneProduction,
    coinsMinted,
    anvilLevel,
    anvilForms,
    anvilPowers,
    pushes,
    tiersBought: upgrades.filter((u) => bought.has(u.id) && u.unlock.type === 'producerOwned').map((u) => u.id),
    totalProduced: total,
    scrollsTaken,
    blessings,
    jackpotIngots,
    guildLevels: { ...guild },
    guildOpenedAt,
    relicsFound,
    coinsAtEnd: coins,
    mine: {
      openedAt: mineOpenedAt,
      layers: layersReached,
      end: mine,
      iron: mine.open
        ? {
            raw: flowOf().iron.raw.multiplier,
            quality: flowOf().iron.quality.multiplier,
            effect: getMineFlow({ mine, producers: owned, purchasedUpgrades: [...bought] }).ironEffect,
          }
        : { raw: 1, quality: 1, effect: 1 },
      spent: mineSpent,
    },
  }
}
