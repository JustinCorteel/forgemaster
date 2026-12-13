// Every tunable number of the prototype lives here, so balancing never
// requires touching the systems themselves.

export const BALANCE = {
  /** Producer price: BaseCost × priceGrowth^owned. */
  priceGrowth: 1.15,
  baseClickPower: 1,

  /** Simulation step. Production uses real elapsed time, not this value. */
  tickMs: 100,
  /** A gap longer than this between two ticks (sleep, hidden tab) is treated as time away. */
  longGapMs: 5_000,
  autosaveMs: 10_000,

  offline: {
    efficiency: 0.5,
    /**
     * The forge stops after this long without you. 2 h at 50% is about 45 min of play at any
     * stage of the game (8 h used to skip about 2 h of play per return).
     */
    maxSeconds: 2 * 3600,
    /**
     * v0.10: then the fires burn low. Up to this much more at `slowEfficiency`, so a night away
     * (8 h) brings about 1 h 55 of production instead of 1 h: still worth less than playing.
     */
    slowSeconds: 8 * 3600,
    slowEfficiency: 0.15,
    /** Shorter absences are credited silently, without the reward modal. */
    modalMinSeconds: 30,
  },

  combo: {
    graceMs: 2_000,
    /** Combo points lost per second once the grace period is over. */
    decayPerSecond: 12,
    maxCount: 999,
    tiers: [
      { threshold: 25, bonus: 0.25, name: 'Hot iron' },
      { threshold: 50, bonus: 0.5, name: 'White heat' },
    ],
  },

  /** Reserved for future versions: critical strikes are wired into the click formula but disabled. */
  critical: { chance: 0, multiplier: 1 },

  events: {
    firstDelayMs: [40_000, 80_000] as const,
    delayMs: [60_000, 150_000] as const,
    lifetimeMs: 12_000,
  },

  blessedIngot: {
    /** Reward = max(productionSeconds × ingots/s, strikeMultiple × strike value, minimum). */
    productionSeconds: 60,
    strikeMultiple: 25,
    minimum: 15,
  },

  /**
   * Six upgrades per worker, shown under its card (effects in data/upgrades.ts): each is
   * revealed when you own `owned` of that worker and costs costMultiple × its base cost.
   */
  producerUpgrades: {
    tiers: [
      { owned: 5, costMultiple: 20 },
      { owned: 25, costMultiple: 400 },
      { owned: 50, costMultiple: 20_000 },
      { owned: 100, costMultiple: 10_000_000 },
      // v0.11: the last two tiers came down from 150 and 200 (out of reach in a run: 200 units
      // cost about a thousand times what 150 do). An old worker can now be pushed to them.
      { owned: 125, costMultiple: 300_000_000 },
      { owned: 150, costMultiple: 10_000_000_000 },
    ],
  },


  /** A worker appears in the list once total production reaches this share of its base cost. */
  producerRevealShare: 0.5,

  armory: {
    /**
     * Total ingots produced before the armory opens. v0.9: 20,000 (was 1,000): the forge and its
     * workers come first, the armory once that loop is understood (~6 min active, ~35 min casual).
     */
    unlockAt: 20_000,
    /** Orders waiting at most. */
    capacity: 3,
    /** A customer comes every this many seconds of passive production (5 min when idle)... */
    reputationSeconds: 300,
    /** ...but never needs less reputation than this. */
    minimumReputation: 300,
    /** Each strike adds this many seconds of production to the reputation bar. */
    strikeBonusSeconds: 0.5,
    /** Share of new orders coming from the newest client tier. */
    newestClientWeight: 0.5,
  },

  /** Gold Mint (Tools tab): this much gold makes one Gold Coin. */
  mint: { material: 'gold', perCoin: 40 },

  toastMs: 4_500,
} as const
