import { BALANCE } from '../data/balance'
import { SECTION_TEXT } from '../i18n/guide'
import { ALL_TIPS, currentCommission, currentGoal, isSectionOpen, newSections } from './guide'
import { L, plural } from '../i18n'
import { formatInteger, formatNumber } from '../utils/format'
import {
  tAchievement,
  tAnvilForm,
  tClient,
  tEvent,
  tItem,
  tLegend,
  tMaterial,
  tMaterialFound,
  tProducerPlural,
  tRareItem,
  tRelic,
  tScroll,
} from '../i18n/data'
import { getOrderLegend } from '../data/legends'
import { EVENTS } from '../data/events'
import { MASTER_MAP } from '../data/legacy'
import { MERCHANT, SCROLL_MAP } from '../data/merchant'
import { MILESTONES } from '../data/milestones'
import { PRODUCER_MAP } from '../data/producers'
import { UPGRADE_MAP } from '../data/upgrades'
import type {
  ActiveEffect,
  BuyMode,
  ClickResult,
  ComboState,
  ComboView,
  ArmoryOrder,
  EventOutcome,
  GameState,
  IconId,
  LegacyState,
  OfflineReport,
  OrderRarity,
  ScrollRarity,
  SpawnedEvent,
  Toast,
  ToastKind,
} from '../types/game'
import { findNewAchievements } from './achievements'
import { EMPTY_COMBO, getComboCount, getComboMultiplier, getComboView, registerComboClick } from './combo'
import { canAfford, getPurchaseQuote } from './economy'
import { addEffect, getTemporaryMultiplier, pruneEffects } from './effects'
import { computeBlessedReward, createSpawn, scheduleNextEvent, type RandomFn } from './events'
import type { CommissionReward } from '../data/commissions'
import { RUNE_MAP, type RuneId } from '../data/hammer'
import {
  getRuneBlocker,
  getRuneLevel,
  getRuneUpgradeBlocker,
  getRuneUpgradeCost,
  getRuneValue,
  getWeightCost,
  hasRune,
  withRuneEquipped,
  withRuneRemoved,
} from './hammer'
import { CLOUD_OFF, CLOUD_TIMEOUT_MS, CloudSync, withTimeout, type CloudStatus, type RemoteSaveStore } from './cloudSave'
import { computeOfflineGain, mergeOfflineReports, offlineCapLeft, slowCapLeft } from './offline'
import { computeClickGain, getClickProductionShare, isProducerAvailable, withDerivedValues } from './production'
import {
  canBuyMaster,
  canRetire,
  getLegacyBoosts,
  getMasterCost,
  getMasterLevel,
  getNextEmberAt,
  getPendingEmbers,
  getMasteryEmbers,
  getRunProduced,
  isLegacyRevealed,
  type LegacyBoosts,
} from './legacy'
import {
  clearSave,
  createInitialState,
  decodeSaveText,
  encodeSaveCode,
  loadGame,
  parseSave,
  serializeState,
  writeSaveJson,
  type LoadResult,
  type StorageLike,
} from './saveSystem'
import { canPurchaseUpgrade } from './upgrades'
import { TOOL_MAP } from '../data/tools'
import { getToolEffects, getToolLevel, getNextToolLevel, type ComboModifiers, type ToolEffects } from './tools'
import { GUILD_MAP } from '../data/guild'
import { RELIC_DROPS, relicChance } from '../data/relics'
import {
  canBuyGuild,
  getGuildCost,
  getGuildEffects,
  getGuildLevel,
  getWorkshopProgress,
  isGuildOpen,
  type GuildEffects,
} from './guild'
import { describeRelic, rollRelic } from './relics'
import { ORDER_CLIENT_MAP, ORDER_RARITY_MAP } from '../data/orders'
import { addMaterials, getDiscoveredMaterials, getMaterialRates, getMintableCoins, MATERIAL_SOURCES } from './materials'
import { MINE, MINE_GEAR_MAP, MINE_LAYER_MAP, MINE_LAYERS, type MineGearId, type MineLayerId } from '../data/mine'
import {
  createMine,
  digMine,
  getGearCost,
  getGearLevel,
  getLiftCost,
  getMaxMiners,
  getMineFlow,
  getMinersCost,
  isLayerOpen,
  MINED_MATERIALS,
  openedMine,
  strikeRockFace,
  type MineFlow,
  type MineMods,
} from './mine'
import { tMineLayer } from '../i18n/mine'
import {
  getAnvilEffects,
  getAnvilForm,
  getAnvilIronCost,
  getAnvilLevelCost,
  canUpgradeAnvil,
  getOrderReward,
  CRYSTAL_SONG,
  songLeft,
  type AnvilEffects,
} from './anvil'
import { getJackpotGain, getRecordStep, isMajorRecord, rollJackpot } from './luck'
import { describeScroll, drawOffer, scrollCoins, scrollIcon, scrollIngots, scrollMaterial, scrollWorkers } from './merchant'
import {
  ARMORY_CAPACITY,
  canDeliverOrder,
  completeOrder,
  gainReputation,
  getCoinDropValue,
  getReputationTarget,
  type ArmoryBonus,
  getReputationProgress,
  getStrikeReputation,
  isArmoryUnlocked,
} from './armory'

export interface EngineOptions {
  storage: StorageLike
  /** False when LocalStorage is unavailable and saves only live in memory. */
  persistent?: boolean
  now?: () => number
  random?: RandomFn
  /** Disable to drive the engine manually (tests). */
  attachToDocument?: boolean
}

export interface SaveStatus {
  lastSavedAt: number | null
  ok: boolean
  persistent: boolean
  error?: string
  cloud: CloudStatus
}

export type ImportPreview = { ok: true; state: GameState } | { ok: false; error: string }

/** Immutable view of the game handed to the UI. */
export interface GameSnapshot {
  now: number
  state: GameState
  /** v0.9.1: the hammer's runes at work right now. */
  hammer: {
    /** Rune of Drive: the workers' share of your combo (1 = nothing now). */
    elan: number
    /** Rune of Temper: seconds of full-rate time away stored, and the most it can hold. */
    temper: number
    temperMax: number
  }
  buyMode: BuyMode
  combo: ComboView
  effects: ActiveEffect[]
  spawnedEvent: SpawnedEvent | null
  toasts: Toast[]
  offlineReport: OfflineReport | null
  /** Passive production including temporary effects. */
  effectiveProduction: number
  /** What the next strike yields with the current combo and effects. */
  strikeValue: number
  productionShare: number
  saveStatus: SaveStatus
  loadIssues: string[]
  toolEffects: ToolEffects
  /** Materials made per second (discovered ones only). */
  materialRates: Record<string, number>
  anvil: AnvilEffects & {
    /** Strikes the anvil made on its own since the page opened (for the animation). */
    autoStrikes: number
    /** Ingots per second those automatic strikes add right now. */
    autoIncome: number
    /** Steel (v0.7): strikes of the current rhythm (the next multiple of rhythmEvery rings). */
    streak: number
    /** Crystal (v0.7): 0..1 charge towards the next song. */
    charge: number
    /** Crystal (v0.7.4): 0..1 of the song still to play (0 = silent). */
    song: number
  }
  /** Guild Hall (v0.7). */
  guild: {
    open: boolean
    /** Tool levels bought, of how many: the hall opens when they are all bought. */
    workshop: { owned: number; total: number }
    effects: GuildEffects
    /** Price multiplier (the Founders' Charter relic). */
    discount: number
  }
  /** Relics (v0.7): the last one found, so the UI can celebrate it once. */
  relicFound: { id: string; seq: number } | null
  /** Last production record stamped (v0.6): the UI shows a stamp when the id changes. */
  record: { id: number; step: number; major: boolean } | null
  merchant: {
    /** Scrolls on the table with today's numbers, or null when the merchant is away. */
    offer: { id: string; name: string; rarity: ScrollRarity; icon: IconId; text: string }[] | null
    /** Seconds of play before he comes back. */
    nextVisitIn: number
  }
  legacy: {
    /** The Legacy tab is shown. */
    revealed: boolean
    /** Embers passing the forge on now would give. */
    pending: number
    /** v0.11: Embers the mastered workers would add if the forge were passed on now. */
    mastery: number
    canRetire: boolean
    /** Ingots produced this run (without the heir's purse). */
    runProduced: number
    /** Run total (as in state.totalProduced) at which the next Ember is earned. */
    nextEmberAt: number
    generation: number
    boosts: LegacyBoosts
  }
  armory: {
    unlocked: boolean
    capacity: number
    /** 0..1 towards the next customer. */
    progress: number
    /** The board is full and a customer is waiting for a free slot. */
    customerWaiting: boolean
  }
  /** v0.12: grandfather's mine: its flow as things stand, and what is happening down there. */
  mine: {
    flow: MineFlow
    /** A rich vein sparkles (tap it before `expiresAt`), or runs rich until `activeUntil`. */
    richVein: { id: number; layer: MineLayerId; expiresAt: number; activeUntil: number | null } | null
    /** A gallery cracks (shore it before `expiresAt`), or is blocked until `downUntil`. */
    caveIn: { id: number; layer: MineLayerId; expiresAt: number; downUntil: number | null } | null
  }
  /** False while another tab runs the game (this one is read-only). */
  active: boolean
}

/**
 * Framework-agnostic simulation. Owns the game state, runs an independent
 * loop based on elapsed real time, and notifies subscribers (React) on change.
 *
 * Time invariant: `creditedUntil` is the moment up to which production has been
 * added to the balance. Saves are stamped with it, so a save always describes
 * "balances as of lastSavedAt" and offline time is never counted twice or lost.
 */
export class GameEngine {
  private state: GameState
  private combo: ComboState = EMPTY_COMBO
  private effects: ActiveEffect[] = []
  private spawned: SpawnedEvent | null = null
  private nextEventAt: number
  private toasts: Toast[] = []
  private pendingOffline: OfflineReport | null = null
  private buyMode: BuyMode = 1
  private creditedUntil: number
  private hiddenSince: number | null = null
  private lastAutosaveAt: number
  private saveStatus: SaveStatus
  /** v0.12: materials found so far (the toasts announce new ones). */
  private discovered: string[]
  /** v0.12: the mine's flow (with its events) and its events. */
  private mineFlow: MineFlow
  private richVein: GameSnapshot['mine']['richVein'] = null
  private caveIn: GameSnapshot['mine']['caveIn'] = null
  private nextRichAt = 0
  private nextCaveAt = 0
  private idCounter = 1
  /** lastSavedAt of the save found in this browser at startup (0 if none). */
  private readonly localBaselineAt: number
  private cloud: CloudSync | null = null
  private cloudConnecting = false
  private toolFx: ToolEffects = getToolEffects({})
  private materialRates: Record<string, number> = {}
  private anvilFx: AnvilEffects = getAnvilEffects(0)
  private legacyFx: LegacyBoosts
  /** The Legacy tab was already shown (announced once when it first appears). */
  private legacyRevealed: boolean
  /** Last production record reached during this session (v0.6). */
  private recordEvent: { id: number; step: number; major: boolean } | null = null
  /** v0.7: strikes in the current rhythm (steel anvil) and towards the next song (crystal anvil). */
  private streak = 0
  private charge = 0
  private relicFound: { id: string; seq: number } | null = null
  private autoStrikeProgress = 0
  private autoStrikes = 0
  /** True while another tab owns the game: no simulation, no saving. */
  private suspended = false
  private timer: ReturnType<typeof setInterval> | null = null
  private listeners = new Set<() => void>()
  private snapshot: GameSnapshot

  private readonly storage: StorageLike
  private readonly now: () => number
  private readonly random: RandomFn
  private readonly attachToDocument: boolean
  readonly loadResult: LoadResult

  constructor(options: EngineOptions) {
    this.storage = options.storage
    this.now = options.now ?? (() => Date.now())
    this.random = options.random ?? Math.random
    this.attachToDocument = options.attachToDocument ?? typeof document !== 'undefined'
    const now = this.now()

    this.loadResult = loadGame(this.storage)
    this.state = withDerivedValues(this.loadResult.state ?? createInitialState(now))
    this.toolFx = getToolEffects(this.state.tools)
    this.mineFlow = getMineFlow(this.state)
    this.materialRates = getMaterialRates(this.state, {}, this.mineFlow)
    this.anvilFx = getAnvilEffects(this.state.anvil)
    this.legacyFx = getLegacyBoosts(this.state.legacy)
    this.legacyRevealed = isLegacyRevealed(this.state)
    this.seedRecord()
    this.discovered = getDiscoveredMaterials(this.state)
    this.creditedUntil = now
    this.lastAutosaveAt = now
    this.localBaselineAt = this.loadResult.state?.lastSavedAt ?? 0
    this.saveStatus = {
      lastSavedAt: this.loadResult.state ? this.loadResult.state.lastSavedAt : null,
      ok: true,
      persistent: options.persistent ?? true,
      cloud: CLOUD_OFF,
    }
    this.nextEventAt = scheduleNextEvent(now, this.random, true, this.toolFx.events.frequency)

    // Offline production since the last save.
    if (this.loadResult.state) {
      this.registerAway((now - this.loadResult.state.lastSavedAt) / 1000)
    }
    this.checkProgression(now)
    this.feedArmory(0)
    this.snapshot = this.buildSnapshot(now)
  }

  // -------------------------------------------------------------------------
  // Lifecycle
  // -------------------------------------------------------------------------

  start = (): void => {
    if (this.timer !== null || this.suspended) return
    this.timer = setInterval(() => this.tick(), BALANCE.tickMs)
    if (this.attachToDocument) {
      document.addEventListener('visibilitychange', this.handleVisibilityChange)
      window.addEventListener('pagehide', this.handlePageHide)
      window.addEventListener('beforeunload', this.handlePageHide)
      if (document.visibilityState === 'hidden') this.hiddenSince = this.now()
    }
  }

  stop = (): void => {
    if (this.timer !== null) clearInterval(this.timer)
    this.timer = null
    if (this.attachToDocument) {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange)
      window.removeEventListener('pagehide', this.handlePageHide)
      window.removeEventListener('beforeunload', this.handlePageHide)
    }
    this.save(this.now(), 'force')
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSnapshot = (): GameSnapshot => this.snapshot

  // -------------------------------------------------------------------------
  // Simulation loop
  // -------------------------------------------------------------------------

  /** One simulation step. Safe to call at any rate: production depends on elapsed time only. */
  tick = (now: number = this.now()): void => {
    if (this.hiddenSince !== null) return
    this.advance(now)
    this.updateTimers(now)
    this.checkProgression(now)
    this.feedArmory(0)
    if (now - this.lastAutosaveAt >= BALANCE.autosaveMs) this.save(now)
    this.emit(now)
  }

  /** Credits passive production from `creditedUntil` to `now`. */
  private advance(now: number): void {
    const elapsedMs = now - this.creditedUntil
    if (elapsedMs <= 0) {
      // No time passed, or the clock went backwards: never produce, just re-anchor.
      this.creditedUntil = now
      return
    }
    if (elapsedMs > BALANCE.longGapMs) {
      // Machine slept or the loop was frozen: treat as time away (offline rules).
      this.registerAway(elapsedMs / 1000)
    } else {
      this.addIngots(this.getEffectiveProduction(now) * (elapsedMs / 1000))
      this.state.materials = addMaterials(this.state.materials, this.materialRates, elapsedMs / 1000)
      this.dig(elapsedMs / 1000, now)
      // v0.10: time with the forge open (time away doesn't count).
      this.state.records = { ...this.state.records, playedSeconds: this.state.records.playedSeconds + elapsedMs / 1000 }
      this.state.legacy = { ...this.state.legacy, runPlayed: this.state.legacy.runPlayed + elapsedMs / 1000 }
      this.autoStrike(now, elapsedMs / 1000)
      this.merchantClock(now, elapsedMs / 1000)
    }
    this.creditedUntil = now
  }

  /** Mithril and Adamantite anvils strike on their own (only while the forge is open). */
  private autoStrike(now: number, seconds: number): void {
    if (this.anvilFx.autoPerSecond <= 0) return
    this.autoStrikeProgress += seconds * this.anvilFx.autoPerSecond
    // The epsilon keeps ten 0.1 s ticks from adding up to 0.99999… of a strike.
    const strikes = Math.floor(this.autoStrikeProgress + 1e-9)
    if (strikes <= 0) return
    this.autoStrikeProgress = Math.max(0, this.autoStrikeProgress - strikes)
    this.autoStrikes += strikes
    this.addIngots(this.getAutoStrikeValue(now) * strikes)
  }

  private getAutoStrikeValue(now: number): number {
    return (
      computeClickGain({
        clickPower: this.state.clickPower,
        productionPerSecond: this.state.productionPerSecond,
        productionShare: this.getShare(),
        comboMultiplier: 1,
        temporaryMultiplier: getTemporaryMultiplier(this.effects, 'clickFrenzy', now),
      }) * this.anvilFx.autoPower
    )
  }

  private getShare(): number {
    return getClickProductionShare(this.state.purchasedUpgrades, this.state.tools, this.state.anvil, this.state.hammer.weight)
  }

  /** Rune of Drive (v0.9.1): while the combo is lit, the workers get its bonus too. */
  private getElan(now: number): number {
    if (!hasRune(this.state, 'elan')) return 1
    const combo = getComboMultiplier(getComboCount(this.combo, now, this.comboMods), this.comboMods)
    return 1 + (combo - 1) * getRuneValue(this.state.hammer, 'elan')
  }

  private registerAway(seconds: number): void {
    // Back-to-back absences (the reward modal is still open) share one cap.
    const limit = this.legacyFx.offlineSeconds
    const offline: OfflineReport = {
      ...computeOfflineGain(this.state.productionPerSecond, seconds, offlineCapLeft(this.pendingOffline, limit), slowCapLeft(this.pendingOffline)),
      limitSeconds: limit,
    }
    // Rune of Temper (v0.9.1): the heat stored by striking is spent first, at full rate.
    if (hasRune(this.state, 'temper') && this.state.hammer.temper > 0 && offline.secondsCounted > 0) {
      const tempered = Math.min(this.state.hammer.temper, offline.secondsCounted)
      offline.gain += offline.productionPerSecond * tempered * (1 - offline.efficiency)
      offline.temperedSeconds = tempered
      this.state.hammer = { ...this.state.hammer, temper: this.state.hammer.temper - tempered }
    }
    // Materials made while away go straight into the stock (same rules: 50%, then the low fires).
    const madeAway = addMaterials(
      addMaterials({}, this.materialRates, offline.secondsCounted, offline.efficiency),
      this.materialRates,
      offline.slowSeconds ?? 0,
      offline.slowEfficiency ?? 0,
    )
    this.state.materials = addMaterials(this.state.materials, madeAway, 1)
    // v0.12: the miners keep digging while you are away (same rules as the forge).
    this.dig(offline.secondsCounted * offline.efficiency + (offline.slowSeconds ?? 0) * (offline.slowEfficiency ?? 0), this.now())
    const report = Object.keys(madeAway).length ? { ...offline, materials: madeAway } : offline
    if (this.pendingOffline) {
      this.pendingOffline = mergeOfflineReports(this.pendingOffline, report)
    } else if (report.gain <= 0) {
      return
    } else if (report.secondsAway < BALANCE.offline.modalMinSeconds) {
      this.addIngots(report.gain)
    } else {
      // Shown in the reward modal; added to the balance when the player collects it.
      // Saves already include it, so closing the page never loses it.
      this.pendingOffline = report
    }
  }

  private updateTimers(now: number): void {
    this.effects = pruneEffects(this.effects, now)
    // Merchant's Steady Rhythm: the combo stays full while it lasts.
    if (this.effects.some((e) => e.kind === 'comboLock')) {
      this.combo = { count: BALANCE.combo.maxCount, lastClickAt: now }
    }
    if (this.combo.count > 0 && getComboCount(this.combo, now, this.comboMods) === 0) this.combo = EMPTY_COMBO
    if (this.spawned && now >= this.spawned.expiresAt) {
      this.spawned = null
      this.nextEventAt = scheduleNextEvent(now, this.random, false, this.toolFx.events.frequency)
    }
    if (!this.spawned && now >= this.nextEventAt) {
      this.spawned = createSpawn(this.nextId(), now, this.random)
    }
    if (this.toasts.length) this.toasts = this.toasts.filter((t) => now - t.createdAt < BALANCE.toastMs)
    if (this.state.mine.open) this.mineTimers(now)
  }

  private checkProgression(now: number): void {
    const newAchievements = findNewAchievements(this.state)
    if (newAchievements.length) {
      this.state.unlockedAchievements = [
        ...this.state.unlockedAchievements,
        ...newAchievements.map((a) => a.id),
      ]
      for (const a of newAchievements) {
        const t = tAchievement(a)
        this.pushToast('achievement', t.name, t.description, a.icon, now)
      }
    }
    // v0.12: materials are found by production or, for copper and steel, in the mine.
    const found = getDiscoveredMaterials(this.state)
    const reached = found.length
    if (reached > this.discovered.length) {
      for (const m of MILESTONES.filter((x) => found.includes(x.id) && !this.discovered.includes(x.id))) {
        const sources = MATERIAL_SOURCES[m.id]
        const description = tMaterial(m).description
        const makers = sources?.map(tProducerPlural).join(L(' and ', ' et ')) ?? ''
        const text = m.functional
          ? description
          : m.id in MINED_MATERIALS && sources?.length
            ? L(`${description} Your ${makers} smelt it from the mine’s ore.`, `${description} Vos ${makers} le fondent à partir du minerai de la mine.`)
            : sources?.length
              ? L(`${description} Your ${makers} now make it.`, `${description} Vos ${makers} en produisent désormais.`)
              : L(`${description} Its use arrives in a later version.`, `${description} Son usage arrivera dans une prochaine version.`)
        this.pushToast('milestone', tMaterialFound(m), text, m.icon, now)
      }
      const firstMaterial = this.discovered.length < 2 && reached >= 2
      const discovered = reached > Math.max(1, this.discovered.length)
      this.discovered = found
      this.materialRates = getMaterialRates(this.state, this.mineMods(), this.mineFlow)
      // A new material (Copper onwards) brings the merchant, news travels fast, once there is gold
      // to spend (v0.9).
      if ((firstMaterial || discovered) && isSectionOpen(this.state, 'tools')) this.merchantArrives(now)
    }
    if (!this.legacyRevealed && isLegacyRevealed(this.state)) {
      this.legacyRevealed = true
      this.pushToast(
        'info',
        L('A new tab: Legacy', 'Un nouvel onglet : Héritage'),
        L(
          'Your forge will soon be ready to pass on to an heir, who starts over with Legendary Embers.',
          'Votre forge sera bientôt prête à passer à un héritier, qui repartira avec des Braises légendaires.',
        ),
        'ember',
        now,
      )
    }
    this.checkGuide(now)
  }

  /** v0.9: sections appear as they become useful; the first-hour goals move on. */
  private checkGuide(now: number): void {
    let guide = this.state.guide
    const fresh = newSections(this.state)
    if (fresh.length) {
      guide = { ...guide, revealed: [...guide.revealed, ...fresh] }
      // With the tutorial on, a bubble points at what appeared; without it, a notice says it.
      if (guide.tips.includes(ALL_TIPS)) {
        for (const section of fresh) {
          if (section === 'relics') continue
          const t = SECTION_TEXT[section]
          this.pushToast('info', t.title(), t.text(), t.icon, now)
        }
      }
      // The merchant hears there is gold to spend.
      if (fresh.includes('tools') && !this.state.merchant.offer) {
        this.state.merchant = {
          ...this.state.merchant,
          nextVisitIn: Math.min(this.state.merchant.nextVisitIn, MERCHANT.firstVisitSeconds),
        }
      }
    }
    const goal = currentGoal({ ...this.state, guide })
    if (goal !== guide.goal) guide = { ...guide, goal }
    if (guide !== this.state.guide) this.state.guide = guide
  }

  /** v0.9: a tutorial bubble was read (`ALL_TIPS`: the player knows the game). */
  seeTip = (id: string): void => {
    if (this.state.guide.tips.includes(id)) return
    const now = this.now()
    this.state.guide = { ...this.state.guide, tips: [...this.state.guide.tips, id] }
    this.save(now)
    this.emit(now)
  }

  /** v0.9: shows the tutorial bubbles again (from Save & load). */
  replayTips = (): void => {
    const now = this.now()
    this.state.guide = { ...this.state.guide, tips: [] }
    this.save(now)
    this.emit(now)
  }

  // -------------------------------------------------------------------------
  // Player actions
  // -------------------------------------------------------------------------

  click = (): ClickResult => {
    const now = this.now()
    this.advance(now)
    // Steel anvil (v0.7): a steady rhythm. A pause longer than the combo's grace starts it over.
    const grace = BALANCE.combo.graceMs + this.toolFx.combo.graceMs
    this.streak = now - this.combo.lastClickAt > grace ? 1 : this.streak + 1
    this.combo = registerComboClick(this.combo, now, this.comboMods)
    const comboMultiplier = getComboMultiplier(this.combo.count, this.comboMods)
    const isCritical = this.anvilFx.critChance > 0 && this.random() < this.anvilFx.critChance
    const ringing = this.anvilFx.rhythmEvery > 0 && this.streak % this.anvilFx.rhythmEvery === 0
    let gain = computeClickGain({
      clickPower: this.state.clickPower,
      productionPerSecond: this.state.productionPerSecond,
      productionShare: this.getShare(),
      comboMultiplier,
      temporaryMultiplier: getTemporaryMultiplier(this.effects, 'clickFrenzy', now),
      criticalMultiplier: isCritical ? this.anvilFx.critMultiplier : 1,
    })
    if (ringing) gain *= this.anvilFx.rhythmMultiplier
    // Rune of the Final Blow (v0.9.1): the strike that reaches White heat cashes the combo in.
    // Not while the merchant's Steady Rhythm holds the combo full (every strike would be one).
    const top = BALANCE.combo.tiers[BALANCE.combo.tiers.length - 1].threshold
    const finisher =
      hasRune(this.state, 'finisher') &&
      this.combo.count >= top &&
      !this.effects.some((e) => e.kind === 'comboLock' && e.endsAt > now)
    if (finisher) {
      gain *= getRuneValue(this.state.hammer, 'finisher')
      this.combo = { count: BALANCE.combo.tiers[0].threshold, lastClickAt: now }
    }
    // Crystal anvil (v0.7.4): every strike fills the crystal; full, it sings and the workers
    // produce ×songMultiplier for songSeconds. It does not fill while it sings.
    let song = false
    if (this.anvilFx.songStrikes > 0 && !this.songEffect(now)) {
      this.charge += 1
      if (this.charge >= this.anvilFx.songStrikes) {
        this.charge = 0
        song = true
        this.effects = addEffect(this.effects, {
          kind: 'productionFrenzy',
          name: CRYSTAL_SONG,
          multiplier: this.anvilFx.songMultiplier,
          startedAt: now,
          endsAt: now + this.anvilFx.songSeconds * 1000,
          icon: 'crystal',
        })
      }
    }
    // v0.6: one strike in 1,000 is a Golden Spark, one in 20,000 a Starfall. Relics (v0.7) help.
    const jackpot = rollJackpot(this.random, getTemporaryMultiplier(this.effects, 'luck', now) * this.legacyFx.luck)
    let relic: string | null = null
    if (jackpot) {
      gain = getJackpotGain(jackpot, gain, this.state.productionPerSecond) * this.legacyFx.jackpotPayout
      const records = this.state.records
      this.state.records =
        jackpot === 'spark' ? { ...records, sparks: records.sparks + 1 } : { ...records, starfalls: records.starfalls + 1 }
      if (jackpot === 'starfall') {
        this.pushToast(
          'jackpot',
          L('Starfall!', 'Étoile filante !'),
          L(
            `A falling star hit your anvil: +${formatInteger(gain)} ingots.`,
            `Une étoile filante a frappé votre enclume : +${formatInteger(gain)} lingots.`,
          ),
          'starmetal',
          now,
        )
        // A Starfall may bring a relic (v0.7).
        relic = this.findRelic(RELIC_DROPS.starfall, now)
      }
    }
    this.addIngots(gain, false)
    if (gain > this.state.records.bestStrike) this.state.records = { ...this.state.records, bestStrike: gain }
    this.feedArmory(getStrikeReputation(this.state.productionPerSecond))
    this.state.totalClicks += 1
    // Rune of Hammering: every strike forges a little of the workers' materials too.
    if (hasRune(this.state, 'hammering')) {
      this.state.materials = addMaterials(this.state.materials, this.materialRates, getRuneValue(this.state.hammer, 'hammering'))
    }
    // Rune of Temper: every strike stores heat for the next absence, up to the offline limit.
    if (hasRune(this.state, 'temper')) {
      const temper = Math.min(this.legacyFx.offlineSeconds, this.state.hammer.temper + getRuneValue(this.state.hammer, 'temper'))
      if (temper !== this.state.hammer.temper) this.state.hammer = { ...this.state.hammer, temper }
    }
    // Coin Mold: now and then a strike drops Gold Coins (only your own strikes, not the anvil's).
    let coins = 0
    if (this.toolFx.coinChance > 0 && this.random() < this.toolFx.coinChance) {
      coins = getCoinDropValue(this.state.totalProduced)
      this.state.goldCoins += coins
      this.state.totalGoldCoins += coins
    }
    this.checkProgression(now)
    this.emit(now)
    return { gain, isCritical, comboCount: this.combo.count, comboMultiplier, coins, jackpot, ringing, song, relic, finisher }
  }

  buyProducer = (id: string, mode: BuyMode = this.buyMode): boolean => {
    const def = PRODUCER_MAP[id]
    if (!def || !isProducerAvailable(def, this.state)) return false
    const now = this.now()
    this.advance(now)
    const owned = this.state.producers[id] ?? 0
    const quote = getPurchaseQuote(def, owned, this.state.ingots, mode, this.legacyFx.workerPrice)
    if (!quote.affordable || quote.quantity <= 0) return false
    this.state.ingots = Math.max(0, this.state.ingots - quote.cost)
    this.state.producers = { ...this.state.producers, [id]: owned + quote.quantity }
    this.recalculate()
    this.checkProgression(now)
    this.save(now)
    this.emit(now)
    return true
  }

  buyUpgrade = (id: string): boolean => {
    const def = UPGRADE_MAP[id]
    if (!def) return false
    const now = this.now()
    this.advance(now)
    if (!canPurchaseUpgrade(def, this.state)) return false
    this.state.ingots = Math.max(0, this.state.ingots - def.cost)
    this.state.purchasedUpgrades = [...this.state.purchasedUpgrades, def.id]
    this.recalculate()
    this.checkProgression(now)
    this.save(now)
    this.emit(now)
    return true
  }

  /**
   * v0.10: collects the king's commission on offer, once done. A merchant's visit waits while he is
   * already at the workbench (take a scroll first).
   */
  collectCommission = (): CommissionReward | null => {
    const now = this.now()
    this.advance(now)
    const view = currentCommission(this.state)
    if (!view || !view.done) return null
    const reward = view.def.reward
    if (reward.type === 'merchant' && this.state.merchant.offer) return null
    switch (reward.type) {
      case 'coins':
        this.state.goldCoins += reward.amount
        this.state.totalGoldCoins += reward.amount
        break
      case 'materials':
        this.state.materials = addMaterials(this.state.materials, this.materialRates, reward.minutes * 60)
        break
      case 'ingots':
        this.addIngots(scrollIngots(this.state, reward.minutes))
        break
      case 'merchant':
        this.merchantArrives(now)
        break
      case 'embers':
        this.state.legacy = {
          ...this.state.legacy,
          embers: this.state.legacy.embers + reward.amount,
          totalEmbers: this.state.legacy.totalEmbers + reward.amount,
          // v0.11: a gift, not an advance on the next Legacy.
          bonusEmbers: this.state.legacy.bonusEmbers + reward.amount,
        }
        this.state = this.derive(this.state)
        this.legacyFx = getLegacyBoosts(this.state.legacy)
        break
    }
    this.state.guide = { ...this.state.guide, commission: view.index + 1 }
    this.checkProgression(now)
    this.save(now)
    this.emit(now)
    return reward
  }

  /** v0.9.1: one more level of weight on the hammer, for ingots. */
  buyWeight = (): boolean => {
    const now = this.now()
    this.advance(now)
    const cost = getWeightCost(this.state.hammer.weight + 1)
    if (!canAfford(this.state.ingots, cost)) return false
    this.state.ingots = Math.max(0, this.state.ingots - cost)
    this.state.hammer = { ...this.state.hammer, weight: this.state.hammer.weight + 1 }
    this.checkProgression(now)
    this.save(now)
    this.emit(now)
    return true
  }

  /** v0.9.1: a rune, bought once with its material, set in the first free socket if there is one. */
  buyRune = (id: string): boolean => {
    const def = RUNE_MAP[id as RuneId]
    if (!def) return false
    const now = this.now()
    this.advance(now)
    if (getRuneBlocker(this.state, def) !== null) return false
    const { material, amount } = def.cost
    this.state.materials = { ...this.state.materials, [material]: (this.state.materials[material] ?? 0) - amount }
    this.state.hammer = { ...this.state.hammer, runes: [...this.state.hammer.runes, def.id] }
    this.state.hammer = withRuneEquipped(this.state, def.id) ?? this.state.hammer
    this.save(now)
    this.emit(now)
    return true
  }

  /** v0.9.3: a rune one level up, for its (rarer) material. */
  upgradeRune = (id: string): boolean => {
    const rune = id as RuneId
    if (!RUNE_MAP[rune]) return false
    const now = this.now()
    this.advance(now)
    if (getRuneUpgradeBlocker(this.state, rune) !== null) return false
    const cost = getRuneUpgradeCost(this.state.hammer, rune)!
    this.state.materials = { ...this.state.materials, [cost.material]: (this.state.materials[cost.material] ?? 0) - cost.amount }
    const level = getRuneLevel(this.state.hammer, rune) + 1
    this.state.hammer = { ...this.state.hammer, levels: { ...this.state.hammer.levels, [rune]: level } }
    this.save(now)
    this.emit(now)
    return true
  }

  /** Sets a rune you own in the first free socket. */
  equipRune = (id: string): boolean => {
    const hammer = withRuneEquipped(this.state, id as RuneId)
    if (!hammer) return false
    const now = this.now()
    this.advance(now)
    this.state.hammer = hammer
    this.save(now)
    this.emit(now)
    return true
  }

  /** Takes a rune out of its socket (it stays yours, to set again for free). */
  removeRune = (id: string): boolean => {
    const hammer = withRuneRemoved(this.state.hammer, id as RuneId)
    if (!hammer) return false
    const now = this.now()
    this.advance(now)
    this.state.hammer = hammer
    this.save(now)
    this.emit(now)
    return true
  }

  collectEvent = (eventId: number): EventOutcome | null => {
    const now = this.now()
    const spawned = this.spawned
    if (!spawned || spawned.id !== eventId || now >= spawned.expiresAt) return null
    this.advance(now)
    const def = EVENTS[spawned.kind]
    let reward = 0
    if (def.effect) {
      this.effects = addEffect(this.effects, {
        kind: def.effect.kind,
        name: def.name,
        multiplier: def.effect.multiplier,
        startedAt: now,
        endsAt: now + def.effect.durationMs * this.toolFx.events.duration,
        icon: def.icon,
      })
      const t = tEvent(def)
      this.pushToast('event', t.name, t.description, def.icon, now)
    } else {
      reward = computeBlessedReward(
        this.state.productionPerSecond,
        this.getStrikeValue(now),
        this.toolFx.events.rewardMultiplier,
      )
      this.addIngots(reward)
      this.pushToast('event', tEvent(def).name, L(`+${formatInteger(reward)} ingots`, `+${formatInteger(reward)} lingots`), def.icon, now)
    }
    this.spawned = null
    this.state.records = { ...this.state.records, eventsCaught: this.state.records.eventsCaught + 1 }
    this.nextEventAt = scheduleNextEvent(now, this.random, false, this.toolFx.events.frequency)
    this.checkProgression(now)
    this.emit(now)
    return { kind: spawned.kind, name: def.name, reward, x: spawned.x, y: spawned.y }
  }

  collectOfflineReward = (): number => {
    const report = this.pendingOffline
    if (!report) return 0
    this.pendingOffline = null
    this.addIngots(report.gain)
    const now = this.now()
    this.checkProgression(now)
    this.save(now)
    this.emit(now)
    return report.gain
  }

  setBuyMode = (mode: BuyMode): void => {
    this.buyMode = mode
    this.emit(this.now())
  }

  dismissToast = (id: number): void => {
    this.toasts = this.toasts.filter((t) => t.id !== id)
    this.emit(this.now())
  }

  /** Delivers an armory order: costs iron ingots, pays Gold Coins. */
  deliverOrder = (orderId: number): ArmoryOrder | null => {
    const now = this.now()
    this.advance(now)
    const order = this.state.armory.orders.find((o) => o.id === orderId)
    if (!order || !canDeliverOrder(order, this.state.ingots, this.state.materials)) return null
    this.state.ingots = Math.max(0, this.state.ingots - order.cost)
    if (order.material && order.materialAmount) {
      const left = Math.max(0, (this.state.materials[order.material] ?? 0) - order.materialAmount)
      this.state.materials = { ...this.state.materials, [order.material]: left }
    }
    const reward = getOrderReward(order.reward, this.state.anvil, this.legacyFx.orderCoins)
    this.state.goldCoins += reward
    this.state.totalGoldCoins += reward
    this.state.armory = completeOrder(this.state.armory, orderId)
    this.state.records = { ...this.state.records, ordersDelivered: this.state.records.ordersDelivered + 1 }
    if (order.rarity === 'legendary') {
      this.state.records = { ...this.state.records, legendaryOrders: this.state.records.legendaryOrders + 1 }
      // The named piece leaves the forge with its story (v0.8.4).
      const legend = getOrderLegend(order)
      if (legend) {
        const t = tLegend(legend)
        this.pushToast('legend', t.name, t.lore, order.icon, now, 'legendary')
      }
      // A legendary customer may leave a relic behind (v0.7).
      this.findRelic(RELIC_DROPS.legendaryOrder, now)
    }
    this.feedArmory(0) // a customer waiting outside comes in
    this.checkProgression(now)
    this.save(now)
    this.emit(now)
    return order
  }

  /** Guild Hall (v0.7): one more level of an endless upgrade, paid in Gold Coins. */
  buyGuild = (id: string): boolean => {
    const def = GUILD_MAP[id]
    if (!def) return false
    const now = this.now()
    this.advance(now)
    const discount = this.legacyFx.guildPrice
    if (!canBuyGuild(this.state, def, discount)) return false
    const level = getGuildLevel(this.state.guild, id)
    this.state.goldCoins -= getGuildCost(def, level + 1, discount)
    this.state.guild = { ...this.state.guild, [id]: level + 1 }
    this.recalculate()
    this.checkProgression(now)
    this.save(now)
    this.emit(now)
    return true
  }

  /** Anvil tab: reforges the anvil one level, paying iron, its material and Gold Coins. */
  upgradeAnvil = (): boolean => {
    const now = this.now()
    this.advance(now)
    if (!canUpgradeAnvil(this.state)) return false
    const next = getAnvilLevelCost(this.state.anvil + 1)
    if (!next) return false
    this.state.ingots = Math.max(0, this.state.ingots - getAnvilIronCost(this.state))
    // The merchant's Light Hammer is spent on this level.
    if (this.state.merchant.anvilDiscount > 0) this.state.merchant = { ...this.state.merchant, anvilDiscount: 0 }
    if (next.material) {
      const left = Math.max(0, (this.state.materials[next.material] ?? 0) - next.materialAmount)
      this.state.materials = { ...this.state.materials, [next.material]: left }
    }
    this.state.goldCoins -= next.coins
    this.state.anvil = next.level
    this.recalculate()
    if (next.newForm) {
      const form = tAnvilForm(getAnvilForm(next.level))
      this.pushToast('anvil', form.name, form.description, 'runicAnvil', now)
    }
    this.checkProgression(now)
    this.save(now)
    this.emit(now)
    return true
  }

  /** Gold Mint: turns gold into Gold Coins (`count` coins, or as many as possible). */
  mintCoins = (count: number | 'all' = 'all'): number => {
    const now = this.now()
    this.advance(now)
    const max = getMintableCoins(this.state.materials)
    const coins = count === 'all' ? max : Math.min(max, Math.max(0, Math.floor(count)))
    if (coins <= 0) return 0
    const { material, perCoin } = BALANCE.mint
    const left = Math.max(0, (this.state.materials[material] ?? 0) - coins * perCoin)
    this.state.materials = { ...this.state.materials, [material]: left }
    this.state.goldCoins += coins
    this.state.totalGoldCoins += coins
    this.checkProgression(now)
    this.save(now)
    this.emit(now)
    return coins
  }

  /** Buys the next level of a tool with Gold Coins. */
  upgradeTool = (toolId: string): boolean => {
    const def = TOOL_MAP[toolId]
    if (!def) return false
    const now = this.now()
    this.advance(now)
    const level = getToolLevel(this.state.tools, toolId)
    const next = getNextToolLevel(def, level)
    if (!next || !canAfford(this.state.goldCoins, next.cost)) return false
    this.state.goldCoins = Math.max(0, this.state.goldCoins - next.cost)
    this.state.tools = { ...this.state.tools, [toolId]: level + 1 }
    this.recalculate()
    if (next.effect.type === 'reputation' && this.state.armory.reputationTarget > 0) {
      // The Shop Sign works at once: the customer on the way needs less reputation too.
      this.state.armory = {
        ...this.state.armory,
        reputationTarget: getReputationTarget(this.state.productionPerSecond, this.toolFx.reputation),
      }
    }
    // A bigger board (or a closer customer) lets the one waiting outside come in.
    this.feedArmory(0)
    this.checkProgression(now)
    this.save(now)
    this.emit(now)
    return true
  }

  // -------------------------------------------------------------------------
  // Single active tab
  // -------------------------------------------------------------------------

  /** Another tab took over: stop simulating and never write the save from here. */
  suspend = (): void => {
    if (this.suspended) return
    if (this.timer !== null) this.stop()
    this.suspended = true
    this.emit(this.now())
  }

  /** This tab becomes the active one: pick up whatever the other tab saved, then run. */
  resume = (): void => {
    const now = this.now()
    const stored = loadGame(this.storage).state
    if (stored && stored.lastSavedAt > this.state.lastSavedAt) {
      this.adoptState(stored, now)
    }
    this.suspended = false
    this.start()
    this.emit(now)
  }

  /** Workshop tools that change the armory: Display Rack (room) and Shop Sign (reputation). */
  private armoryBonus(): ArmoryBonus {
    const guild = getGuildEffects(this.state.guild)
    return {
      capacity: ARMORY_CAPACITY + this.toolFx.armoryCapacity,
      reputationFactor: this.toolFx.reputation,
      customerFactor: guild.customers,
      rarityLuck: guild.rarity * this.legacyFx.rarity,
    }
  }

  /** Combo modifiers: the bellows (tools), and the adamantite anvil's floor (v0.7). */
  private get comboMods(): ComboModifiers {
    return this.anvilFx.comboFloor ? { ...this.toolFx.combo, floor: BALANCE.combo.tiers[0].threshold } : this.toolFx.combo
  }

  /**
   * A relic, maybe (v0.7): `chance` of one the lineage hasn't found yet. Relics belong to the
   * lineage, so they survive passing the forge on. Returns its id, or null.
   */
  private findRelic(chance: number, now: number): string | null {
    const relic = rollRelic(this.state.legacy, relicChance(chance, this.state.legacy.relics.length), this.random)
    if (!relic) return null
    this.state.legacy = { ...this.state.legacy, relics: [...this.state.legacy.relics, relic.id] }
    this.recalculate()
    this.relicFound = { id: relic.id, seq: this.nextId() }
    this.pushToast('relic', tRelic(relic).name, describeRelic(relic), relic.icon, now)
    return relic.id
  }

  /** Every ingot produced (and each strike's bonus) brings customers closer. */
  private feedArmory(amount: number): void {
    const before = this.state.armory
    const now = this.now()
    const after = gainReputation(
      before,
      amount,
      this.state.totalProduced,
      this.state.productionPerSecond,
      now,
      this.random,
      this.materialRates,
      this.armoryBonus(),
    )
    if (after === before) return
    this.state.armory = after
    if (after.orders.length > before.orders.length) {
      const known = new Set(before.orders.map((o) => o.id))
      for (const o of after.orders) {
        if (known.has(o.id)) continue
        const clientDef = ORDER_CLIENT_MAP[o.clientId]
        const client = clientDef ? tClient(clientDef.id, clientDef.name) : L('A customer', 'Un client')
        const reward = getOrderReward(o.reward, this.state.anvil, this.legacyFx.orderCoins)
        // Rare and better say so in the title: "Epic Kite Shield"; a legendary piece has its own name (v0.8.4).
        const rarity = o.rarity && o.rarity !== 'common' && o.rarity !== 'uncommon' ? ORDER_RARITY_MAP[o.rarity] : null
        const legend = getOrderLegend(o)
        const title = legend ? tLegend(legend).name : rarity ? tRareItem(rarity.id, rarity.name, o.itemName) : tItem(o.itemName)
        const pays = L(`${client} will pay ${reward} Gold Coins.`, `${client} paiera ${reward} ${plural(reward, 'pièce', 'pièces')} d’or.`)
        const text = legend ? `${tRareItem('legendary', 'Legendary', o.itemName)}. ${pays}` : pays
        this.pushToast('order', title, text, o.icon, now, o.rarity)
      }
    }
  }

  /** Wipes the save and restarts from zero. */
  reset = (): void => {
    const now = this.now()
    clearSave(this.storage)
    this.state = withDerivedValues(createInitialState(now))
    this.combo = EMPTY_COMBO
    this.effects = []
    this.spawned = null
    this.toasts = []
    this.pendingOffline = null
    this.buyMode = 1
    this.discovered = getDiscoveredMaterials(this.state)
    this.resetMineEvents()
    this.mineFlow = getMineFlow(this.state)
    this.creditedUntil = now
    this.toolFx = getToolEffects({})
    this.materialRates = {}
    this.anvilFx = getAnvilEffects(0)
    this.legacyFx = getLegacyBoosts(this.state.legacy)
    this.legacyRevealed = false
    this.autoStrikeProgress = 0
    this.nextEventAt = scheduleNextEvent(now, this.random, true)
    this.save(now, 'force')
    this.emit(now)
  }

  // -------------------------------------------------------------------------
  // Legacy (v0.5): passing the forge on, Old Masters
  // -------------------------------------------------------------------------

  /**
   * Passes the forge on to an heir. The run starts over (ingots, workers, upgrades, tools,
   * anvil, materials, armory, Gold Coins); Embers, Old Masters, achievements and lifetime
   * stats stay. Returns the Embers earned (0 if not possible yet).
   */
  retire = (): number => {
    const now = this.now()
    this.advance(now)
    if (this.pendingOffline) {
      // An uncollected offline reward still counts towards the Embers.
      this.addIngots(this.pendingOffline.gain)
      this.pendingOffline = null
    }
    if (!canRetire(this.state)) return 0
    const old = this.state
    // v0.11: every kind of worker mastered (100 owned) adds its Embers to those of production.
    const mastery = getMasteryEmbers(old.producers)
    const gained = getPendingEmbers(old) + mastery
    const runProduced = getRunProduced(old)
    const legacy: LegacyState = {
      ...old.legacy,
      embers: old.legacy.embers + gained,
      totalEmbers: old.legacy.totalEmbers + gained,
      bonusEmbers: old.legacy.bonusEmbers + mastery,
      pastProduced: old.legacy.pastProduced + runProduced,
      retirements: old.legacy.retirements + 1,
      bestRun: Math.max(old.legacy.bestRun, runProduced),
      runStartedAt: now,
      // v0.10: the run joins the lineage's history; the heir's clock starts at zero.
      runPlayed: 0,
      history: [
        ...old.legacy.history,
        { generation: old.legacy.retirements + 1, played: old.legacy.runPlayed, produced: runProduced, embers: gained, endedAt: now },
      ].slice(-50),
    }
    const purse = getLegacyBoosts(legacy).startIngots
    this.state = withDerivedValues({
      ...createInitialState(now),
      // The heir's purse counts as produced (the forge's history), never towards Embers.
      ingots: purse,
      totalProduced: purse,
      totalClicks: old.totalClicks,
      unlockedAchievements: old.unlockedAchievements,
      totalGoldCoins: old.totalGoldCoins,
      legacy: { ...legacy, inherited: purse },
      records: old.records,
      // v0.9: what the lineage has seen stays shown, and an heir needs no tutorial.
      guide: { ...old.guide, tips: [ALL_TIPS] },
      // v0.12: grandfather's mine starts over, but an heir finds it open.
      mine: old.mine.open ? openedMine() : createMine(),
    })
    this.combo = EMPTY_COMBO
    this.effects = []
    this.spawned = null
    this.discovered = getDiscoveredMaterials(this.state)
    this.resetMineEvents()
    this.autoStrikeProgress = 0
    this.recalculate()
    this.nextEventAt = scheduleNextEvent(now, this.random, true, this.toolFx.events.frequency)
    const generation = legacy.retirements + 1
    this.toasts = []
    this.checkProgression(now)
    // Last, so a burst of achievement toasts can't push it out.
    this.pushToast(
      'legacy',
      L(`Generation ${generation}`, `Génération ${generation}`),
      L(
        `Your heir takes over the forge with ${formatInteger(gained)} new Embers.`,
        `Votre héritier reprend la forge avec ${formatInteger(gained)} nouvelles Braises.`,
      ),
      'ember',
      now,
    )
    this.save(now, 'force')
    this.emit(now)
    return gained
  }

  /** Legacy tab: spends Embers on the next level of an Old Master. */
  buyMaster = (id: string): boolean => {
    const def = MASTER_MAP[id]
    if (!def) return false
    const now = this.now()
    this.advance(now)
    const legacy = this.state.legacy
    if (!canBuyMaster(legacy, def)) return false
    const level = getMasterLevel(legacy, id) + 1
    this.state.legacy = {
      ...legacy,
      embers: legacy.embers - getMasterCost(def, level),
      masters: { ...legacy.masters, [id]: level },
    }
    this.recalculate()
    this.checkProgression(now)
    this.save(now)
    this.emit(now)
    return true
  }

  /**
   * Persists the game in this browser, then queues the cloud copy (throttled unless forced).
   * Returns false, and keeps the previous save, if anything is invalid.
   */
  save = (now: number = this.now(), cloud: 'throttled' | 'force' = 'throttled'): boolean => {
    if (this.suspended) return false
    const stamp = Math.min(now, this.creditedUntil)
    const json = serializeState(this.persistableState(), stamp)
    this.lastAutosaveAt = now
    if (json === null) {
      this.saveStatus = { ...this.saveStatus, ok: false, error: 'State failed validation; previous save kept.' }
      console.warn('[FORGEMASTER] Save skipped: state failed validation.')
      return false
    }
    const result = writeSaveJson(this.storage, json)
    this.saveStatus = {
      ...this.saveStatus,
      ok: result.ok,
      error: result.error,
      lastSavedAt: result.ok ? stamp : this.saveStatus.lastSavedAt,
    }
    if (result.ok) this.state.lastSavedAt = stamp
    else console.warn('[FORGEMASTER] Save skipped:', result.error)
    this.cloud?.request(json, stamp, cloud === 'force')
    return result.ok
  }

  /** Manual "Save now". */
  saveNow = (): boolean => {
    const now = this.now()
    this.advance(now)
    const ok = this.save(now, 'force')
    this.emit(now)
    return ok
  }

  /** Balances valid as of creditedUntil, including an offline reward not collected yet. */
  private persistableState(): GameState {
    const pending = this.pendingOffline
    return pending
      ? {
          ...this.state,
          ingots: this.state.ingots + pending.gain,
          totalProduced: this.state.totalProduced + pending.gain,
        }
      : this.state
  }

  // -------------------------------------------------------------------------
  // Cloud save, export and import
  // -------------------------------------------------------------------------

  /**
   * Connects the cloud copy. If the cloud holds a newer save than the one this browser
   * started with, the game switches to it. Never overwrites a cloud save it could not read.
   */
  attachRemote = async (store: RemoteSaveStore): Promise<void> => {
    if (this.cloud || this.cloudConnecting) return
    this.cloudConnecting = true
    this.setCloudStatus({ state: 'connecting', lastSyncedAt: null })
    let remoteJson: string | null
    try {
      remoteJson = await withTimeout(store.load(), CLOUD_TIMEOUT_MS, 'timeout')
    } catch {
      this.cloudConnecting = false
      this.setCloudStatus({
        state: 'error',
        lastSyncedAt: null,
        message: 'Could not reach your cloud save. Your progress is still saved in this browser.',
      })
      return
    }
    const parsed = remoteJson === null ? null : parseSave(remoteJson)
    if (parsed && !parsed.state) {
      this.cloudConnecting = false
      this.setCloudStatus({
        state: 'error',
        lastSyncedAt: null,
        message: `The save in your account could not be read (${parsed.error}). It was left untouched.`,
      })
      return
    }
    const remote = parsed?.state ?? null
    const now = this.now()
    const ready: CloudStatus = { state: 'ready', lastSyncedAt: remote?.lastSavedAt ?? null }
    this.cloud = new CloudSync(store, this.now, ready, (status) => this.setCloudStatus(status))
    this.cloudConnecting = false
    this.saveStatus = { ...this.saveStatus, cloud: ready }
    // Newest save wins. Compared with what this browser had at startup, so a few clicks made
    // while the cloud was answering can never overwrite a more advanced forge from another device.
    if (remote && remote.lastSavedAt > this.localBaselineAt) {
      this.adoptState(remote, now)
      this.pushToast(
        'info',
        L('Cloud save loaded', 'Sauvegarde en ligne chargée'),
        L('Your forge was restored from your Claude account.', 'Votre forge a été restaurée depuis votre compte Claude.'),
        'iron',
        now,
      )
    }
    this.save(now, 'force')
    this.emit(now)
  }

  /** A save code for the current game (copy/paste or file). */
  exportSave = (): { code: string; json: string } | null => {
    const now = this.now()
    this.advance(now)
    const json = serializeState(this.persistableState(), Math.min(now, this.creditedUntil))
    return json === null ? null : { code: encodeSaveCode(json), json }
  }

  /** Checks a pasted code or file without changing anything. */
  previewImport = (text: string): ImportPreview => {
    const { state, error } = decodeSaveText(text)
    if (state) return { ok: true, state }
    if (error === 'empty') return { ok: false, error: L('Paste a save code first.', 'Collez d’abord un code de sauvegarde.') }
    if (error?.startsWith('save is from a newer version')) {
      return { ok: false, error: L('This save comes from a newer version of the game.', 'Cette sauvegarde vient d’une version plus récente du jeu.') }
    }
    return {
      ok: false,
      error: L("This isn't a valid FORGEMASTER save. Nothing was changed.", 'Ce n’est pas une sauvegarde FORGEMASTER valide. Rien n’a été modifié.'),
    }
  }

  /** Replaces the current game with an imported save (offline progress since that save applies). */
  importSave = (state: GameState): void => {
    const now = this.now()
    this.adoptState(state, now)
    this.pushToast(
      'info',
      L('Save loaded', 'Sauvegarde chargée'),
      L('Your forge was restored from the save code.', 'Votre forge a été restaurée depuis le code de sauvegarde.'),
      'iron',
      now,
    )
    this.save(now, 'force')
    this.emit(now)
  }

  private adoptState(state: GameState, now: number): void {
    this.state = withDerivedValues({
      ...state,
      producers: { ...state.producers },
      tools: { ...state.tools },
      armory: { ...state.armory, orders: [...state.armory.orders] },
      materials: { ...state.materials },
      legacy: { ...state.legacy, masters: { ...state.legacy.masters } },
      records: { ...state.records },
      merchant: { ...state.merchant, offer: state.merchant.offer ? [...state.merchant.offer] : null },
      mine: { ...state.mine, miners: { ...state.mine.miners }, gear: { ...state.mine.gear } },
    })
    this.resetMineEvents()
    this.mineFlow = getMineFlow(this.state)
    this.toolFx = getToolEffects(this.state.tools)
    this.materialRates = getMaterialRates(this.state, {}, this.mineFlow)
    this.anvilFx = getAnvilEffects(this.state.anvil)
    this.legacyFx = getLegacyBoosts(this.state.legacy)
    this.legacyRevealed = isLegacyRevealed(this.state)
    this.seedRecord()
    this.combo = EMPTY_COMBO
    this.effects = []
    this.spawned = null
    this.pendingOffline = null
    this.discovered = getDiscoveredMaterials(this.state)
    this.creditedUntil = now
    this.registerAway((now - state.lastSavedAt) / 1000)
    this.checkProgression(now)
    this.feedArmory(0)
  }

  private setCloudStatus(cloud: CloudStatus): void {
    this.saveStatus = { ...this.saveStatus, cloud }
    this.emit(this.now())
  }

  // -------------------------------------------------------------------------
  // Page visibility
  // -------------------------------------------------------------------------

  private handleVisibilityChange = (): void => {
    const now = this.now()
    if (document.visibilityState === 'hidden') {
      if (this.hiddenSince !== null) return
      this.advance(now)
      this.hiddenSince = now
      this.save(now, 'force')
    } else if (this.hiddenSince !== null) {
      // Time spent hidden goes through advance(): short gaps at full rate,
      // long ones with offline rules (50%, capped, reward modal).
      this.hiddenSince = null
      this.advance(now)
      this.updateTimers(now)
      this.checkProgression(now)
      this.emit(now)
    }
  }

  private handlePageHide = (): void => {
    if (this.hiddenSince === null) this.advance(this.now())
    this.save(this.now(), 'force')
  }

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  /**
   * `reputation`: whether these ingots also bring customers. Production by workers (live,
   * offline, events) does; strikes don't, they add their own fixed bonus instead, so heavy
   * clicking can't flood the armory.
   */
  private addIngots(amount: number, reputation = true): void {
    if (!(amount > 0) || !Number.isFinite(amount)) return
    this.state.ingots += amount
    this.state.totalProduced += amount
    if (reputation) this.feedArmory(amount)
  }

  private recalculate(): void {
    this.state = this.derive(this.state)
    this.mineFlow = getMineFlow(this.state, this.mineMods())
    this.toolFx = getToolEffects(this.state.tools)
    this.materialRates = getMaterialRates(this.state, this.mineMods(), this.mineFlow)
    this.anvilFx = getAnvilEffects(this.state.anvil)
    this.legacyFx = getLegacyBoosts(this.state.legacy)
    this.checkRecord()
  }

  // -------------------------------------------------------------------------
  // v0.12: grandfather's mine
  // -------------------------------------------------------------------------

  /** Production and the forge's numbers, with what is happening in the mine right now. */
  private derive(state: GameState): GameState {
    return withDerivedValues(state, this.mineMods())
  }

  private mineMods(): MineMods {
    return {
      rich: this.richVein?.activeUntil ? { layer: this.richVein.layer, multiplier: MINE.richVein.multiplier } : null,
      down: this.caveIn?.downUntil ? [this.caveIn.layer] : [],
    }
  }

  private resetMineEvents(): void {
    this.richVein = null
    this.caveIn = null
    this.nextRichAt = 0
    this.nextCaveAt = 0
  }

  private randomDelay(range: readonly [number, number]): number {
    return range[0] + this.random() * (range[1] - range[0])
  }

  /** `seconds` of digging by the deepest gallery; a layer reached opens its gallery. */
  private dig(seconds: number, now: number): void {
    if (!this.state.mine.open || !(seconds > 0) || this.mineFlow.digRate <= 0) return
    const before = this.state.mine.depth
    this.state.mine = digMine(this.state.mine, this.mineFlow, seconds)
    this.layersReached(before, now)
  }

  private layersReached(before: number, now: number): void {
    const reached = MINE_LAYERS.filter((l) => before + 1e-9 < l.depth && isLayerOpen(this.state.mine, l))
    if (!reached.length) return
    for (const layer of reached) {
      // Its gallery opens with one miner.
      this.state.mine = { ...this.state.mine, miners: { ...this.state.mine.miners, [layer.id]: Math.max(1, this.state.mine.miners[layer.id] ?? 0) } }
      const t = tMineLayer(layer)
      this.pushToast('milestone', t.reached, t.description, layer.icon, now)
    }
    this.recalculate()
  }

  /** Rich veins and cave-ins, while the forge is open (never while away). */
  private mineTimers(now: number): void {
    const props = getGearLevel(this.state.mine, 'props')
    if (!this.nextRichAt) this.nextRichAt = now + this.randomDelay(MINE.richVein.delayMs)
    if (!this.nextCaveAt) this.nextCaveAt = now + this.randomDelay(MINE.caveIn.delayMs) * 2 ** props
    const working = MINE_LAYERS.filter((l) => isLayerOpen(this.state.mine, l) && (this.state.mine.miners[l.id] ?? 0) > 0)
    const pick = () => working[Math.min(working.length - 1, Math.floor(this.random() * working.length))]
    let changed = false
    // A rich vein: it sparkles for a while; tapped, its gallery runs rich.
    if (!this.richVein && now >= this.nextRichAt && working.length) {
      this.richVein = { id: this.nextId(), layer: pick().id, expiresAt: now + MINE.richVein.windowMs, activeUntil: null }
    } else if (this.richVein && !this.richVein.activeUntil && now >= this.richVein.expiresAt) {
      this.richVein = null
      this.nextRichAt = now + this.randomDelay(MINE.richVein.delayMs)
    } else if (this.richVein?.activeUntil && now >= this.richVein.activeUntil) {
      this.richVein = null
      this.nextRichAt = now + this.randomDelay(MINE.richVein.delayMs)
      changed = true
    }
    // A cave-in: the gallery cracks; shored in time it holds, else it stops for a while.
    if (!this.caveIn && now >= this.nextCaveAt && working.length) {
      this.caveIn = { id: this.nextId(), layer: pick().id, expiresAt: now + MINE.caveIn.windowMs + props * MINE.caveIn.propsWindowMs, downUntil: null }
    } else if (this.caveIn && !this.caveIn.downUntil && now >= this.caveIn.expiresAt) {
      this.caveIn = { ...this.caveIn, downUntil: now + MINE.caveIn.downMs }
      const t = tMineLayer(MINE_LAYER_MAP[this.caveIn.layer])
      this.pushToast(
        'info',
        L('Cave-in!', 'Éboulement !'),
        L(`The ${t.name} gallery is blocked for 2 minutes.`, `La galerie ${t.of} est bloquée 2 minutes.`),
        'pickaxe',
        now,
      )
      changed = true
    } else if (this.caveIn?.downUntil && now >= this.caveIn.downUntil) {
      this.caveIn = null
      this.nextCaveAt = now + this.randomDelay(MINE.caveIn.delayMs) * 2 ** props
      changed = true
    }
    if (changed) this.recalculate()
  }

  /** The guide's goal: grandfather's mine reopens, down to the iron seam, one miner at work. */
  openMine = (): boolean => {
    if (this.state.mine.open || !isSectionOpen(this.state, 'mine')) return false
    const now = this.now()
    this.advance(now)
    this.state.mine = openedMine()
    this.resetMineEvents()
    this.recalculate()
    this.checkProgression(now)
    this.save(now)
    this.emit(now)
    return true
  }

  /** One pickaxe strike on the rock face: it digs, and now and then breaks a geode. */
  strikeRock = (): { dug: number; geode: number } => {
    if (!this.state.mine.open) return { dug: 0, geode: 0 }
    const now = this.now()
    this.advance(now)
    const before = this.state.mine.depth
    this.state.mine = strikeRockFace(this.state.mine)
    let geode = 0
    if (this.random() < 1 / MINE.geode.odds) {
      geode = this.state.productionPerSecond * MINE.geode.seconds
      this.addIngots(geode)
      this.pushToast(
        'jackpot',
        L('A geode!', 'Une géode !'),
        L(`+${formatNumber(geode)} ingots from the crystals inside.`, `+${formatNumber(geode)} lingots grâce aux cristaux qu’elle cache.`),
        'crystal',
        now,
      )
    }
    this.layersReached(before, now)
    this.checkProgression(now)
    this.emit(now)
    return { dug: this.state.mine.depth - before, geode }
  }

  /** Miners for a gallery, by the current buy mode (×1, ×10, Max). */
  buyMiners = (layerId: MineLayerId): boolean => {
    const layer = MINE_LAYER_MAP[layerId]
    if (!layer || !isLayerOpen(this.state.mine, layer)) return false
    const now = this.now()
    this.advance(now)
    const owned = this.state.mine.miners[layer.id] ?? 0
    const { quantity, cost } =
      this.buyMode === 'max'
        ? getMaxMiners(layer, owned, this.state.ingots)
        : { quantity: this.buyMode, cost: getMinersCost(layer, owned, this.buyMode) }
    if (quantity <= 0 || cost > this.state.ingots + 1e-9) return false
    this.state.ingots = Math.max(0, this.state.ingots - cost)
    this.state.mine = { ...this.state.mine, miners: { ...this.state.mine.miners, [layer.id]: owned + quantity } }
    this.recalculate()
    this.checkProgression(now)
    this.save(now)
    this.emit(now)
    return true
  }

  /** The next level of the lift. */
  buyLift = (): boolean => {
    if (!this.state.mine.open) return false
    const now = this.now()
    this.advance(now)
    const cost = getLiftCost(this.state.mine.lift + 1)
    if (cost > this.state.ingots + 1e-9) return false
    this.state.ingots = Math.max(0, this.state.ingots - cost)
    this.state.mine = { ...this.state.mine, lift: this.state.mine.lift + 1 }
    this.recalculate()
    this.checkProgression(now)
    this.save(now)
    this.emit(now)
    return true
  }

  /** The next level of a piece of gear (ingots, then a material too). */
  buyGear = (id: MineGearId): boolean => {
    const def = MINE_GEAR_MAP[id]
    if (!def || !this.state.mine.open) return false
    const level = getGearLevel(this.state.mine, id)
    if (level >= def.maxLevel) return false
    const now = this.now()
    this.advance(now)
    const cost = getGearCost(def, level + 1)
    if (cost.ingots > this.state.ingots + 1e-9) return false
    if (cost.material && (this.state.materials[cost.material.id] ?? 0) + 1e-9 < cost.material.amount) return false
    this.state.ingots = Math.max(0, this.state.ingots - cost.ingots)
    if (cost.material) {
      this.state.materials = {
        ...this.state.materials,
        [cost.material.id]: Math.max(0, (this.state.materials[cost.material.id] ?? 0) - cost.material.amount),
      }
    }
    this.state.mine = { ...this.state.mine, gear: { ...this.state.mine.gear, [id]: level + 1 } }
    this.recalculate()
    this.checkProgression(now)
    this.save(now)
    this.emit(now)
    return true
  }

  /** A rich vein tapped while it sparkles: its gallery runs rich for a minute. */
  tapRichVein = (): boolean => {
    const now = this.now()
    if (!this.richVein || this.richVein.activeUntil || now >= this.richVein.expiresAt) return false
    this.advance(now)
    this.richVein = { ...this.richVein, activeUntil: now + MINE.richVein.durationMs }
    this.state.records = { ...this.state.records, eventsCaught: this.state.records.eventsCaught + 1 }
    this.recalculate()
    this.emit(now)
    return true
  }

  /** A cracking gallery shored in time: it holds. */
  shoreCaveIn = (): boolean => {
    const now = this.now()
    if (!this.caveIn || this.caveIn.downUntil || now >= this.caveIn.expiresAt) return false
    this.advance(now)
    this.caveIn = null
    this.nextCaveAt = now + this.randomDelay(MINE.caveIn.delayMs) * 2 ** getGearLevel(this.state.mine, 'props')
    this.emit(now)
    return true
  }

  // -------------------------------------------------------------------------
  // v0.6: production records and the wandering merchant
  // -------------------------------------------------------------------------

  /** Production reached a new step (1, 2.5, 5, 10… per second, over every generation): stamp it. */
  private checkRecord(): void {
    const step = getRecordStep(this.state.productionPerSecond)
    if (step <= this.state.records.bestStep) return
    this.state.records = { ...this.state.records, bestStep: step }
    this.recordEvent = { id: this.nextId(), step, major: isMajorRecord(step) }
  }

  /** On load: the production you already have is not a new record. */
  private seedRecord(): void {
    const step = getRecordStep(this.state.productionPerSecond)
    if (step > this.state.records.bestStep) this.state.records = { ...this.state.records, bestStep: step }
  }

  /** The merchant's next visit comes closer while the forge is open (never offline). */
  private merchantClock(now: number, seconds: number): void {
    const merchant = this.state.merchant
    if (merchant.offer) return
    // v0.9: he waits until there is gold to spend.
    if (!isSectionOpen(this.state, 'tools')) return
    const left = merchant.nextVisitIn - seconds
    if (left > 0) {
      this.state.merchant = { ...merchant, nextVisitIn: left }
      return
    }
    this.merchantArrives(now)
  }

  private merchantArrives(now: number): void {
    if (this.state.merchant.offer) return
    const offer = drawOffer(this.random, this.state, this.materialRates)
    if (!offer.length) return
    this.state.merchant = { ...this.state.merchant, offer, nextVisitIn: MERCHANT.visitEverySeconds }
    this.pushToast(
      'merchant',
      L('A wandering merchant', 'Un marchand ambulant'),
      L('He lays three scrolls on your workbench. Take one.', 'Il pose trois parchemins sur votre établi. Prenez-en un.'),
      'scroll',
      now,
    )
  }

  /** Takes one of the merchant's scrolls; the other two leave with him. */
  chooseScroll = (id: string): { name: string; text: string; won?: boolean } | null => {
    const now = this.now()
    this.advance(now)
    const offer = this.state.merchant.offer
    const def = SCROLL_MAP[id]
    if (!offer || !offer.includes(id) || !def) return null
    const e = def.effect
    let text = describeScroll(def, this.state, this.materialRates)
    let won: boolean | undefined
    const timed = (kind: ActiveEffect['kind'], multiplier: number, seconds: number, name = def.name) => {
      this.effects = addEffect(this.effects, {
        kind,
        name,
        multiplier,
        startedAt: now,
        endsAt: now + seconds * 1000,
        icon: def.icon,
      })
    }
    let merchant = { ...this.state.merchant, offer: null, nextVisitIn: MERCHANT.visitEverySeconds }
    switch (e.type) {
      case 'productionFrenzy':
        timed('productionFrenzy', e.multiplier, e.seconds)
        break
      case 'clickFrenzy':
        timed('clickFrenzy', e.multiplier, e.seconds)
        break
      case 'comboLock':
        timed('comboLock', 1, e.seconds)
        this.combo = { count: BALANCE.combo.maxCount, lastClickAt: now }
        break
      case 'luck':
        timed('luck', e.multiplier, e.seconds)
        break
      case 'ingots':
        this.addIngots(scrollIngots(this.state, e.minutes))
        break
      case 'coins': {
        const coins = scrollCoins(this.state, e.customers)
        this.state.goldCoins += coins
        this.state.totalGoldCoins += coins
        break
      }
      case 'material': {
        const m = scrollMaterial(this.state, this.materialRates, e.minutes)
        if (m) this.state.materials = { ...this.state.materials, [m.id]: (this.state.materials[m.id] ?? 0) + m.amount }
        break
      }
      case 'workers': {
        const w = scrollWorkers(this.state, e.gain)
        if (w) this.state.producers = { ...this.state.producers, [w.def.id]: (this.state.producers[w.def.id] ?? 0) + w.count }
        break
      }
      case 'anvilDiscount':
        merchant = { ...merchant, anvilDiscount: e.share }
        break
      case 'blessing':
        merchant = { ...merchant, blessings: merchant.blessings + 1 }
        break
      case 'wager':
        won = this.random() < e.odds
        if (won) timed('productionFrenzy', e.multiplier, e.seconds)
        text = won
          ? L(`Heads! Production ×${e.multiplier} for ${e.seconds} s.`, `Pile ! Production ×${e.multiplier} pendant ${e.seconds}\u00a0s.`)
          : L('Tails. The merchant shrugs and pockets the coin.', 'Face. Le marchand hausse les épaules et empoche la pièce.')
        break
    }
    this.state.merchant = merchant
    this.state.records = { ...this.state.records, scrolls: this.state.records.scrolls + 1 }
    this.recalculate()
    const name = tScroll(def).name
    this.pushToast('merchant', name, text, def.icon, now)
    this.checkProgression(now)
    this.save(now)
    this.emit(now)
    return { name, text, won }
  }

  /** The crystal's song (v0.7.4), while it plays. */
  private songEffect(now: number): ActiveEffect | undefined {
    return this.effects.find((e) => e.name === CRYSTAL_SONG && e.endsAt > now)
  }

  private getEffectiveProduction(now: number): number {
    return this.state.productionPerSecond * getTemporaryMultiplier(this.effects, 'productionFrenzy', now) * this.getElan(now)
  }

  private getStrikeValue(now: number): number {
    return computeClickGain({
      clickPower: this.state.clickPower,
      productionPerSecond: this.state.productionPerSecond,
      productionShare: this.getShare(),
      comboMultiplier: getComboMultiplier(getComboCount(this.combo, now, this.comboMods), this.comboMods),
      temporaryMultiplier: getTemporaryMultiplier(this.effects, 'clickFrenzy', now),
    })
  }

  private pushToast(kind: ToastKind, title: string, text: string, icon: string, now: number, rarity?: OrderRarity): void {
    const toast: Toast = { id: this.nextId(), kind, title, text, icon, createdAt: now }
    if (rarity) toast.rarity = rarity
    const toasts = [...this.toasts, toast]
    // At most four at once. The big moments (a Starfall, a relic, passing the forge on, a legend
    // leaving the forge) stay; the oldest of the others make room first.
    while (toasts.length > 4) {
      const drop = toasts.findIndex((t) => t.kind !== 'jackpot' && t.kind !== 'relic' && t.kind !== 'legacy' && t.kind !== 'legend')
      toasts.splice(drop === -1 ? 0 : drop, 1)
    }
    this.toasts = toasts
  }

  /** A notice from the interface itself (e.g. why vibration can't work here). */
  notify = (title: string, text: string, icon = 'iron'): void => {
    const now = this.now()
    this.pushToast('info', title, text, icon, now)
    this.emit(now)
  }

  private nextId(): number {
    return this.idCounter++
  }

  private buildSnapshot(now: number): GameSnapshot {
    return {
      now,
      state: {
        ...this.state,
        producers: { ...this.state.producers },
        purchasedUpgrades: [...this.state.purchasedUpgrades],
        unlockedAchievements: [...this.state.unlockedAchievements],
        tools: { ...this.state.tools },
        armory: { ...this.state.armory, orders: [...this.state.armory.orders] },
        materials: { ...this.state.materials },
        legacy: { ...this.state.legacy, masters: { ...this.state.legacy.masters } },
        records: { ...this.state.records },
        merchant: { ...this.state.merchant },
        guide: { ...this.state.guide },
        hammer: {
          ...this.state.hammer,
          runes: [...this.state.hammer.runes],
          levels: { ...this.state.hammer.levels },
          slots: [...this.state.hammer.slots],
        },
        mine: { ...this.state.mine, miners: { ...this.state.mine.miners }, gear: { ...this.state.mine.gear } },
      },
      mine: {
        flow: this.mineFlow,
        richVein: this.richVein ? { ...this.richVein } : null,
        caveIn: this.caveIn ? { ...this.caveIn } : null,
      },
      hammer: {
        elan: this.getElan(now),
        temper: this.state.hammer.temper,
        temperMax: this.legacyFx.offlineSeconds,
      },
      buyMode: this.buyMode,
      combo: getComboView(this.combo, now, this.comboMods),
      effects: this.effects,
      spawnedEvent: this.spawned,
      toasts: this.toasts,
      offlineReport: this.pendingOffline,
      effectiveProduction: this.getEffectiveProduction(now),
      strikeValue: this.getStrikeValue(now),
      productionShare: this.getShare(),
      saveStatus: this.saveStatus,
      loadIssues: this.loadResult.issues,
      toolEffects: this.toolFx,
      materialRates: this.materialRates,
      anvil: {
        ...this.anvilFx,
        autoStrikes: this.autoStrikes,
        autoIncome: this.anvilFx.autoPerSecond * this.getAutoStrikeValue(now),
        streak: this.streak,
        charge: this.anvilFx.songStrikes > 0 ? this.charge / this.anvilFx.songStrikes : 0,
        song: songLeft(this.songEffect(now), now),
      },
      guild: {
        open: isGuildOpen(this.state),
        workshop: getWorkshopProgress(this.state.tools),
        effects: getGuildEffects(this.state.guild),
        discount: this.legacyFx.guildPrice,
      },
      relicFound: this.relicFound,
      record: this.recordEvent,
      merchant: {
        offer:
          this.state.merchant.offer?.map((id) => {
            const def = SCROLL_MAP[id]
            return {
              id,
              name: def.name,
              rarity: def.rarity,
              icon: scrollIcon(def, this.state, this.materialRates),
              text: describeScroll(def, this.state, this.materialRates),
            }
          }) ?? null,
        nextVisitIn: this.state.merchant.nextVisitIn,
      },
      legacy: {
        revealed: isLegacyRevealed(this.state),
        pending: getPendingEmbers(this.state),
        mastery: getMasteryEmbers(this.state.producers),
        canRetire: canRetire(this.state),
        runProduced: getRunProduced(this.state),
        nextEmberAt: getNextEmberAt(this.state),
        generation: this.state.legacy.retirements + 1,
        boosts: this.legacyFx,
      },
      armory: {
        unlocked: isArmoryUnlocked(this.state.totalProduced),
        capacity: this.armoryBonus().capacity ?? ARMORY_CAPACITY,
        progress: getReputationProgress(this.state.armory),
        customerWaiting:
          this.state.armory.orders.length >= (this.armoryBonus().capacity ?? ARMORY_CAPACITY) &&
          getReputationProgress(this.state.armory) >= 1,
      },
      active: !this.suspended,
    }
  }

  private emit(now: number): void {
    this.snapshot = this.buildSnapshot(now)
    for (const l of this.listeners) l()
  }

  /** Live state, exposed for tests and debugging. Do not mutate. */
  get debugState(): Readonly<GameState> {
    return this.state
  }
}
