import type { GuildUpgradeDef } from '../types/game'

// The Guild Hall (v0.7) opens once every tool in the workshop is fully upgraded: from then on Gold
// Coins had nothing left to buy. Five upgrades with no last level; each level costs `growth` times
// the one before, so there is always a next one to save for. Reset when the forge is passed on.
export const GUILD_UPGRADES: readonly GuildUpgradeDef[] = [
  {
    id: 'charter',
    name: "Smiths' Charter",
    title: 'The guild vouches for your forge, and every hand works harder for it.',
    effect: 'production',
    value: 0.02,
    cost: 150,
    growth: 1.28,
    icon: 'scroll',
  },
  {
    id: 'masters_seal',
    name: "Masters' Seal",
    title: 'Struck only by smiths the guild calls masters.',
    effect: 'strike',
    value: 0.03,
    cost: 150,
    growth: 1.28,
    icon: 'seal',
  },
  {
    id: 'town_crier',
    name: 'Town Crier',
    title: 'Your name shouted on every square: customers come sooner.',
    effect: 'customers',
    value: 0.05,
    cost: 200,
    growth: 1.3,
    icon: 'shopSign',
  },
  {
    id: 'trade_routes',
    name: 'Trade Routes',
    title: 'Caravans bring wealthier customers from far away.',
    effect: 'rarity',
    value: 0.08,
    cost: 250,
    growth: 1.32,
    icon: 'goldCoin',
  },
  {
    id: 'assay_office',
    name: 'Assay Office',
    title: 'Guild assayers sort every scrap of metal your workers turn up.',
    effect: 'materials',
    value: 0.05,
    cost: 150,
    growth: 1.28,
    icon: 'crystal',
  },
]

export const GUILD_MAP: Readonly<Record<string, GuildUpgradeDef>> = Object.fromEntries(
  GUILD_UPGRADES.map((u) => [u.id, u]),
)
