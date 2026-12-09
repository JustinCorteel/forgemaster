import type { OrderClientDef, OrderRarity, OrderRarityDef } from '../types/game'

// Armory customers. From the Soldier on, each client wants items made of a material
// (copper, steel, gold, mithril, adamantite) on top of the iron: about 2 minutes of
// that material's production, so owning the worker that makes it is what counts.
// An order costs `productionMinutes` of current production (at least `minimumCost`, kept
// below what that many minutes cost when the client first shows up, so the floor never
// turns an order into a drain).
// A customer comes about every 5 minutes of production (BALANCE.armory), so delivering
// every order costs roughly a fifth to a third of passive income: a real choice,
// never a drain that stops the forge from growing.
export const ORDER_CLIENTS: readonly OrderClientDef[] = [
  {
    id: 'guard',
    name: 'Town Guard',
    // v0.9: with the armory (was 1,000)
    unlockAt: 20_000,
    productionMinutes: 0.5,
    minimumCost: 150,
    reward: 4,
    items: [
      { name: "Guard's Sword", icon: 'sword' },
      { name: 'Belt Dagger', icon: 'dagger' },
    ],
  },
  {
    id: 'soldier',
    name: 'Soldier',
    unlockAt: 30_000,
    productionMinutes: 0.6,
    minimumCost: 1_200,
    reward: 10,
    material: { id: 'copper', minutes: 2, minimum: 20 },
    items: [
      { name: 'Round Shield', icon: 'shield' },
      { name: 'Battle Axe', icon: 'axe' },
      { name: 'Iron Helmet', icon: 'helmet' },
    ],
  },
  {
    id: 'knight',
    name: 'Knight',
    unlockAt: 500_000,
    productionMinutes: 0.75,
    minimumCost: 10_000,
    reward: 18,
    material: { id: 'steel', minutes: 2, minimum: 10 },
    items: [
      { name: 'Plate Armor', icon: 'armor' },
      { name: 'Longsword', icon: 'sword' },
      { name: 'Kite Shield', icon: 'shield' },
    ],
  },
  {
    id: 'noble',
    name: 'Noble',
    unlockAt: 10_000_000,
    productionMinutes: 0.9,
    minimumCost: 150_000,
    reward: 36,
    material: { id: 'gold', minutes: 2, minimum: 5 },
    items: [
      { name: 'Signet Ring', icon: 'ring' },
      { name: 'Ceremonial Relic', icon: 'relic' },
      { name: 'Engraved Armor', icon: 'armor' },
    ],
  },
  {
    id: 'royal_steward',
    name: 'Royal Steward',
    unlockAt: 500_000_000,
    productionMinutes: 1,
    minimumCost: 5_000_000,
    reward: 60,
    material: { id: 'mithril', minutes: 2, minimum: 5 },
    items: [
      { name: "King's Guard Armor", icon: 'armor' },
      { name: 'Royal Seal Ring', icon: 'ring' },
      { name: 'Banner Shield', icon: 'shield' },
    ],
  },
  {
    id: 'dragon_slayer',
    name: 'Dragon Slayer',
    unlockAt: 20_000_000_000,
    productionMinutes: 1.1,
    minimumCost: 100_000_000,
    reward: 95,
    material: { id: 'adamantite', minutes: 2, minimum: 3 },
    items: [
      { name: 'Dragonbane Sword', icon: 'sword' },
      { name: 'Scale-Proof Armor', icon: 'armor' },
      { name: 'Wyrm Ward Relic', icon: 'relic' },
    ],
  },
]

export const ORDER_CLIENT_MAP: Readonly<Record<string, OrderClientDef>> = Object.fromEntries(
  ORDER_CLIENTS.map((c) => [c.id, c]),
)

/**
 * Order rarity (v0.6.1). Each order rolls one. Rarer orders ask for more iron and material and pay
 * more Gold Coins, and the better the rarity, the better the deal (coins per ingot: ×1, ×1.15,
 * ×1.25, ×1.33, ×1.5). Averaged over all orders they cost about what orders cost before (×1.02) and
 * pay a little more (×1.19), so the armory gets more exciting without the whole game speeding up.
 */
export const ORDER_RARITIES: readonly OrderRarityDef[] = [
  { id: 'common', name: 'Common', chance: 0.5, cost: 0.7, reward: 0.7 },
  { id: 'uncommon', name: 'Uncommon', chance: 0.28, cost: 1, reward: 1.15 },
  { id: 'rare', name: 'Rare', chance: 0.14, cost: 1.4, reward: 1.75 },
  { id: 'epic', name: 'Epic', chance: 0.06, cost: 2.1, reward: 2.8 },
  { id: 'legendary', name: 'Legendary', chance: 0.02, cost: 3.5, reward: 5.25 },
]

export const ORDER_RARITY_MAP = Object.fromEntries(ORDER_RARITIES.map((r) => [r.id, r])) as Record<
  OrderRarity,
  OrderRarityDef
>
