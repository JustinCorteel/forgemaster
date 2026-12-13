import type { ProducerDef } from '../types/game'

// Some workers also yield a material once it is discovered (byproduct): those materials
// go into armory orders, and gold can be minted into Gold Coins.
// Adding a worker = adding one entry here (an icon in components/Icon.tsx and four
// upgrade names in data/upgrades.ts). Costs of the first eight come from the brief.
// Production is tuned with `npm run simulate`: each worker takes longer to pay for
// itself than the one before, so the four upgrades under each card are what keeps
// the older workers worth buying.
/**
 * v0.12: from the Mechanical Hammer on, the forge's machines are built for the mine's iron. On the
 * forge's own scrap they make a third of their output; quality iron from grandfather's mine (×2.5)
 * brings them back to most of it. The first workers are not affected.
 */
const ON_SCRAP = 1 / 3

export const PRODUCERS: readonly ProducerDef[] = [
  {
    id: 'striker',
    name: 'Striker',
    description: 'Swings the big sledge while you hold the iron. Every strike lands harder.',
    baseCost: 10,
    baseProduction: 0,
    clickBonus: 0.05,
    icon: 'striker',
  },
  {
    id: 'apprentice',
    name: 'Apprentice',
    plural: 'Apprentices',
    description: 'Works the bellows and sweeps the scale. Learns by hammering.',
    baseCost: 15,
    baseProduction: 0.04,
    icon: 'apprentice',
  },
  {
    id: 'blacksmith',
    name: 'Blacksmith',
    description: 'A seasoned smith with a steady arm and a good pair of tongs.',
    baseCost: 100,
    baseProduction: 0.22,
    icon: 'blacksmith',
  },
  {
    id: 'improved_furnace',
    name: 'Improved Furnace',
    plural: 'Improved Furnaces',
    description: 'Thicker walls, hotter coals, faster smelting.',
    baseCost: 500,
    baseProduction: 0.51,
    byproduct: { material: 'copper', perSecond: 0.2 },
    icon: 'furnace',
  },
  {
    id: 'mechanical_hammer',
    name: 'Mechanical Hammer',
    description: 'A water-driven trip hammer that never tires.',
    baseCost: 2_500,
    baseProduction: 1.1 * ON_SCRAP,
    icon: 'mechanicalHammer',
  },
  {
    id: 'industrial_workshop',
    name: 'Industrial Workshop',
    description: 'A whole hall of anvils ringing in rhythm.',
    baseCost: 12_000,
    baseProduction: 2.3 * ON_SCRAP,
    byproduct: { material: 'steel', perSecond: 0.1 },
    icon: 'workshop',
  },
  {
    id: 'master_blacksmith',
    name: 'Master Blacksmith',
    description: 'A legend of the trade who teaches the others to strike true.',
    baseCost: 60_000,
    baseProduction: 5 * ON_SCRAP,
    byproduct: { material: 'gold', perSecond: 0.05 },
    icon: 'masterHammer',
  },
  {
    id: 'forge_golem',
    name: 'Forge Golem',
    description: 'Living stone with a furnace for a heart.',
    baseCost: 300_000,
    baseProduction: 12 * ON_SCRAP,
    byproduct: { material: 'magical_crystals', perSecond: 0.03 },
    icon: 'golem',
  },
  {
    id: 'enchanted_forge',
    name: 'Enchanted Forge',
    plural: 'Enchanted Forges',
    description: 'Runes in the brickwork keep the iron flowing on its own.',
    baseCost: 1_500_000,
    baseProduction: 29 * ON_SCRAP,
    icon: 'enchantedForge',
  },
  {
    id: 'dwarven_foundry',
    name: 'Dwarven Foundry',
    plural: 'Dwarven Foundries',
    description: 'Deep halls where the mountain itself is the furnace.',
    baseCost: 10_000_000,
    baseProduction: 64 * ON_SCRAP,
    byproduct: { material: 'mithril', perSecond: 0.05 },
    icon: 'dwarvenFoundry',
  },
  {
    id: 'volcanic_forge',
    name: 'Volcanic Forge',
    plural: 'Volcanic Forges',
    description: 'Built on the lip of a volcano. The lava does the smelting.',
    baseCost: 75_000_000,
    baseProduction: 320 * ON_SCRAP,
    icon: 'volcanicForge',
  },
  {
    id: 'titan_anvil',
    name: "Titan's Anvil",
    plural: "Titan's Anvils",
    description: 'An anvil the size of a hill, struck by a chained titan.',
    baseCost: 500_000_000,
    baseProduction: 1_500 * ON_SCRAP,
    byproduct: { material: 'adamantite', perSecond: 0.02 },
    icon: 'titanAnvil',
  },
  {
    id: 'dragonfire_crucible',
    name: 'Dragonfire Crucible',
    plural: 'Dragonfire Crucibles',
    description: 'A dragon breathes on the crucible in exchange for a share of the gold.',
    baseCost: 4_000_000_000,
    baseProduction: 8_000 * ON_SCRAP,
    icon: 'dragonCrucible',
  },
  {
    id: 'celestial_foundry',
    name: 'Celestial Foundry',
    plural: 'Celestial Foundries',
    description: 'Falling stars are caught, cooled and hammered flat.',
    baseCost: 30_000_000_000,
    baseProduction: 45_000 * ON_SCRAP,
    byproduct: { material: 'starmetal', perSecond: 0.01 },
    icon: 'celestialFoundry',
  },
  {
    id: 'phoenix_hearth',
    name: 'Phoenix Hearth',
    plural: 'Phoenix Hearths',
    description: 'A fire that has died and risen again, like your forge. Only an heir can light it.',
    baseCost: 250_000_000_000,
    baseProduction: 260_000 * ON_SCRAP,
    heirOnly: true,
    icon: 'phoenixHearth',
  },
]

export const PRODUCER_MAP: Readonly<Record<string, ProducerDef>> = Object.fromEntries(
  PRODUCERS.map((p) => [p.id, p]),
)

export function producerPlural(def: ProducerDef): string {
  return def.plural ?? `${def.name}s`
}
