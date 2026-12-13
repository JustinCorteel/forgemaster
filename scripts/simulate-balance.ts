/**
 * Balance report: `npm run simulate`
 *   --timeline   print every upgrade and first worker as the bot buys them
 *   --profile=N  only run profile N (0 active, 1 casual, 2 idle)
 *
 * See scripts/balance-model.ts for what the bot does.
 */
import { PRODUCERS } from '../src/data/producers'
import { UPGRADES } from '../src/data/upgrades'
import { fmtTime, PROFILES, simulate, type Economy } from './balance-model'

const MILESTONES = [1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12]
const MAX_SECONDS = 60 * 3600
const TIMELINE = process.argv.includes('--timeline')
const only = process.argv.find((a) => a.startsWith('--profile='))
const profiles = only ? [PROFILES[Number(only.split('=')[1])]] : PROFILES

const short = (n: number) =>
  n >= 1e12 ? `${n / 1e12}T` : n >= 1e9 ? `${n / 1e9}B` : n >= 1e6 ? `${n / 1e6}M` : n >= 1e3 ? `${n / 1e3}K` : String(n)

function report(label: string, economy: Economy) {
  console.log(`\n=== ${label}`)
  for (const profile of profiles) {
    console.log(`  ${profile.name}`)
    const r = simulate(economy, profile, { milestones: MILESTONES, maxSeconds: MAX_SECONDS, timeline: TIMELINE })
    const reached = MILESTONES.map((m, i) => `${short(m)} ${fmtTime(r.milestoneTimes[i])}`).join(' | ')
    const firsts = economy.producers
      .filter((p) => r.firstBought[p.id] !== undefined)
      .map((p) => `${p.name} ${fmtTime(r.firstBought[p.id])}`)
      .join(', ')
    const owned = economy.producers.map((p) => r.ownedAtEnd[p.id] ?? 0).join('/')
    console.log(`    reached   ${reached}`)
    console.log(`    first     ${firsts}`)
    console.log(`    owned     ${owned} (at ${fmtTime(r.endTime)})`)
    console.log(
      `    upgrades  ${r.upgradesBought}/${economy.upgrades.length} bought, longest wait ${fmtTime(r.longestUpgradeWait)}; ` +
        `longest stretch without buying anything ${fmtTime(r.longestPurchaseWait)}`,
    )
    console.log(
      `    armory    ${r.ordersDelivered} orders, ${Math.round(r.coinsEarned)} coins (${r.coinsMinted} minted from gold), tools maxed ${fmtTime(r.toolsMaxedAt)}; ${r.toolLevels}`,
      `    guild     opened ${fmtTime(r.guildOpenedAt)}; ${Object.entries(r.guildLevels).map(([id, l]) => `${id} ${l}`).join(', ') || 'nothing'}; ${Math.round(r.coinsAtEnd)} coins left`,
      `    relics    ${r.relicsFound.length} found${r.relicsFound.length ? `: ${r.relicsFound.map((f) => `${f.id} ${fmtTime(f.t)}`).join(', ')}` : ''}`,
    )
    console.log(`    clicking  ${Math.round(r.clickShareAtEnd * 100)}% of income at the end`)
    console.log(
      `    anvil     level ${r.anvilLevel}; ` +
        Object.entries(r.anvilForms).map(([id, at]) => `${id} ${fmtTime(at)}`).join(', '),
    )
    {
      const at = (level: number) => r.anvilPowers.find((p) => p.level === level)
      const pct = (v: number) => `${Math.round(v * 100)}%`
      const rows = [20, 21, 25, 30, 35]
        .map((level) => ({ level, p: at(level) }))
        .filter((x) => x.p)
        .map(({ level, p }) => `lvl ${level} (${fmtTime(p!.t)}) rhythm ${pct(p!.rhythm)} song ${pct(p!.song)}`)
      if (rows.length) console.log(`    powers    share of income: ${rows.join(', ')}`)
    }
    const big = r.tiersBought.filter((id) => {
      const u = economy.upgrades.find((x) => x.id === id)
      return u?.unlock.type === 'producerOwned' && u.unlock.value >= 100
    })
    console.log(`    tiers     ${r.tiersBought.length} worker tiers, ${r.pushes} workers bought to reach one; 100+: ${big.join(', ') || 'none'}`)
    const taken = Object.entries(r.scrollsTaken).sort((a, b) => b[1] - a[1])
    console.log(
      `    merchant  ${taken.reduce((n, [, c]) => n + c, 0)} scrolls (${taken.map(([id, c]) => `${id} ${c}`).join(', ')}), ${r.blessings} blessings; jackpots ${(r.jackpotIngots / r.totalProduced * 100).toFixed(1)}% of ingots`,
    )
    // v0.12: grandfather's mine.
    const m = r.mine
    console.log(
      `    mine      opened ${fmtTime(m.openedAt)}; ${Object.entries(m.layers).map(([id, at]) => `${id} ${fmtTime(at)}`).join(', ')}; miners ${JSON.stringify(m.end.miners)}, lift ${m.end.lift}, gear ${JSON.stringify(m.end.gear)}; iron: artisans ×${m.iron.raw.toFixed(2)}, machines ×${m.iron.quality.toFixed(2)}, forge ×${m.iron.effect.toFixed(2)}; spent ${(m.spent / r.totalProduced * 100).toFixed(1)}% of ingots`,
    )
  }
}

report('Current data', { producers: PRODUCERS.filter((p) => !p.heirOnly), upgrades: UPGRADES })
