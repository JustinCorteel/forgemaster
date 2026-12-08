import type { RelicDef } from '../types/game'

// Relics (v0.7): twelve rare finds, each with a small bonus that lasts for the whole lineage.
// They come from legendary armory orders and from Starfalls, never twice the same one.
export const RELIC_DROPS = {
  /** Chance that delivering a legendary order brings a relic. */
  legendaryOrder: 0.25,
  /** Chance that a Starfall brings a relic. */
  starfall: 0.4,
}

/** The lineage's very first chance (first legendary order or first Starfall) always brings one. */
export function relicChance(base: number, found: number): number {
  return found === 0 ? 1 : base
}

export const RELICS: readonly RelicDef[] = [
  {
    id: 'fallen_crown',
    name: 'Crown of the Fallen King',
    lore: 'Pawned by a king who lost his war, never bought back.',
    effect: 'production',
    value: 0.1,
    icon: 'relicCrown',
  },
  {
    id: 'first_hammer',
    name: 'Hammer of the First Smith',
    lore: 'The head is worn to a curve by a thousand years of hands.',
    effect: 'strike',
    value: 0.15,
    icon: 'hammerOfDestiny',
  },
  {
    id: 'wyrm_scale',
    name: 'Wyrm Scale',
    lore: 'Still warm. Sparks seem to look for it.',
    effect: 'luck',
    value: 0.25,
    icon: 'relicScale',
  },
  {
    id: 'star_nail',
    name: 'Star-Iron Nail',
    lore: 'Pulled from the heart of a fallen star.',
    effect: 'jackpotPayout',
    value: 0.5,
    icon: 'relicNail',
  },
  {
    id: 'oath_ring',
    name: "Knight's Oath Ring",
    lore: 'Whoever wears it pays their debts, and a little more.',
    effect: 'orderCoins',
    value: 0.2,
    icon: 'ring',
  },
  {
    id: 'princes_seal',
    name: 'Seal of the Merchant Princes',
    lore: 'A letter with this seal opens every rich door in the realm.',
    effect: 'rarity',
    value: 0.3,
    icon: 'relic',
  },
  {
    id: 'alchemist_phial',
    name: "Alchemist's Phial",
    lore: 'One drop on the ore and it gives up twice its metal.',
    effect: 'materials',
    value: 0.15,
    icon: 'relicPhial',
  },
  {
    id: 'runestone',
    name: 'Dwarven Runestone',
    lore: 'Its runes say "fair price". Workers believe it.',
    effect: 'workerPrice',
    value: 0.05,
    icon: 'relicRunestone',
  },
  {
    id: 'everburning_coal',
    name: 'Everburning Coal',
    lore: 'It has not gone out in three hundred years.',
    effect: 'offlineSeconds',
    value: 3600,
    icon: 'relicCoal',
  },
  {
    id: 'founders_charter',
    name: "Founders' Charter",
    lore: 'The first page of the guild book, signed by its seven founders.',
    effect: 'guildPrice',
    value: 0.15,
    icon: 'scroll',
  },
  {
    id: 'meteor_shard',
    name: 'Meteor Shard',
    lore: 'Laid on the anvil, it makes iron flow like water.',
    effect: 'anvilIron',
    value: 0.2,
    icon: 'starmetal',
  },
  {
    id: 'first_ember',
    name: 'Ember of the First Forge',
    lore: 'Carried from forge to forge since the first smith lit one.',
    effect: 'emberBonus',
    value: 0.01,
    icon: 'ember',
  },
]

export const RELIC_MAP: Readonly<Record<string, RelicDef>> = Object.fromEntries(RELICS.map((r) => [r.id, r]))
