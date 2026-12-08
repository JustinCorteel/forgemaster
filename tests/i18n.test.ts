import { afterEach, describe, expect, it } from 'vitest'
import { ACHIEVEMENTS } from '../src/data/achievements'
import { ANVIL_FORMS } from '../src/data/anvil'
import { BALANCE } from '../src/data/balance'
import { EVENT_LIST } from '../src/data/events'
import { GUILD_UPGRADES } from '../src/data/guild'
import { MASTERS } from '../src/data/legacy'
import { LEGEND_MAP } from '../src/data/legends'
import { SCROLLS } from '../src/data/merchant'
import { MILESTONES } from '../src/data/milestones'
import { ORDER_CLIENTS, ORDER_RARITIES } from '../src/data/orders'
import { PATCH_NOTES } from '../src/data/patchNotes'
import { PRODUCERS } from '../src/data/producers'
import { RELICS } from '../src/data/relics'
import { TOOLS } from '../src/data/tools'
import { UPGRADES } from '../src/data/upgrades'
import { frTypo, L, setLang } from '../src/i18n'
import { tProducer, tRareItem, tTool } from '../src/i18n/data'
import * as FR from '../src/i18n/fr'
import {
  formatCompact,
  formatDuration,
  formatNumber,
  formatPercent,
  formatRate,
  formatSteadyCompact,
  formatTimes,
} from '../src/utils/format'

const keys = (o: object) => Object.keys(o).sort()
const ids = (list: readonly { id: string }[]) => list.map((d) => d.id).sort()

afterEach(() => setLang('en'))

describe('French for every piece of game data (v0.8.5)', () => {
  it('workers, upgrades, tools, achievements, events', () => {
    expect(keys(FR.FR_PRODUCERS)).toEqual(ids(PRODUCERS))
    expect(keys(FR.FR_UPGRADES)).toEqual(ids(UPGRADES))
    expect(keys(FR.FR_TOOLS)).toEqual(ids(TOOLS))
    for (const tool of TOOLS) expect(FR.FR_TOOLS[tool.id].levels.length, tool.id).toBe(tool.levels.length)
    expect(keys(FR.FR_ACHIEVEMENTS)).toEqual(ids(ACHIEVEMENTS))
    expect(keys(FR.FR_EVENTS)).toEqual(EVENT_LIST.map((e) => e.kind).sort())
  })

  it('materials, customers and what they order, rarities, legends', () => {
    expect(keys(FR.FR_MATERIALS)).toEqual(ids(MILESTONES))
    expect(keys(FR.FR_CLIENTS)).toEqual(ids(ORDER_CLIENTS))
    expect(keys(FR.FR_ITEMS)).toEqual(ORDER_CLIENTS.flatMap((c) => c.items.map((i) => i.name)).sort())
    expect(keys(FR.FR_RARITIES)).toEqual(ids(ORDER_RARITIES))
    expect(keys(FR.FR_LEGENDS)).toEqual(keys(LEGEND_MAP))
    expect(keys(FR.FR_COMBO_TIERS)).toEqual(BALANCE.combo.tiers.map((t) => t.name).sort())
  })

  it('relics, Old Masters, anvil forms, Guild Hall, scrolls, patch notes', () => {
    expect(keys(FR.FR_RELICS)).toEqual(ids(RELICS))
    expect(keys(FR.FR_MASTERS)).toEqual(ids(MASTERS))
    expect(keys(FR.FR_ANVIL_FORMS)).toEqual(ids(ANVIL_FORMS))
    expect(keys(FR.FR_GUILD)).toEqual(ids(GUILD_UPGRADES))
    expect(keys(FR.FR_SCROLLS)).toEqual(ids(SCROLLS))
    expect(keys(FR.FR_PATCH_NOTES)).toEqual(PATCH_NOTES.map((n) => n.version).sort())
    for (const note of PATCH_NOTES) expect(FR.FR_PATCH_NOTES[note.version].changes.length, note.version).toBe(note.changes.length)
  })

  it('no French text is left empty', () => {
    const walk = (value: unknown, path: string): void => {
      if (typeof value === 'string') expect(value.trim().length, path).toBeGreaterThan(0)
      else if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${path}[${i}]`))
      else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) walk(v, `${path}.${k}`)
    }
    walk(FR, 'FR')
  })
})

describe('switching language', () => {
  it('English stays the default; French text and data follow the choice', () => {
    expect(L('Deliver', 'Livrer')).toBe('Deliver')
    expect(tProducer(PRODUCERS[1]).name).toBe('Apprentice')
    setLang('fr')
    expect(L('Deliver', 'Livrer')).toBe('Livrer')
    expect(tProducer(PRODUCERS[1]).name).toBe('Apprenti')
    expect(tProducer(PRODUCERS[1]).baseCost).toBe(PRODUCERS[1].baseCost)
    const hammer = tTool(TOOLS[0])
    expect(hammer.levels[0].name).toBe('Marteau renforcé')
    expect(hammer.levels[0].cost).toBe(TOOLS[0].levels[0].cost)
    expect(tRareItem('legendary', 'Legendary', 'Kite Shield')).toBe('Bouclier normand légendaire')
  })

  it('French punctuation gets its no-break spaces', () => {
    expect(frTypo('Prêt ? Oui : 40 % « ici » !')).toBe('Prêt ? Oui : 40 % « ici » !')
  })
})

describe('numbers in French', () => {
  it('decimal comma, spaced thousands, French scale words', () => {
    setLang('fr')
    expect(formatNumber(1234)).toBe('1 234')
    expect(formatNumber(1_500_000)).toBe('1,5 million')
    expect(formatNumber(2_300_000)).toBe('2,3 millions')
    expect(formatNumber(4.1e9)).toBe('4,1 milliards')
    expect(formatNumber(7.2e12)).toBe('7,2 billions')
    expect(formatCompact(12_345)).toBe('12,34 k')
    expect(formatCompact(3.2e9)).toBe('3,2 Md')
    expect(formatSteadyCompact(5e6)).toBe('5,00 M')
    expect(formatRate(2.5)).toBe('2,5')
    expect(formatPercent(0.4)).toBe('40 %')
    expect(formatTimes(1.63)).toBe('×1,63')
    expect(formatDuration(90_061)).toBe('1 j 1 h')
  })

  it('English is unchanged', () => {
    expect(formatNumber(1234)).toBe('1,234')
    expect(formatNumber(4.1e9)).toBe('4.1 billion')
    expect(formatCompact(3.2e9)).toBe('3.2B')
    expect(formatPercent(0.4)).toBe('40%')
    expect(formatDuration(90_061)).toBe('1 d 1 h')
  })
})
