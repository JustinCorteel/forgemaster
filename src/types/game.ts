// ---------------------------------------------------------------------------
// Core data definitions (static, data-driven content)
// ---------------------------------------------------------------------------

/** Key of an icon in components/Icon.tsx. */
export type IconId = string;

export interface ProducerDef {
  id: string;
  name: string;
  /** Plural used in upgrade texts ("Apprentices"). Defaults to name + "s". */
  plural?: string;
  description: string;
  baseCost: number;
  /** Ingots per second produced by ONE unit before multipliers. */
  baseProduction: number;
  /**
   * Ingots ONE unit adds to every strike (Strikers). Multiplied by this worker's own
   * upgrades, the combo and events; not by click upgrades, the Hammer or production upgrades.
   */
  clickBonus?: number;
  /**
   * A material this worker also yields, per unit and per second, once the material is
   * discovered. Multiplied by this worker's own upgrades only.
   */
  byproduct?: { material: string; perSecond: number };
  /** Only heirs can hire it: hidden until the forge has been passed on once (v0.5). */
  heirOnly?: boolean;
  /**
   * v0.12.1: the mine's iron this worker works: the artisans raw iron from the Iron Seam, the
   * machines quality iron from the Deep Iron. None for the Strikers, who make no ingots.
   */
  iron?: IronKind;
  icon: IconId;
}

export type IronKind = 'raw' | 'quality';

export type UpgradeEffect =
  | { type: 'clickMultiplier'; value: number }
  | { type: 'productionMultiplier'; value: number }
  | { type: 'producerMultiplier'; producerId: string; value: number }
  /** Each strike also yields `value` × base production per second (0.01 = 1%). */
  | { type: 'clickProductionShare'; value: number }
  /** A material (copper, steel…) is made ×value faster. */
  | { type: 'materialMultiplier'; material: string; value: number };

export type UnlockCondition =
  | { type: 'always' }
  | { type: 'totalProduced'; value: number }
  | { type: 'totalClicks'; value: number }
  | { type: 'producerOwned'; producerId: string; value: number };

export interface UpgradeDef {
  id: string;
  name: string;
  description: string;
  cost: number;
  effect: UpgradeEffect;
  unlock: UnlockCondition;
  icon: IconId;
}

export interface MilestoneDef {
  id: string;
  level: number;
  /** Total ingots produced (lifetime) required. */
  threshold: number;
  resource: string;
  description: string;
  icon: IconId;
  /** Only iron is a functional resource in prototype 0.1. */
  functional: boolean;
}

export type AchievementCondition =
  | { type: 'totalClicks'; value: number }
  | { type: 'totalProduced'; value: number }
  | { type: 'producersOwned'; value: number }
  /** Times the forge was passed on (v0.5). */
  | { type: 'retirements'; value: number }
  /** Golden Sparks / Starfalls struck, scrolls taken from the merchant (v0.6). */
  | { type: 'sparks'; value: number }
  | { type: 'starfalls'; value: number }
  | { type: 'scrolls'; value: number }
  /** Legendary armory orders delivered (v0.6.1). */
  | { type: 'legendaryOrders'; value: number }
  /** Relics found by the lineage (v0.7). */
  | { type: 'relics'; value: number };

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  condition: AchievementCondition;
  icon: IconId;
}

// ---------------------------------------------------------------------------
// Tool workshop (v0.2): bought with Gold Coins, one role per tool
// ---------------------------------------------------------------------------

export type ToolEffect =
  /** Hammers: multiplies the base strike (not the share of production). */
  | { type: 'clickMultiplier'; value: number }
  /** Anvils: each strike also yields this fraction of production per second. */
  | { type: 'clickProductionShare'; value: number }
  /** Bellows: the combo holds longer and its tier bonuses grow. */
  | { type: 'combo'; graceMs: number; bonus: number }
  /** Tongs: random events pay more, come more often, last longer. */
  | { type: 'events'; rewardMultiplier: number; frequency: number; duration: number }
  /** Shop Sign (v0.5.2): customers need `value` less reputation (×(1 − value) per level). */
  | { type: 'reputation'; value: number }
  /** Display Rack (v0.5.2): this many more orders can wait on the board. */
  | { type: 'capacity'; value: number }
  /** Coin Mold (v0.5.2): each strike has this extra chance to drop Gold Coins. */
  | { type: 'coinChance'; value: number }

export interface ToolLevelDef {
  name: string
  description: string
  /** Price in Gold Coins. */
  cost: number
  effect: ToolEffect
}

export interface ToolDef {
  id: string
  /** Tool family, e.g. "Hammer". */
  name: string
  /** What the tool improves, shown in the UI. */
  role: string
  icon: IconId
  levels: ToolLevelDef[]
}

// ---------------------------------------------------------------------------
// Armory (v0.2): customer orders paid in Gold Coins
// ---------------------------------------------------------------------------

export interface OrderClientDef {
  id: string
  name: string
  /** Total ingots produced before this client starts ordering. */
  unlockAt: number
  /** An order costs this many minutes of current production... */
  productionMinutes: number
  /** ...but never less than this. */
  minimumCost: number
  /** Gold Coins paid on delivery. */
  reward: number
  /** Material the items are made of: `minutes` of its current production, at least `minimum`. */
  material?: { id: string; minutes: number; minimum: number }
  items: { name: string; icon: IconId }[]
}

/** How special an order is (v0.6.1): rarer orders cost more and pay even more. */
export type OrderRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'

export interface OrderRarityDef {
  id: OrderRarity
  name: string
  /** Chance of an order being this rare (all add up to 1). */
  chance: number
  /** Multiplier on the iron and the material the order asks for. */
  cost: number
  /** Multiplier on the Gold Coins it pays. */
  reward: number
}

export interface ArmoryOrder {
  id: number
  clientId: string
  itemName: string
  icon: IconId
  /** Iron ingots required. */
  cost: number
  /** Gold Coins paid (rarity included). */
  reward: number
  createdAt: number
  /** Missing on orders from before v0.6.1: those are common. */
  rarity?: OrderRarity
  /** Legendary orders (v0.8.4): the named piece, an id in data/legends.ts. */
  legend?: string
  /** Material required on top of the iron (v0.3). */
  material?: string
  materialAmount?: number
}

export interface ArmoryState {
  orders: ArmoryOrder[]
  /** Reputation gathered towards the next customer (ingots produced + strike bonuses). */
  reputation: number
  /** Reputation the next customer needs; 0 until the armory opens. */
  reputationTarget: number
  delivered: number
  nextOrderId: number
}

// ---------------------------------------------------------------------------
// Legacy (v0.5): passing the forge on to an heir, Embers and the Old Masters
// ---------------------------------------------------------------------------

export type MasterEffect =
  /** All production +value per level (added up). */
  | 'production'
  /** Your blow +value per level (added up). */
  | 'strike'
  /** Worker prices × (1 − value) per level. */
  | 'workerPrice'
  /** Each run starts with this many ingots × 10^(level − 1). */
  | 'startIngots'
  /** Offline limit + value seconds per level. */
  | 'offlineSeconds'
  /** Materials made +value per level (added up). */
  | 'materials'
  /** Armory orders pay +value Gold Coins per level (added up). */
  | 'orderCoins'
  /** Each Ember earned gives +value more per level. */
  | 'emberBonus'

export interface MasterDef {
  id: string
  name: string
  /** Who they were, one line. */
  title: string
  effect: MasterEffect
  value: number
  /** Embers for level n: ceil(cost × growth^(n − 1)). */
  cost: number
  growth: number
  maxLevel?: number
  icon: IconId
}

export interface LegacyState {
  /** Embers in hand, to spend on the Old Masters. */
  embers: number
  /** Every Ember ever earned, spent or not: each one adds to production and to your blow. */
  totalEmbers: number
  /** Ingots produced in all previous runs (this run is GameState.totalProduced). */
  pastProduced: number
  /** Ingots this run started with (Old Master's purse): not counted towards Embers. */
  inherited: number
  /** Times the forge was passed on. Generation = retirements + 1. */
  retirements: number
  /** Old Master levels by id. */
  masters: Record<string, number>
  /** Relics found by the lineage (v0.7), in the order they were found. Never lost. */
  relics: string[]
  /** Most ingots produced in one run. */
  bestRun: number
  /** When this run started (ms). */
  runStartedAt: number
  /** v0.10: time with the forge open this run, in seconds. */
  runPlayed: number
  /**
   * v0.11: Embers that did not come from production (a king's commission, workers mastered when
   * passing the forge on). They count like any other, but are left out when the next Embers are
   * worked out from what the line has produced, so they are a gift and not an advance.
   */
  bonusEmbers: number
  /** v0.10: the generations before this one, oldest first (the last 50). */
  history: RunRecord[]
}

// ---------------------------------------------------------------------------
// v0.6: records, jackpots and the wandering merchant
// ---------------------------------------------------------------------------

/** Lifetime feats: kept when the forge is passed on. */
export interface RecordsState {
  /** Highest production step stamped so far (1, 2.5, 5, 10, 25… per second). */
  bestStep: number
  sparks: number
  starfalls: number
  /** Scrolls taken from the merchant. */
  scrolls: number
  /** Legendary armory orders delivered (v0.6.1; missing in older saves). */
  legendaryOrders: number
  /** v0.10, for the stats page (0 in older saves): time with the forge open, in seconds… */
  playedSeconds: number
  /** …the best single strike… */
  bestStrike: number
  /** …events caught, orders delivered, over the whole lineage. */
  eventsCaught: number
  ordersDelivered: number
}

/** v0.10: one generation that passed the forge on, for the lineage's history. */
export interface RunRecord {
  generation: number
  /** Time with the forge open during that run, in seconds. */
  played: number
  produced: number
  embers: number
  endedAt: number
}

export type ScrollRarity = 'common' | 'rare' | 'epic'

export type ScrollEffect =
  | { type: 'productionFrenzy'; multiplier: number; seconds: number }
  | { type: 'clickFrenzy'; multiplier: number; seconds: number }
  /** This many minutes of production, now. */
  | { type: 'ingots'; minutes: number }
  /** This many times your best customer's reward, in Gold Coins. */
  | { type: 'coins'; customers: number }
  /** This many minutes of one material's production, now. */
  | { type: 'material'; minutes: number }
  /** Your newest worker, as many as this many minutes of production would buy. */
  /** v0.7.6: workers of your newest kind, enough to raise production by `gain` (0.1 = +10%). */
  | { type: 'workers'; gain: number }
  | { type: 'comboLock'; seconds: number }
  | { type: 'luck'; multiplier: number; seconds: number }
  /** A coin toss: production ×multiplier for `seconds`, or nothing. */
  | { type: 'wager'; multiplier: number; seconds: number; odds: number }
  /** The next anvil level costs this share less iron. */
  | { type: 'anvilDiscount'; share: number }
  /** +value production until the forge is passed on (stacks up to `max` times per generation). */
  | { type: 'blessing'; value: number; max: number }

export interface ScrollDef {
  id: string
  name: string
  rarity: ScrollRarity
  icon: IconId
  effect: ScrollEffect
}

export interface MerchantState {
  /** Scroll ids on the table, or null when the merchant is away. */
  offer: string[] | null
  /** Seconds of play (forge open) before the next visit. */
  nextVisitIn: number
  /** Forge Blessings taken this run: +5% production each. */
  blessings: number
  /** Light Hammer: the next anvil level costs less iron. */
  anvilDiscount: number
}

// ---------------------------------------------------------------------------
// Persistent game state (what gets saved)
// ---------------------------------------------------------------------------

export interface GameState {
  /** Save schema version. */
  version: number;

  ingots: number;
  totalProduced: number;
  totalClicks: number;

  producers: Record<string, number>;
  purchasedUpgrades: string[];
  unlockedAchievements: string[];

  /** Secondary currency (v0.2), earned at the armory. Not the Gold material. */
  goldCoins: number;
  totalGoldCoins: number;
  /** Tool levels by tool id (absent = level 0). */
  tools: Record<string, number>;
  /** Guild Hall upgrade levels by id (v0.7). Endless; reset when the forge is passed on. */
  guild: Record<string, number>;
  armory: ArmoryState;
  /** Materials in stock (v0.3): copper, steel, gold… made by workers once discovered. */
  materials: Record<string, number>;
  /** Anvil level, 0..40 (v0.4, Anvil tab). */
  anvil: number;
  /** Everything that survives passing the forge on (v0.5). */
  legacy: LegacyState;
  /** Production records and lucky strikes (v0.6, kept across generations). */
  records: RecordsState;
  /** The wandering merchant (v0.6). */
  merchant: MerchantState;
  /** The first hour (v0.9): sections shown, tutorial bubbles seen, the current goal. Kept across generations. */
  guide: GuideState;
  /** The hammer's weight and runes (v0.9.1). Its head is `tools.hammer`. Starts over with an heir. */
  hammer: HammerState;
  /** v0.12: grandfather's mine. Starts over with an heir (who finds it open). */
  mine: MineState;

  /** Derived: base click power × click upgrades. Recomputed after purchases and on load. */
  clickPower: number;
  /** Derived: passive production without temporary effects. Recomputed after purchases and on load. */
  productionPerSecond: number;

  /** Timestamp (ms) the saved balances are valid for. */
  lastSavedAt: number;
}

// ---------------------------------------------------------------------------
// Runtime-only state (not saved)
// ---------------------------------------------------------------------------

/** Parts of the game that appear as the forge grows (v0.9; the hammer in v0.9.1). */
export type Section = 'upgrades' | 'stock' | 'armory' | 'hammer' | 'tools' | 'anvil' | 'relics' | 'mine';

/** v0.12: grandfather's mine (see data/mine.ts). */
export interface MineState {
  /** Reopened: the guide's goal, an heir, or an old save that had copper already. */
  open: boolean;
  /** Metres dug below the surface (the layers above it are open). */
  depth: number;
  /** Miners of each gallery, by layer id. */
  miners: Record<string, number>;
  /** Level of the lift (1 = grandfather's old one). */
  lift: number;
  /** Level of each piece of gear (pickaxes, props, cable). */
  gear: Record<string, number>;
  /** Pickaxe strikes on the rock face, this run. */
  strikes: number;
}

/** v0.9.1: the hammer's weight and runes. */
export interface HammerState {
  /** Levels of weight bought. */
  weight: number;
  /** Runes bought (by id, see data/hammer.ts). */
  runes: string[];
  /** v0.9.3: the level of each rune bought, 1 to 5 (absent = 1). */
  levels: Record<string, number>;
  /** What sits in each of the three sockets (null = empty). */
  slots: (string | null)[];
  /** Rune of Temper: seconds of full-rate time away stored by striking. */
  temper: number;
}

export interface GuideState {
  /** Sections already shown: they stay, even when an heir starts over. */
  revealed: Section[];
  /** Tutorial bubbles already seen ('all' = the player knows the game). */
  tips: string[];
  /** Index of the current first-hour goal; GOALS.length once all are done. */
  goal: number;
  /** v0.10: the king's commissions collected (index of the next one; COMMISSIONS.length once all are). */
  commission: number;
}

export type BuyMode = 1 | 10 | 'max';

export interface PurchaseQuote {
  quantity: number;
  cost: number;
  affordable: boolean;
}

export interface ComboState {
  /** Combo value at the moment of the last click. */
  count: number;
  lastClickAt: number;
}

export interface ComboView {
  count: number;
  multiplier: number;
  tierName: string | null;
  nextThreshold: number | null;
  /** 0..1 progress towards the highest tier. */
  ratio: number;
  /** True while the grace period is over and the combo is draining. */
  draining: boolean;
  /** Adamantite anvil (v0.7): the count it never falls below once reached (0 = none). */
  floor: number;
  /** The tiers as they pay right now: their bonus includes the bellows (0.65 = strikes +65%). */
  tiers: ComboTierView[];
}

export interface ComboTierView {
  threshold: number;
  bonus: number;
  name: string;
}

export type EffectKind =
  | 'clickFrenzy'
  | 'productionFrenzy'
  /** Merchant's Steady Rhythm: the combo stays at its peak. */
  | 'comboLock'
  /** Merchant's Lucky Horseshoe: jackpots `multiplier` times more likely. */
  | 'luck';

export interface ActiveEffect {
  kind: EffectKind;
  name: string;
  multiplier: number;
  startedAt: number;
  endsAt: number;
  icon: IconId;
}

export type EventKind = 'blessedIngot' | 'hammerOfDestiny' | 'overheatedFurnace';

export interface EventDef {
  kind: EventKind;
  name: string;
  description: string;
  weight: number;
  icon: IconId;
  effect?: { kind: EffectKind; multiplier: number; durationMs: number };
}

export interface SpawnedEvent {
  id: number;
  kind: EventKind;
  /** Position inside the forge stage, 0..1. */
  x: number;
  y: number;
  spawnedAt: number;
  expiresAt: number;
}

export interface EventOutcome {
  kind: EventKind;
  name: string;
  reward: number;
  x: number;
  y: number;
}

export type ToastKind =
  | 'achievement'
  | 'milestone'
  | 'event'
  | 'order'
  | 'anvil'
  | 'legacy'
  | 'merchant'
  | 'jackpot'
  | 'relic'
  /** A legendary order delivered (v0.8.4): the named piece leaves the forge. */
  | 'legend'
  | 'info';

export interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  text: string;
  icon: IconId;
  createdAt: number;
  /** New armory orders: how rare (colours the notice, louder for epic and legendary). */
  rarity?: OrderRarity;
}

export interface OfflineReport {
  secondsAway: number;
  /** Seconds actually rewarded (capped). */
  secondsCounted: number;
  productionPerSecond: number;
  efficiency: number;
  gain: number;
  /** Materials made while away (already added to the stock). */
  materials?: Record<string, number>;
  /** The offline limit that applied, in seconds (it grows with the Night Watchman). */
  limitSeconds?: number;
  /** v0.9.1 Rune of Temper: seconds of it paid at full rate (included in `gain`). */
  temperedSeconds?: number;
  /** v0.10: after the limit, seconds counted at the low fires' rate (`slowEfficiency`), and their gain (in `gain`). */
  slowSeconds?: number;
  slowEfficiency?: number;
  /** The low fires' longest stretch (BALANCE.offline.slowSeconds). */
  slowLimitSeconds?: number;
}

export interface ClickResult {
  gain: number;
  isCritical: boolean;
  comboCount: number;
  comboMultiplier: number;
  /** Gold Coins the Coin Mold dropped on this strike (usually 0). */
  coins: number;
  /** A rare jackpot strike (v0.6): Golden Spark (1 in 800) or Starfall (1 in 15,000). */
  jackpot: 'spark' | 'starfall' | null;
  /** Steel anvil (v0.7): this strike rang true (already counted in `gain`). */
  ringing: boolean;
  /** Crystal anvil (v0.7.4): this strike filled the crystal and it started to sing. */
  song: boolean;
  /** A relic found on this strike (a Starfall can bring one). */
  relic: string | null;
  /** v0.9.1 Rune of the Final Blow: this strike cashed the combo in. */
  finisher?: boolean;
}

// ---------------------------------------------------------------------------
// Guild Hall (v0.7): endless Gold Coin upgrades once the workshop is complete
// ---------------------------------------------------------------------------

export type GuildEffect =
  /** All production +value per level (added up). */
  | 'production'
  /** Your blow +value per level (added up). */
  | 'strike'
  /** Customers need 1 / (1 + value × level) of the reputation. */
  | 'customers'
  /** Uncommon and rarer orders × (1 + value × level) as likely. */
  | 'rarity'
  /** Materials +value per level (added up). */
  | 'materials'

export interface GuildUpgradeDef {
  id: string
  name: string
  /** One line of flavour. */
  title: string
  effect: GuildEffect
  value: number
  /** Gold Coins for level n: ceil(cost × growth^(n − 1)). */
  cost: number
  growth: number
  icon: IconId
}

// ---------------------------------------------------------------------------
// Relics (v0.7): rare finds kept by the whole lineage
// ---------------------------------------------------------------------------

export type RelicEffect =
  | 'production'
  | 'strike'
  /** Golden Sparks and Starfalls this much more likely (0.25 = +25%). */
  | 'luck'
  /** Golden Sparks and Starfalls pay this much more. */
  | 'jackpotPayout'
  | 'orderCoins'
  /** Uncommon and rarer orders this much more likely. */
  | 'rarity'
  | 'materials'
  /** Worker prices × (1 − value). */
  | 'workerPrice'
  /** Offline limit + value seconds. */
  | 'offlineSeconds'
  /** Guild Hall prices × (1 − value). */
  | 'guildPrice'
  /** Anvil iron × (1 − value). */
  | 'anvilIron'
  /** Each Ember earned gives +value more. */
  | 'emberBonus'

export interface RelicDef {
  id: string
  name: string
  /** Where it came from, one line. */
  lore: string
  effect: RelicEffect
  value: number
  icon: IconId
}
