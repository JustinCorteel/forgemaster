import type { ScrollDef, ScrollRarity } from '../types/game'

/**
 * The wandering merchant (v0.6): now and then, three scrolls on the workbench. You take one.
 * He comes each time you discover a material, and after `visitEverySeconds` of play
 * (forge open, not offline). He waits for you: no visit is ever missed.
 */
export const MERCHANT = {
  visitEverySeconds: 30 * 60,
  /** v0.9: he first comes once there is gold to spend (the Tools appear), this long after. */
  firstVisitSeconds: 90,
  /** Chance for each scroll on the table to be of this rarity. */
  rarityWeights: { common: 0.6, rare: 0.3, epic: 0.1 } satisfies Record<ScrollRarity, number>,
  scrollsPerVisit: 3,
}

export const SCROLLS: ScrollDef[] = [
  // Common: something good right now.
  { id: 'forge_frenzy', name: 'Forge Frenzy', rarity: 'common', icon: 'flame', effect: { type: 'productionFrenzy', multiplier: 3, seconds: 60 } },
  { id: 'bountiful_ore', name: 'Bountiful Ore', rarity: 'common', icon: 'iron', effect: { type: 'ingots', minutes: 3 } },
  { id: 'royal_commission', name: 'Royal Commission', rarity: 'common', icon: 'seal', effect: { type: 'coins', customers: 3 } },
  { id: 'material_cart', name: 'Material Cart', rarity: 'common', icon: 'copper', effect: { type: 'material', minutes: 10 } },
  { id: 'rune_chalk', name: 'Rune Chalk', rarity: 'common', icon: 'masterHammer', effect: { type: 'clickFrenzy', multiplier: 5, seconds: 60 } },
  // Rare: lasting, or for players who strike.
  { id: 'guild_workers', name: 'Guild Workers', rarity: 'rare', icon: 'blacksmith', effect: { type: 'workers', gain: 0.08 } },
  { id: 'steady_rhythm', name: 'Steady Rhythm', rarity: 'rare', icon: 'bellows', effect: { type: 'comboLock', seconds: 120 } },
  { id: 'lucky_horseshoe', name: 'Lucky Horseshoe', rarity: 'rare', icon: 'spark', effect: { type: 'luck', multiplier: 5, seconds: 180 } },
  { id: 'smiths_wager', name: "Smith's Wager", rarity: 'rare', icon: 'goldCoin', effect: { type: 'wager', multiplier: 10, seconds: 30, odds: 0.5 } },
  { id: 'light_hammer', name: 'Light Hammer', rarity: 'rare', icon: 'anvil', effect: { type: 'anvilDiscount', share: 0.5 } },
  // Epic: the ones you hope for.
  { id: 'forge_blessing', name: 'Forge Blessing', rarity: 'epic', icon: 'relic', effect: { type: 'blessing', value: 0.05, max: 3 } },
  { id: 'mother_lode', name: 'Mother Lode', rarity: 'epic', icon: 'blessedIngot', effect: { type: 'ingots', minutes: 20 } },
]

export const SCROLL_MAP: Record<string, ScrollDef> = Object.fromEntries(SCROLLS.map((s) => [s.id, s]))
