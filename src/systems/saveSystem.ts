import { STORAGE_PREFIX } from '../config'
import { createGuide, firstCommission, GOALS, guideForOldSave, SECTIONS } from './guide'
import { COMMISSIONS } from '../data/commissions'
import { createHammer, migrateResonance } from './hammer'
import { RUNE_MAP, RUNE_MAX_LEVEL } from '../data/hammer'
import { LEGEND_MAP, legendFor } from '../data/legends'
import { ANVIL_MAX_LEVEL } from '../data/anvil'
import { MASTER_MAP } from '../data/legacy'
import { MERCHANT, SCROLL_MAP } from '../data/merchant'
import { GUILD_MAP } from '../data/guild'
import { ORDER_RARITY_MAP } from '../data/orders'
import { RELIC_MAP } from '../data/relics'
import type {
  ArmoryOrder,
  ArmoryState,
  GameState,
  GuideState,
  HammerState,
  Section,
  LegacyState,
  MerchantState,
  MineState,
  OrderRarity,
  RecordsState,
  RunRecord,
} from '../types/game'
import { createLegacy, totalEmbersFor } from './legacy'
import { createMine, MINE_MAX_DEPTH, mineForOldSave, topUpMine } from './mine'
import { compareVersions } from './patchNotes'
import { MINE_GEAR_MAP, MINE_LAYER_MAP, type MineGearId } from '../data/mine'

/** Save schema version. Bump it and add a migration when the saved shape changes. */
export const SAVE_VERSION = 8
export const GAME_VERSION = '0.12.1'

/** v0.12.1: from this version on, the forge's iron follows what it forges (see topUpMine). */
const IRON_FOLLOWS_OUTPUT = '0.12.1'
/** Most orders that can wait on the armory board (kept in sync with BALANCE.armory.capacity). */
const MAX_SAVED_ORDERS = 10

// Storage keys: "forgemaster.*", or "forgemaster-test.*" in the test app (see config.ts).
export const SAVE_KEY = `${STORAGE_PREFIX}.save`
export const BACKUP_KEY = `${STORAGE_PREFIX}.save.backup`
export const CORRUPT_KEY = `${STORAGE_PREFIX}.save.corrupt`
export const SETTINGS_KEY = `${STORAGE_PREFIX}.settings`

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export function createInitialState(now: number): GameState {
  return {
    version: SAVE_VERSION,
    ingots: 0,
    totalProduced: 0,
    totalClicks: 0,
    producers: {},
    purchasedUpgrades: [],
    unlockedAchievements: [],
    clickPower: 1,
    productionPerSecond: 0,
    lastSavedAt: now,
    goldCoins: 0,
    totalGoldCoins: 0,
    tools: {},
    guild: {},
    armory: { orders: [], reputation: 0, reputationTarget: 0, delivered: 0, nextOrderId: 1 },
    materials: {},
    anvil: 0,
    legacy: createLegacy(now),
    records: createRecords(),
    merchant: createMerchant(),
    guide: createGuide(),
    hammer: createHammer(),
    mine: createMine(),
  }
}

export function createRecords(): RecordsState {
  return {
    bestStep: 0,
    sparks: 0,
    starfalls: 0,
    scrolls: 0,
    legendaryOrders: 0,
    playedSeconds: 0,
    bestStrike: 0,
    eventsCaught: 0,
    ordersDelivered: 0,
  }
}

/** Kept here (not in systems/merchant) so saves don't pull in the whole merchant system. */
export function createMerchant(): MerchantState {
  return { offer: null, nextVisitIn: MERCHANT.visitEverySeconds, blessings: 0, anvilDiscount: 0 }
}

// ---------------------------------------------------------------------------
// Migrations: MIGRATIONS[n] turns a version-n save into a version-(n+1) save.
// ---------------------------------------------------------------------------

type RawSave = Record<string, unknown>
const MIGRATIONS: Record<number, (raw: RawSave) => RawSave> = {
  // 0.1 → 0.2: Gold Coins, tool workshop and armory start empty. Nothing else changes.
  1: (raw) => ({
    ...raw,
    version: 2,
    goldCoins: 0,
    totalGoldCoins: 0,
    tools: {},
    armory: { orders: [], nextOrderAt: 0, delivered: 0, nextOrderId: 1 },
  }),
  // 0.2.0 → 0.2.1: the order timer becomes a reputation bar. Waiting orders are kept.
  2: (raw) => {
    const armory = (raw.armory ?? {}) as Record<string, unknown>
    const { nextOrderAt: _timer, ...rest } = armory
    void _timer
    return { ...raw, version: 3, armory: { ...rest, reputation: 0, reputationTarget: 0 } }
  },
  // 0.2.x → 0.3: materials start empty (workers make them from now on).
  3: (raw) => ({ ...raw, version: 4, materials: {} }),
  // 0.3 → 0.4: the Anvil tool leaves the tool workshop for its own tab. Its Gold Coins are refunded.
  4: (raw) => {
    const tools = isPlainObject(raw.tools) ? { ...raw.tools } : {}
    const level = Math.max(0, Math.min(OLD_ANVIL_TOOL_COSTS.length, Math.floor(Number(tools.anvil) || 0)))
    delete tools.anvil
    const refund = OLD_ANVIL_TOOL_COSTS.slice(0, level).reduce((sum, cost) => sum + cost, 0)
    const coins = typeof raw.goldCoins === 'number' && Number.isFinite(raw.goldCoins) ? raw.goldCoins : 0
    return { ...raw, version: 5, tools, goldCoins: coins + refund, anvil: 0 }
  },
  // 0.4 → 0.5: no legacy yet. The run's start is unknown (0 = not shown).
  5: (raw) => ({ ...raw, version: 6, legacy: createLegacy(0) }),
  // 0.5 → 0.6: records start at the current production (seeded by the engine, no stamp), merchant on his way.
  6: (raw) => ({ ...raw, version: 7, records: createRecords(), merchant: createMerchant() }),
  // 0.6 → 0.7: the Guild Hall opens empty; the lineage has found no relic yet.
  7: (raw) => ({
    ...raw,
    version: 8,
    guild: {},
    legacy: isPlainObject(raw.legacy) ? { ...raw.legacy, relics: [] } : raw.legacy,
  }),
}

/** Gold Coin prices of the five levels of the 0.3 Anvil tool (for the refund). */
const OLD_ANVIL_TOOL_COSTS = [5, 18, 65, 220, 600]

function migrate(raw: RawSave): { save: RawSave | null; error?: string } {
  let current = raw
  let guard = 0
  while (typeof current.version === 'number' && current.version < SAVE_VERSION && guard++ < 100) {
    const step = MIGRATIONS[current.version]
    if (!step) return { save: null, error: `no migration from version ${current.version}` }
    current = step(current)
  }
  if (typeof current.version !== 'number') return { save: null, error: 'missing version' }
  if (current.version > SAVE_VERSION) return { save: null, error: `save is from a newer version (${current.version})` }
  return { save: current }
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

function isFiniteNonNegative(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0
}

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string')
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** Returns a clean GameState, or null if anything is missing, malformed or impossible. */
export function validateState(raw: unknown): GameState | null {
  if (!isPlainObject(raw)) return null
  if (raw.version !== SAVE_VERSION) return null
  const { ingots, totalProduced, totalClicks, clickPower, productionPerSecond, lastSavedAt } = raw
  if (
    !isFiniteNonNegative(ingots) ||
    !isFiniteNonNegative(totalProduced) ||
    !isFiniteNonNegative(totalClicks) ||
    !isFiniteNonNegative(clickPower) ||
    !isFiniteNonNegative(productionPerSecond) ||
    !isFiniteNonNegative(lastSavedAt)
  ) {
    return null
  }
  // You can never hold more than you have ever produced.
  if (ingots > totalProduced * (1 + 1e-9) + 1e-6) return null
  if (!isPlainObject(raw.producers)) return null
  const producers: Record<string, number> = {}
  for (const [id, count] of Object.entries(raw.producers)) {
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) return null
    if (count > 0) producers[id] = count
  }
  if (!isStringArray(raw.purchasedUpgrades) || !isStringArray(raw.unlockedAchievements)) return null

  // v0.2: Gold Coins, tools, armory.
  const { goldCoins, totalGoldCoins } = raw
  if (!isFiniteNonNegative(goldCoins) || !isFiniteNonNegative(totalGoldCoins)) return null
  if (goldCoins > totalGoldCoins + 1e-6) return null
  if (!isPlainObject(raw.tools)) return null
  const tools: Record<string, number> = {}
  for (const [id, level] of Object.entries(raw.tools)) {
    if (typeof level !== 'number' || !Number.isInteger(level) || level < 0 || level > 100) return null
    if (level > 0) tools[id] = level
  }
  const armory = validateArmory(raw.armory)
  if (!armory) return null

  // v0.4: anvil level.
  if (!isFiniteNonNegative(raw.anvil)) return null
  const anvil = Math.min(ANVIL_MAX_LEVEL, Math.floor(raw.anvil))

  // v0.3: materials in stock.
  if (!isPlainObject(raw.materials)) return null
  const materials: Record<string, number> = {}
  for (const [id, amount] of Object.entries(raw.materials)) {
    if (!isFiniteNonNegative(amount)) return null
    if (amount > 0) materials[id] = amount
  }

  // v0.5: legacy (Embers, Old Masters, past runs).
  const legacy = validateLegacy(raw.legacy)
  if (!legacy) return null
  // The heir's purse is counted as produced, so the check above still holds.
  if (legacy.inherited > totalProduced + 1e-6) return null

  // v0.6
  const records = validateRecords(raw.records)
  const merchant = validateMerchant(raw.merchant)
  if (!records || !merchant) return null

  // v0.7: Guild Hall levels (unknown upgrades dropped).
  if (!isPlainObject(raw.guild)) return null
  const guild: Record<string, number> = {}
  for (const [id, level] of Object.entries(raw.guild)) {
    if (typeof level !== 'number' || !Number.isInteger(level) || level < 0 || level > 10_000) return null
    if (level > 0 && GUILD_MAP[id]) guild[id] = level
  }

  // v0.9.1: the hammer. A save from before turns its Resonance upgrades into weight.
  const resonance = migrateResonance([...new Set(raw.purchasedUpgrades)])
  const hammer = raw.hammer === undefined ? { ...createHammer(), weight: resonance.weight } : validateHammer(raw.hammer)
  if (!hammer) return null
  if (raw.hammer !== undefined) hammer.weight += resonance.weight

  // v0.12: grandfather's mine. A save from before that had copper finds it open down to it.
  // v0.12.1: a mine from before the iron followed the forge's output is topped up to cover it.
  const found =
    raw.mine === undefined
      ? mineForOldSave({ totalProduced, producers, purchasedUpgrades: resonance.purchased })
      : validateMine(raw.mine)
  if (!found) return null
  const before = typeof raw.gameVersion !== 'string' || compareVersions(raw.gameVersion, IRON_FOLLOWS_OUTPUT) < 0
  const mine = raw.mine !== undefined && before ? topUpMine(found, { producers, purchasedUpgrades: resonance.purchased }) : found

  const state: GameState = {
    version: SAVE_VERSION,
    ingots,
    totalProduced,
    totalClicks: Math.floor(totalClicks),
    producers,
    purchasedUpgrades: resonance.purchased,
    unlockedAchievements: [...new Set(raw.unlockedAchievements)],
    clickPower,
    productionPerSecond,
    lastSavedAt,
    goldCoins,
    totalGoldCoins,
    tools,
    guild,
    armory,
    materials,
    anvil,
    legacy,
    records,
    merchant,
    guide: createGuide(),
    hammer,
    mine,
  }
  // v0.9: the first hour. A save from before has none: it gets what it has reached.
  state.guide = validateGuide(raw.guide, state.legacy.retirements) ?? guideForOldSave(state)
  return state
}

/** v0.12: the mine (unknown galleries and gear dropped, levels kept in range). */
function validateMine(raw: unknown): MineState | null {
  if (!isPlainObject(raw)) return null
  const { depth, lift, strikes } = raw
  if (typeof raw.open !== 'boolean' || !isFiniteNonNegative(depth) || !isFiniteNonNegative(strikes)) return null
  if (typeof lift !== 'number' || !Number.isInteger(lift) || lift < 1) return null
  if (!isPlainObject(raw.miners) || !isPlainObject(raw.gear)) return null
  const miners: Record<string, number> = {}
  for (const [id, count] of Object.entries(raw.miners)) {
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) return null
    if (count > 0 && id in MINE_LAYER_MAP) miners[id] = Math.min(10_000, count)
  }
  const gear: Record<string, number> = {}
  for (const [id, level] of Object.entries(raw.gear)) {
    if (typeof level !== 'number' || !Number.isInteger(level) || level < 0) return null
    const def = MINE_GEAR_MAP[id as MineGearId]
    if (def && level > 0) gear[id] = Math.min(def.maxLevel, level)
  }
  return {
    open: raw.open,
    depth: Math.min(MINE_MAX_DEPTH, depth),
    miners,
    lift: Math.min(500, lift),
    gear,
    strikes: Math.floor(strikes),
  }
}

/** v0.9.1: weight, runes (unknown ones dropped), sockets and the stored temper. */
function validateHammer(raw: unknown): HammerState | null {
  if (!isPlainObject(raw)) return null
  const { weight, temper } = raw
  if (!isFiniteNonNegative(weight) || !isFiniteNonNegative(temper)) return null
  if (!isStringArray(raw.runes) || !Array.isArray(raw.slots)) return null
  const runes = [...new Set(raw.runes)].filter((id) => id in RUNE_MAP)
  const slots: (string | null)[] = [null, null, null]
  raw.slots.slice(0, 3).forEach((id, i) => {
    if (typeof id === 'string' && runes.includes(id) && !slots.includes(id)) slots[i] = id
  })
  // v0.9.3: rune levels (a save from 0.9.1 or 0.9.2 has none: every rune is at level 1).
  const levels: Record<string, number> = {}
  if (raw.levels !== undefined) {
    if (!isPlainObject(raw.levels)) return null
    for (const [id, level] of Object.entries(raw.levels)) {
      if (typeof level !== 'number' || !Number.isInteger(level) || level < 1) return null
      if (runes.includes(id) && level > 1) levels[id] = Math.min(RUNE_MAX_LEVEL, level)
    }
  }
  return { weight: Math.min(1000, Math.floor(weight)), runes, levels, slots, temper: Math.min(temper, 365 * 86_400) }
}

function validateGuide(raw: unknown, retirements: number): GuideState | null {
  if (!isPlainObject(raw)) return null
  if (!isStringArray(raw.revealed) || !isStringArray(raw.tips) || !isFiniteNonNegative(raw.goal)) return null
  // v0.10: the king's commissions (a save from before starts them, unless it has an heir already).
  const commission = raw.commission === undefined ? firstCommission({ legacy: { retirements } }) : raw.commission
  if (!isFiniteNonNegative(commission)) return null
  return {
    revealed: [...new Set(raw.revealed)].filter((s): s is Section => (SECTIONS as readonly string[]).includes(s)),
    tips: [...new Set(raw.tips)].slice(0, 100),
    goal: Math.min(GOALS.length, Math.floor(raw.goal)),
    commission: Math.min(COMMISSIONS.length, Math.floor(commission)),
  }
}

function validateRecords(raw: unknown): RecordsState | null {
  if (!isPlainObject(raw)) return null
  const { bestStep, sparks, starfalls, scrolls } = raw
  if (![bestStep, sparks, starfalls, scrolls].every(isFiniteNonNegative)) return null
  // Legendary orders delivered: added in 0.6.1, so older saves don't have it.
  const legendaryOrders = raw.legendaryOrders === undefined ? 0 : raw.legendaryOrders
  if (!isFiniteNonNegative(legendaryOrders)) return null
  // v0.10: the stats page's counters (0 in older saves).
  const extra = (key: string) => (raw[key] === undefined ? 0 : raw[key])
  const [playedSeconds, bestStrike, eventsCaught, ordersDelivered] = ['playedSeconds', 'bestStrike', 'eventsCaught', 'ordersDelivered'].map(
    extra,
  )
  if (![playedSeconds, bestStrike, eventsCaught, ordersDelivered].every(isFiniteNonNegative)) return null
  return {
    bestStep: bestStep as number,
    sparks: Math.floor(sparks as number),
    starfalls: Math.floor(starfalls as number),
    scrolls: Math.floor(scrolls as number),
    legendaryOrders: Math.floor(legendaryOrders),
    playedSeconds: playedSeconds as number,
    bestStrike: bestStrike as number,
    eventsCaught: Math.floor(eventsCaught as number),
    ordersDelivered: Math.floor(ordersDelivered as number),
  }
}

function validateMerchant(raw: unknown): MerchantState | null {
  if (!isPlainObject(raw)) return null
  const { offer, nextVisitIn, blessings, anvilDiscount } = raw
  if (!isFiniteNonNegative(nextVisitIn) || !isFiniteNonNegative(blessings) || !isFiniteNonNegative(anvilDiscount)) {
    return null
  }
  if (anvilDiscount >= 1) return null
  let scrolls: string[] | null = null
  if (offer !== null) {
    if (!Array.isArray(offer) || offer.length > 6 || !offer.every((id) => typeof id === 'string')) return null
    // A scroll removed from the game: dropped; an empty table means the merchant left.
    const known = offer.filter((id: string) => SCROLL_MAP[id])
    scrolls = known.length ? known : null
  }
  return {
    offer: scrolls,
    nextVisitIn: Math.min(nextVisitIn, MERCHANT.visitEverySeconds),
    blessings: Math.floor(blessings),
    anvilDiscount,
  }
}

function validateLegacy(raw: unknown): LegacyState | null {
  if (!isPlainObject(raw)) return null
  const { embers, totalEmbers, pastProduced, inherited, retirements, bestRun, runStartedAt } = raw
  if (
    !isFiniteNonNegative(embers) ||
    !isFiniteNonNegative(totalEmbers) ||
    !isFiniteNonNegative(pastProduced) ||
    !isFiniteNonNegative(inherited) ||
    !isFiniteNonNegative(retirements) ||
    !isFiniteNonNegative(bestRun) ||
    !isFiniteNonNegative(runStartedAt)
  ) {
    return null
  }
  if (embers > totalEmbers + 1e-9) return null
  if (!isPlainObject(raw.masters)) return null
  // v0.7: relics found (unknown ones dropped, each kept once).
  if (!isStringArray(raw.relics)) return null
  const relics = [...new Set(raw.relics)].filter((id) => RELIC_MAP[id] !== undefined)
  const masters: Record<string, number> = {}
  for (const [id, level] of Object.entries(raw.masters)) {
    if (typeof level !== 'number' || !Number.isInteger(level) || level < 0 || level > 10_000) return null
    const def = MASTER_MAP[id]
    if (!def || level === 0) continue // a master removed from the game: dropped
    masters[id] = def.maxLevel === undefined ? level : Math.min(def.maxLevel, level)
  }
  // v0.10: time played this run and the history of generations (absent from older saves).
  const runPlayed = raw.runPlayed === undefined ? 0 : raw.runPlayed
  if (!isFiniteNonNegative(runPlayed)) return null
  // The history is only told, never used for a number: a broken entry is dropped, not the save.
  const history: RunRecord[] = []
  if (Array.isArray(raw.history)) {
    for (const entry of raw.history.slice(-50)) {
      if (!isPlainObject(entry)) continue
      const { generation, played, produced, embers: got, endedAt } = entry
      if (![generation, played, produced, got, endedAt].every(isFiniteNonNegative)) continue
      history.push({
        generation: Math.floor(generation as number),
        played: played as number,
        produced: produced as number,
        embers: Math.floor(got as number),
        endedAt: endedAt as number,
      })
    }
  }
  // v0.11: Embers given rather than earned. Older saves don't have the count: whatever goes beyond what
  // the line's production is worth was a gift (the king's last commission, v0.10.0).
  const bonusRaw = raw.bonusEmbers === undefined ? Math.max(0, Math.floor(totalEmbers) - totalEmbersFor(pastProduced)) : raw.bonusEmbers
  if (!isFiniteNonNegative(bonusRaw)) return null
  const bonusEmbers = Math.min(Math.floor(bonusRaw), Math.floor(totalEmbers))
  return {
    embers: Math.floor(embers),
    totalEmbers: Math.floor(totalEmbers),
    bonusEmbers,
    pastProduced,
    inherited,
    retirements: Math.floor(retirements),
    masters,
    relics,
    bestRun,
    runStartedAt,
    runPlayed,
    history,
  }
}

function validateOrder(raw: unknown): ArmoryOrder | null {
  if (!isPlainObject(raw)) return null
  const { id, clientId, itemName, icon, cost, reward, createdAt } = raw
  if (typeof id !== 'number' || !Number.isInteger(id) || id < 1) return null
  if (typeof clientId !== 'string' || typeof itemName !== 'string' || typeof icon !== 'string') return null
  if (!isFiniteNonNegative(cost) || !isFiniteNonNegative(reward) || !isFiniteNonNegative(createdAt)) return null
  const order: ArmoryOrder = { id, clientId, itemName, icon, cost, reward, createdAt }
  // Rarity (0.6.1): an unknown one is dropped and the order counts as common.
  if (typeof raw.rarity === 'string' && raw.rarity in ORDER_RARITY_MAP) order.rarity = raw.rarity as OrderRarity
  // Legend (0.8.4): legendary orders from before get their name now, the same one a new order would.
  if (order.rarity === 'legendary') {
    const legend = typeof raw.legend === 'string' && raw.legend in LEGEND_MAP ? raw.legend : legendFor(itemName, id)?.id
    if (legend) order.legend = legend
  }
  if (raw.material !== undefined || raw.materialAmount !== undefined) {
    if (typeof raw.material !== 'string' || !isFiniteNonNegative(raw.materialAmount)) return null
    order.material = raw.material
    order.materialAmount = raw.materialAmount
  }
  return order
}

function validateArmory(raw: unknown): ArmoryState | null {
  if (!isPlainObject(raw) || !Array.isArray(raw.orders) || raw.orders.length > MAX_SAVED_ORDERS) return null
  const orders: ArmoryOrder[] = []
  for (const o of raw.orders) {
    const order = validateOrder(o)
    if (!order) return null
    orders.push(order)
  }
  const { reputation, reputationTarget, delivered, nextOrderId } = raw
  if (!isFiniteNonNegative(reputation) || !isFiniteNonNegative(reputationTarget)) return null
  if (typeof delivered !== 'number' || !Number.isInteger(delivered) || delivered < 0) return null
  if (typeof nextOrderId !== 'number' || !Number.isInteger(nextOrderId) || nextOrderId < 1) return null
  if (orders.some((o) => o.id >= nextOrderId)) return null
  return { orders, reputation, reputationTarget, delivered, nextOrderId }
}

export function parseSave(json: string): { state: GameState | null; error?: string } {
  let raw: unknown
  try {
    raw = JSON.parse(json)
  } catch {
    return { state: null, error: 'not valid JSON' }
  }
  if (!isPlainObject(raw)) return { state: null, error: 'not an object' }
  const migrated = migrate(raw)
  if (!migrated.save) return { state: null, error: migrated.error }
  const state = validateState(migrated.save)
  return state ? { state } : { state: null, error: 'failed validation' }
}

// ---------------------------------------------------------------------------
// Load / save
// ---------------------------------------------------------------------------

export interface LoadResult {
  state: GameState | null
  source: 'primary' | 'backup' | 'none'
  issues: string[]
  /** v0.7.9: the game version that wrote the save (for What's new), when it says. */
  gameVersion?: string
}

/** The "gameVersion" a save was written by, without validating anything else. */
function savedGameVersion(json: string): string | undefined {
  try {
    const raw = JSON.parse(json) as { gameVersion?: unknown }
    return typeof raw.gameVersion === 'string' && /^\d+(\.\d+)*$/.test(raw.gameVersion) ? raw.gameVersion : undefined
  } catch {
    return undefined
  }
}

function safeGet(storage: StorageLike, key: string): string | null {
  try {
    return storage.getItem(key)
  } catch {
    return null
  }
}

export function loadGame(storage: StorageLike): LoadResult {
  const issues: string[] = []
  const primary = safeGet(storage, SAVE_KEY)
  if (primary !== null) {
    const parsed = parseSave(primary)
    if (parsed.state) return { state: parsed.state, source: 'primary', issues, gameVersion: savedGameVersion(primary) }
    issues.push(`Main save unreadable (${parsed.error}).`)
    // Keep the unreadable save aside instead of losing it.
    try {
      storage.setItem(CORRUPT_KEY, primary)
    } catch {
      /* storage full or unavailable */
    }
  }
  const backup = safeGet(storage, BACKUP_KEY)
  if (backup !== null) {
    const parsed = parseSave(backup)
    if (parsed.state) return { state: parsed.state, source: 'backup', issues, gameVersion: savedGameVersion(backup) }
    issues.push(`Backup save unreadable (${parsed.error}).`)
  }
  return { state: null, source: 'none', issues }
}

export interface SaveResult {
  ok: boolean
  error?: string
  /** The JSON that was written (also used for the cloud copy and exports). */
  json?: string
}

/** Validated JSON for a state stamped at `now`, or null if the state is not savable. */
export function serializeState(state: GameState, now: number): string | null {
  const payload = { ...state, version: SAVE_VERSION, gameVersion: GAME_VERSION, lastSavedAt: now }
  if (!validateState(payload)) return null
  try {
    const json = JSON.stringify(payload)
    return parseSave(json).state ? json : null
  } catch {
    return null
  }
}

/**
 * Writes the state. Validates first and never overwrites a valid save with bad data.
 * The previous valid save is rotated into the backup slot.
 */
export function saveGame(storage: StorageLike, state: GameState, now: number): SaveResult {
  const json = serializeState(state, now)
  if (json === null) return { ok: false, error: 'State failed validation; previous save kept.' }
  return writeSaveJson(storage, json)
}

/** Writes already-validated save JSON, rotating the previous valid save into the backup slot. */
export function writeSaveJson(storage: StorageLike, json: string): SaveResult {
  try {
    const previous = storage.getItem(SAVE_KEY)
    if (previous !== null && parseSave(previous).state) storage.setItem(BACKUP_KEY, previous)
    storage.setItem(SAVE_KEY, json)
    return { ok: true, json }
  } catch (err) {
    return { ok: false, error: `Storage write failed: ${String(err)}` }
  }
}

// ---------------------------------------------------------------------------
// Save codes (export / import between browsers)
// ---------------------------------------------------------------------------

export const SAVE_CODE_PREFIX = 'FORGEMASTER-1:'

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary)
}

function fromBase64(code: string): string {
  const binary = atob(code)
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
}

/** A copy-pasteable code for a save: "FORGEMASTER-1:" + base64(JSON). */
export function encodeSaveCode(json: string): string {
  return SAVE_CODE_PREFIX + toBase64(json)
}

/**
 * Reads what a player pasted or loaded from a file: a save code, with or without
 * its prefix and line breaks, or the raw save JSON.
 *
 * v0.7.5: also a whole message holding a code, as it arrives when you send it to yourself from
 * another device. The code is what follows its prefix; words after it are left out.
 */
export function decodeSaveText(text: string): { state: GameState | null; error?: string } {
  const trimmed = text.trim()
  if (!trimmed) return { state: null, error: 'empty' }
  if (trimmed.startsWith('{')) return parseSave(trimmed)
  const at = trimmed.indexOf(SAVE_CODE_PREFIX)
  if (at < 0) return decodeCodeBody(trimmed.replace(/\s+/g, ''))
  // Pieces of code split by line breaks; try them all, then fewer, in case a sentence follows.
  const pieces =
    trimmed
      .slice(at + SAVE_CODE_PREFIX.length)
      .match(/^[A-Za-z0-9+/=_-]+(?:\s+[A-Za-z0-9+/=_-]+)*/)?.[0]
      .split(/\s+/) ?? []
  let last: { state: GameState | null; error?: string } = { state: null, error: 'not a save code' }
  for (let count = pieces.length; count >= 1; count--) {
    last = decodeCodeBody(pieces.slice(0, count).join(''))
    if (last.state) return last
  }
  return last
}

function decodeCodeBody(body: string): { state: GameState | null; error?: string } {
  let json: string
  try {
    json = fromBase64(body)
  } catch {
    return { state: null, error: 'not a save code' }
  }
  return parseSave(json)
}

export function clearSave(storage: StorageLike): void {
  for (const key of [SAVE_KEY, BACKUP_KEY, CORRUPT_KEY]) {
    try {
      storage.removeItem(key)
    } catch {
      /* ignore */
    }
  }
}

// ---------------------------------------------------------------------------
// Storage access
// ---------------------------------------------------------------------------

export function createMemoryStorage(): StorageLike {
  const data = new Map<string, string>()
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  }
}

/** LocalStorage when it works; otherwise an in-memory fallback so the game still runs. */
export function getBrowserStorage(): { storage: StorageLike; persistent: boolean } {
  try {
    const ls = window.localStorage
    const probe = 'forgemaster.probe'
    ls.setItem(probe, '1')
    ls.removeItem(probe)
    return { storage: ls, persistent: true }
  } catch {
    return { storage: createMemoryStorage(), persistent: false }
  }
}
