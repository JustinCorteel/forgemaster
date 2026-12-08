/**
 * Several runs in a row with passing the forge on (v0.5): `npm run simulate:legacy`.
 *
 * The bot plays a run, retires by a policy, spends its Embers on the Old Masters
 * (greedy: only when a level is worth more than the Embers it costs) and plays again.
 * For each run it prints how long it took, how long it needed to beat the previous
 * run's record, and the Embers it earned.
 *
 * Usage: tsx scripts/simulate-legacy.ts [profile 0|1|2] [policy rate|decade|double|long] [runs]
 *   rate:   retires when Embers per hour of this run start to fall (a player who optimises)
 *   decade: retires once the run went 10× past the best run so far
 *   double: retires once it doubles the Embers earned so far
 *   long:   first run to 1T, then like "double"
 */
import { LEGACY, MASTERS } from '../src/data/legacy'
import { PRODUCERS } from '../src/data/producers'
import { UPGRADES } from '../src/data/upgrades'
import {
  canBuyMaster,
  createLegacy,
  getLegacyBoosts,
  getMasterCost,
  getMasterLevel,
  totalEmbersFor,
} from '../src/systems/legacy'
import type { LegacyState } from '../src/types/game'
import { fmtTime, PROFILES, simulate } from './balance-model'

const profileIndex = Number(process.argv[2] ?? 1)
const policy = (process.argv[3] ?? 'rate') as 'double' | 'long' | 'rate' | 'decade'
const runs = Number(process.argv[4] ?? 5)
const profile = PROFILES[profileIndex]
/** How much the bot cares about its blow compared with production (its share of income). */
const STRIKE_WEIGHT = [0.5, 0.25, 0.05][profileIndex]
const PURSE_SHARE = Number(process.env.PURSE_SHARE ?? 0.25)
// Exploration: try other values without editing the data.
if (process.env.PER_DECADE) LEGACY.embersPerDecade = Number(process.env.PER_DECADE)
if (process.env.PER_EMBER) LEGACY.emberBonus = Number(process.env.PER_EMBER)

/** How strong a legacy feels to this bot: production × blow^w × cheaper workers. */
function power(legacy: LegacyState): number {
  const b = getLegacyBoosts(legacy)
  return b.production * b.strike ** STRIKE_WEIGHT * b.workerPrice ** -0.9
}

/** Buys Old Master levels while one is worth more than the Embers it costs. */
function spend(legacy: LegacyState): LegacyState {
  let current = legacy
  for (;;) {
    const base = Math.log(power(current))
    let best: { gain: number; next: LegacyState } | null = null
    for (const def of MASTERS) {
      if (!['foreman', 'iron_fist', 'haggler', 'keeper'].includes(def.id)) continue
      if (!canBuyMaster(current, def)) continue
      const level = getMasterLevel(current, def.id) + 1
      const cost = getMasterCost(def, level)
      const next = { ...current, embers: current.embers - cost, masters: { ...current.masters, [def.id]: level } }
      const gain = (Math.log(power(next)) - base) / cost
      if (gain > 0 && (!best || gain > best.gain)) best = { gain, next }
    }
    if (!best) break
    current = best.next
  }
  // The purse skips the start of each run: a player takes it while it costs a quarter of their Embers or less.
  const purse = MASTERS.find((m) => m.id === 'purse')!
  while (canBuyMaster(current, purse) && getMasterCost(purse, getMasterLevel(current, 'purse') + 1) <= current.embers * PURSE_SHARE) {
    const level = getMasterLevel(current, 'purse') + 1
    current = {
      ...current,
      embers: current.embers - getMasterCost(purse, level),
      masters: { ...current.masters, purse: level },
    }
  }
  return current
}

let legacy = createLegacy(0)
let record = 0
let clock = 0
console.log(`${profile.name}, policy "${policy}"`)
console.log('  run  length   beat record  produced   embers +new (hand)  multiplier  masters')
for (let run = 1; run <= runs; run++) {
  // Relics are applied by the model itself (they can be found during the run): boosts without them.
  const boosts = getLegacyBoosts({ ...legacy, relics: [] })
  const producers = run === 1 ? PRODUCERS.filter((p) => !p.heirOnly) : PRODUCERS
  const past = legacy.pastProduced
  const totalEmbers = legacy.totalEmbers
  const startIngots = boosts.startIngots
  const pendingAt = (total: number) => totalEmbersFor(past + total - startIngots) - totalEmbers
  let bestRate = 0
  const r = simulate({ producers, upgrades: UPGRADES }, profile, {
    milestones: [Math.max(record, 1), 1e18],
    maxSeconds: 40 * 3600,
    legacy: boosts,
    relics: legacy.relics,
    stopWhen: ({ t, total }) => {
      if (total - startIngots < LEGACY.unlockAt) return false
      const pending = pendingAt(total)
      if (pending < 1) return false
      if (policy === 'long' && run === 1) return total >= 1e12
      if (policy === 'decade') return total - startIngots >= Math.max(LEGACY.unlockAt, legacy.bestRun * 10)
      if (policy === 'rate') {
        const rate = pending / Math.max(1, t)
        bestRate = Math.max(bestRate, rate)
        return rate < bestRate * 0.9
      }
      // Retire once it at least doubles the Embers earned so far (and gives at least 10).
      return pending >= Math.max(10, totalEmbers)
    },
  })
  const produced = r.totalProduced - startIngots
  const gained = Math.max(0, totalEmbersFor(past + produced) - totalEmbers)
  clock += r.endTime
  const beat = run === 1 ? '—' : fmtTime(r.milestoneTimes[0])
  legacy = {
    ...legacy,
    embers: legacy.embers + gained,
    totalEmbers: legacy.totalEmbers + gained,
    pastProduced: past + produced,
    retirements: legacy.retirements + 1,
    bestRun: Math.max(legacy.bestRun, produced),
    relics: [...legacy.relics, ...r.relicsFound.map((f) => f.id)],
  }
  record = Math.max(record, r.totalProduced)
  legacy = spend(legacy)
  const masters =
    Object.entries(legacy.masters)
      .map(([id, level]) => `${id} ${level}`)
      .join(', ') + `; relics ${legacy.relics.length}/12`
  console.log(
    `  ${String(run).padStart(3)}  ${fmtTime(r.endTime).padStart(7)}  ${beat.padStart(11)}  ${produced.toExponential(1).padStart(8)}  ${String(legacy.totalEmbers).padStart(6)} +${String(gained).padEnd(5)} (${String(legacy.embers).padStart(4)})  ×${getLegacyBoosts(legacy).production.toFixed(1).padStart(7)}   ${masters}`,
  )
}
console.log(`  total time ${fmtTime(clock)}`)
