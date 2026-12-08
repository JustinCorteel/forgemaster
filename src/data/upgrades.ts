import type { ProducerDef, UpgradeDef, UpgradeEffect } from '../types/game'
import { BALANCE } from './balance'
import { PRODUCERS } from './producers'

// ---------------------------------------------------------------------------
// Global upgrades (bottom strip)
// ---------------------------------------------------------------------------

// The six upgrades from the design brief.
const BRIEF_UPGRADES: UpgradeDef[] = [
  {
    id: 'steel_hammer',
    name: 'Steel Hammer',
    description: 'A proper steel head instead of the old iron one.',
    cost: 400,
    effect: { type: 'clickMultiplier', value: 2 },
    unlock: { type: 'totalProduced', value: 160 },
    icon: 'steelHammer',
  },
  {
    id: 'blacksmith_technique',
    name: 'Blacksmith Technique',
    description: 'Strike from the shoulder, not the wrist.',
    cost: 2_000,
    effect: { type: 'clickMultiplier', value: 2 },
    unlock: { type: 'totalProduced', value: 1_200 },
    icon: 'scroll',
  },
  {
    id: 'double_strike',
    name: 'Double Strike',
    description: 'Let the hammer bounce and land a second blow.',
    cost: 8_000,
    effect: { type: 'clickMultiplier', value: 2 },
    unlock: { type: 'totalProduced', value: 4_800 },
    icon: 'doubleHammer',
  },
  {
    id: 'powerful_bellows',
    name: 'Powerful Bellows',
    description: 'Bigger lungs for every furnace in the workshop.',
    cost: 5_000,
    effect: { type: 'productionMultiplier', value: 1.5 },
    unlock: { type: 'totalProduced', value: 3_000 },
    icon: 'bellows',
  },
  {
    id: 'master_artisan',
    name: 'Master Artisan',
    description: 'Your workers finally learn the old secrets of the trade.',
    cost: 20_000,
    effect: { type: 'productionMultiplier', value: 2 },
    unlock: { type: 'totalProduced', value: 12_000 },
    icon: 'medal',
  },
  {
    id: 'runic_anvil', // kept for saves; renamed in 0.4 so it isn't mistaken for the Anvil tab
    name: 'Striking Runes',
    description: 'Carved into the hammer face, they make every strike ring with an old power.',
    cost: 400_000,
    effect: { type: 'clickMultiplier', value: 5 },
    unlock: { type: 'totalProduced', value: 240_000 },
    icon: 'runicAnvil',
  },
]

// Additions (not in the brief): they keep manual clicking relevant once automation
// dominates, as required by "Clicking must remain useful throughout the game".
const RESONANCE_UPGRADES: UpgradeDef[] = [
  {
    id: 'ember_resonance',
    name: 'Ember Resonance',
    description: 'Your strikes echo through every furnace in the workshop.',
    cost: 80_000,
    effect: { type: 'clickProductionShare', value: 0.01 },
    unlock: { type: 'totalProduced', value: 50_000 },
    icon: 'resonanceEmber',
  },
  {
    id: 'molten_resonance',
    name: 'Molten Resonance',
    description: 'The whole forge answers the rhythm of your hammer.',
    cost: 800_000,
    effect: { type: 'clickProductionShare', value: 0.01 },
    unlock: { type: 'totalProduced', value: 500_000 },
    icon: 'resonanceMolten',
  },
  {
    id: 'starforged_resonance',
    name: 'Starforged Resonance',
    description: 'Each blow carries the weight of a thousand workers.',
    cost: 5_000_000,
    effect: { type: 'clickProductionShare', value: 0.01 },
    unlock: { type: 'totalProduced', value: 5_000_000 },
    icon: 'resonanceStar',
  },
]

// Goals between the worker upgrades, all the way to the end of the current content.
const LATE_UPGRADES: UpgradeDef[] = [
  {
    id: 'guild_charter',
    name: 'Guild Charter',
    description: 'The smiths of the realm now answer to your forge.',
    cost: 1_500_000,
    effect: { type: 'productionMultiplier', value: 1.5 },
    unlock: { type: 'totalProduced', value: 1_000_000 },
    icon: 'scroll',
  },
  {
    id: 'royal_warrant',
    name: 'Royal Warrant',
    description: 'By order of the crown, your iron comes first.',
    cost: 6_000_000,
    effect: { type: 'productionMultiplier', value: 1.5 },
    unlock: { type: 'totalProduced', value: 6_000_000 },
    icon: 'seal',
  },
  {
    id: 'dwarven_grip',
    name: 'Dwarven Grip',
    description: 'A handle wrapped the way the mountain folk do it.',
    cost: 60_000_000,
    effect: { type: 'clickMultiplier', value: 3 },
    unlock: { type: 'totalProduced', value: 120_000_000 },
    icon: 'steelHammer',
  },
  {
    id: 'imperial_contract',
    name: 'Imperial Contract',
    description: 'Every army of the empire marches on your iron.',
    cost: 40_000_000,
    effect: { type: 'productionMultiplier', value: 1.5 },
    unlock: { type: 'totalProduced', value: 80_000_000 },
    icon: 'seal',
  },
  {
    id: 'merchant_guild',
    name: 'Merchant Guild',
    description: 'Caravans carry your iron to every corner of the map.',
    cost: 90_000_000,
    effect: { type: 'productionMultiplier', value: 1.5 },
    unlock: { type: 'totalProduced', value: 250_000_000 },
    icon: 'scroll',
  },
  {
    id: 'titan_resonance',
    name: 'Titan Resonance',
    description: 'Your hammer rings like a mountain splitting.',
    cost: 150_000_000,
    effect: { type: 'clickProductionShare', value: 0.01 },
    unlock: { type: 'totalProduced', value: 400_000_000 },
    icon: 'resonanceMolten',
  },
  {
    id: 'dragon_pact',
    name: 'Dragon Pact',
    description: 'The dragons stop raiding your caravans and start guarding them.',
    cost: 300_000_000,
    effect: { type: 'productionMultiplier', value: 1.5 },
    unlock: { type: 'totalProduced', value: 1_000_000_000 },
    icon: 'medal',
  },
  {
    id: 'titans_oath',
    name: "Titans' Oath",
    description: 'The titans swear to strike for you until the mountains wear down.',
    cost: 1_500_000_000,
    effect: { type: 'productionMultiplier', value: 1.5 },
    unlock: { type: 'totalProduced', value: 4_000_000_000 },
    icon: 'medal',
  },
  {
    id: 'starmetal_hammer',
    name: 'Starmetal Hammer',
    description: 'Forged from the first star you ever caught.',
    cost: 4_000_000_000,
    effect: { type: 'clickMultiplier', value: 3 },
    unlock: { type: 'totalProduced', value: 8_000_000_000 },
    icon: 'doubleHammer',
  },
  {
    id: 'celestial_mandate',
    name: 'Celestial Mandate',
    description: 'Even the heavens order their iron from you.',
    cost: 10_000_000_000,
    effect: { type: 'productionMultiplier', value: 1.5 },
    unlock: { type: 'totalProduced', value: 20_000_000_000 },
    icon: 'seal',
  },
]

// ---------------------------------------------------------------------------
// Worker upgrades (shown under each worker card)
// ---------------------------------------------------------------------------

/**
 * What a worker upgrade does. Not always ×2, like the hero upgrades in Clicker Heroes:
 * later tiers hit harder, and some reach beyond the worker itself, which is what makes
 * pushing a cheap worker to 150 or 200 worth it.
 */
type TierEffect =
  | { own: number } // this worker ×N (Strikers: their strike bonus ×N)
  | { all: number } // all production ×N
  | { click: number } // click upgrades: base strike ×N
  | { share: number } // each strike also yields this share of production
  | { material: number } // this worker's material ×N

type TierText = [id: string, name: string, description: string, effect: TierEffect]
type SixTiers = [TierText, TierText, TierText, TierText, TierText, TierText]

// Six per worker, one for each tier of BALANCE.producerUpgrades (5, 25, 50, 100, 150, 200 owned).
// Ids of the first four tiers are kept from 0.2 so saves still recognise them.
const PRODUCER_UPGRADE_DATA: Record<string, SixTiers> = {
  striker: [
    ['striker_sledges', 'Heavier Sledges', 'Twice the iron in every swing.', { own: 2 }],
    ['striker_rhythm', 'Call and Response', 'You tap, the striker lands. Every time.', { own: 2 }],
    ['striker_shoulders', 'Iron Shoulders', 'Years at the sledge build arms like cables.', { own: 3 }],
    ['striker_thunder', 'Thunder Crew', 'A hundred sledges falling as one shake the whole forge.', { share: 0.01 }],
    ['striker_masters', 'Sledge Masters', 'They could split the anvil if they wanted to.', { own: 5 }],
    ['striker_legion', 'Legion of the Sledge', 'The ground shakes when you raise your hammer.', { click: 2 }],
  ],
  apprentice: [
    ['eager_apprentices', 'Eager Apprentices', 'Fresh bread at noon works wonders.', { own: 2 }],
    ['apprentice_aprons', 'Proper Aprons', 'Fewer burns, fewer breaks.', { own: 2 }],
    ['apprentice_papers', 'Journeyman Papers', 'Promise them a title and they work twice as hard.', { own: 3 }],
    ['apprentice_school', 'Guild Schooling', 'They pass on what you taught them to every worker in the forge.', { all: 1.1 }],
    ['apprentice_masters', 'Apprentices No More', 'Your first apprentices run their own forges now, and send you their best.', { all: 1.2 }],
    ['apprentice_legacy', 'A Living Legacy', 'Every smith in the realm learned from someone you trained.', { all: 1.5 }],
  ],
  blacksmith: [
    ['quality_tools', 'Quality Tools', "Tongs that grip and hammers that don't wobble.", { own: 2 }],
    ['blacksmith_anvils', 'Shared Anvils', 'Two smiths, one anvil, no waiting.', { own: 2 }],
    ['blacksmith_marks', "Smith's Marks", 'Every smith signs their work and takes pride in it.', { own: 3 }],
    ['blacksmith_lineage', 'Forge-Born', 'Smiths whose parents were smiths, and theirs before.', { own: 4 }],
    ['blacksmith_guild', "Smiths' Guild Hall", 'Every smith shares their tricks with the rest of the forge.', { all: 1.1 }],
    ['blacksmith_rhythm', 'Hammer Song', 'The whole street strikes in time with you.', { click: 1.5 }],
  ],
  improved_furnace: [
    ['optimized_combustion', 'Optimized Combustion', 'Better airflow, hotter fire, less wasted fuel.', { own: 2 }],
    ['furnace_firebrick', 'Firebrick Lining', 'Holds the heat through the night.', { own: 2 }],
    ['furnace_chimneys', 'Copper Flux', 'A pinch of flux and the copper runs freely.', { material: 3 }],
    ['furnace_blast', 'Blast Furnaces', 'Water-driven bellows that never stop breathing.', { own: 4 }],
    ['furnace_heat', 'Endless Heat', 'Your furnaces keep the whole forge warm.', { all: 1.1 }],
    ['furnace_veins', 'Copper Veins', 'The furnaces pull copper out of stones that held none.', { material: 5 }],
  ],
  mechanical_hammer: [
    ['twin_pistons', 'Twin Pistons', 'Two hammers on a single waterwheel.', { own: 2 }],
    ['hammer_cams', 'Oiled Cams', 'Smoother wheels, faster blows.', { own: 2 }],
    ['hammer_wheels', 'Bigger Waterwheels', 'Wider paddles, heavier heads.', { own: 3 }],
    ['hammer_governors', 'Clockwork Governors', 'Every hammer keeps perfect time, and so do you.', { click: 1.5 }],
    ['hammer_steam', 'Steam Hammers', 'Water was never this strong.', { own: 5 }],
    ['hammer_perpetual', 'Perpetual Motion', 'They never stop, and neither does the forge.', { all: 1.15 }],
  ],
  industrial_workshop: [
    ['production_line', 'Production Line', 'Every anvil hands the work to the next.', { own: 2 }],
    ['workshop_shifts', 'Night Shifts', 'The anvils never cool.', { own: 2 }],
    ['workshop_cranes', 'Crucible Steel', 'Sealed crucibles turn iron into steel in half the time.', { material: 3 }],
    ['workshop_district', 'Foundry District', 'Workshops so close together they share a roof.', { own: 4 }],
    ['workshop_standards', 'Shared Standards', 'Every part fits every forge.', { all: 1.1 }],
    ['workshop_empire', 'Industrial Empire', 'Smokestacks as far as the eye can see.', { own: 10 }],
  ],
  master_blacksmith: [
    ['renowned_masters', 'Renowned Masters', 'Smiths travel from far away to learn from them.', { own: 2 }],
    ['master_quench', 'Secret Quenches', "Oil, brine and something they won't name.", { own: 2 }],
    ['master_patterns', "Gilders' Secrets", 'Gold leaf as thin as breath, and twice as much of it.', { material: 3 }],
    ['master_council', "Grandmasters' Council", 'They watch you strike and correct your grip.', { share: 0.01 }],
    ['master_legends', 'Living Legends', 'Songs are written about their blades.', { own: 5 }],
    ['master_hall', 'Hall of Masters', 'The finest smiths of the realm, under one roof.', { all: 1.2 }],
  ],
  forge_golem: [
    ['incandescent_core', 'Incandescent Core', 'A hotter heart for every golem.', { own: 2 }],
    ['golem_joints', 'Granite Joints', 'Fewer cracks, longer shifts.', { own: 2 }],
    ['golem_runes', 'Crystal Hearts', 'Their cores grow crystals as they cool.', { material: 3 }],
    ['golem_foundry', 'Golem Foundry', 'Golems that build golems.', { own: 4 }],
    ['golem_legion', 'Golem Legion', 'Stone does not sleep.', { own: 5 }],
    ['golem_colossi', 'Colossi', 'Golems as tall as towers lend a hand everywhere.', { all: 1.2 }],
  ],
  enchanted_forge: [
    ['ancient_magic', 'Ancient Magic', 'Older runes, stronger fire.', { own: 2 }],
    ['enchanted_moon', 'Moonlit Smelting', 'Some runes only wake at night.', { own: 3 }],
    ['enchanted_salamanders', 'Bound Salamanders', 'Fire spirits keep the hearth at the perfect heat.', { own: 3 }],
    ['enchanted_ward', "Archmage's Ward", 'The whole forge glows with their runes.', { all: 1.1 }],
    ['enchanted_runes', 'Living Runes', 'The runes rewrite themselves to burn hotter.', { own: 5 }],
    ['enchanted_overflow', 'Arcane Overflow', 'More magic than a forge was ever meant to hold.', { own: 10 }],
  ],
  dwarven_foundry: [
    ['dwarven_veins', 'Deep Veins', 'The ore comes straight up from the roots of the mountain.', { own: 2 }],
    ['dwarven_hammers', 'Ancestor Hammers', 'Every hammer remembers its first owner.', { own: 2 }],
    ['dwarven_runes', 'Mithril Seams', 'The dwarves know where the silver-steel sleeps.', { material: 3 }],
    ['dwarven_king', "Mountain King's Favor", 'The whole hold works for you now.', { own: 4 }],
    ['dwarven_alliance', 'Alliance of Holds', 'Seven mountains, one forge.', { all: 1.1 }],
    ['dwarven_deep', 'The Deepest Forge', 'Where the mountain itself is molten.', { own: 10 }],
  ],
  volcanic_forge: [
    ['volcanic_channels', 'Lava Channels', 'Molten rock runs straight to the moulds.', { own: 2 }],
    ['volcanic_obsidian', 'Obsidian Moulds', 'They never crack, however hot the pour.', { own: 3 }],
    ['volcanic_pumps', 'Magma Pumps', 'Draw the fire up from deeper still.', { own: 3 }],
    ['volcanic_heart', 'Heart of the Mountain', "You tapped the volcano's core.", { own: 4 }],
    ['volcanic_eruption', 'Tamed Eruptions', 'Every eruption fills a thousand moulds.', { all: 1.1 }],
    ['volcanic_ring', 'Ring of Fire', 'Every volcano on the map answers to you.', { own: 10 }],
  ],
  titan_anvil: [
    ['titan_chains', 'Longer Chains', 'A titan with room to swing strikes harder.', { own: 2 }],
    ['titan_hammers', 'Titan Hammers', 'Each head weighs as much as a house.', { own: 2 }],
    ['titan_quake', 'Adamant Blows', 'Only a titan can dent adamantite. Now they shape it.', { material: 3 }],
    ['titan_lineage', 'Titan Lineage', 'Their children took up the hammer too.', { own: 4 }],
    ['titan_unchained', 'Unchained', 'Free titans work harder than chained ones.', { own: 5 }],
    ['titan_pantheon', 'Pantheon of Smiths', 'The old gods of the forge return to work.', { all: 1.2 }],
  ],
  dragonfire_crucible: [
    ['dragon_treaty', 'Dragon Treaty', 'A larger share of the gold, a hotter breath.', { own: 2 }],
    ['dragon_scales', 'Scale-Lined Crucibles', 'Only dragon scales can hold dragon fire.', { own: 3 }],
    ['dragon_brood', 'Brood Mothers', 'More dragons, more fire.', { own: 3 }],
    ['dragon_elder', 'Elder Wyrm', 'The oldest dragon alive now works your forge.', { own: 4 }],
    ['dragon_hoard', 'Shared Hoard', 'Dragons guard your stock, and add to it.', { all: 1.1 }],
    ['dragon_flight', 'Sky of Wings', 'Every dragon in the world breathes for you.', { own: 10 }],
  ],
  celestial_foundry: [
    ['celestial_nets', 'Star Nets', 'Catch twice as many falling stars.', { own: 2 }],
    ['celestial_comets', 'Comet Hooks', 'Why wait for stars to fall?', { own: 2 }],
    ['celestial_moon', 'Moonlit Harvest', 'Starmetal cools best under a full moon.', { material: 3 }],
    ['celestial_constellation', 'Constellation Forge', 'The sky itself is your workshop.', { own: 4 }],
    ['celestial_sun', 'Sun Forge', 'Why stop at stars?', { own: 5 }],
    ['celestial_heavens', "Heaven's Workshop", 'Gods order their weapons from you now.', { all: 1.25 }],
  ],
  phoenix_hearth: [
    ['phoenix_kindling', 'Ash Kindling', 'Yesterday\'s ashes light today\'s fire.', { own: 2 }],
    ['phoenix_plumage', 'Burning Plumage', 'Every feather is a flame.', { own: 2 }],
    ['phoenix_rebirth', 'Endless Rebirth', 'It never goes out for long.', { own: 3 }],
    ['phoenix_song', 'Phoenix Song', 'You strike in time with its song.', { click: 2 }],
    ['phoenix_lineage', 'Line of Flame', 'Each generation burns brighter than the last.', { all: 1.3 }],
    ['phoenix_eternal', 'Eternal Hearth', 'A fire older than the forge, and younger every day.', { own: 10 }],
  ],
}

type UpgradeRule = { tiers: readonly { owned: number; costMultiple: number }[] }

function tierEffect(producer: ProducerDef, effect: TierEffect): UpgradeEffect {
  if ('own' in effect) return { type: 'producerMultiplier', producerId: producer.id, value: effect.own }
  if ('all' in effect) return { type: 'productionMultiplier', value: effect.all }
  if ('click' in effect) return { type: 'clickMultiplier', value: effect.click }
  if ('share' in effect) return { type: 'clickProductionShare', value: effect.share }
  const material = producer.byproduct?.material
  if (!material) throw new Error(`${producer.id} has a material upgrade but makes no material`)
  return { type: 'materialMultiplier', material, value: effect.material }
}

/** The worker upgrades for a list of workers (exported for the balance simulator). */
export function makeProducerUpgrades(
  producers: readonly ProducerDef[],
  rule: UpgradeRule = BALANCE.producerUpgrades,
): UpgradeDef[] {
  return producers.flatMap((producer) => {
    const tiers = PRODUCER_UPGRADE_DATA[producer.id]
    if (!tiers) return []
    return rule.tiers.map((tier, index) => {
      const [id, name, description, effect] = tiers[index]
      return {
        id,
        name,
        description,
        cost: producer.baseCost * tier.costMultiple,
        effect: tierEffect(producer, effect),
        unlock: { type: 'producerOwned', producerId: producer.id, value: tier.owned },
        icon: producer.icon,
      } satisfies UpgradeDef
    })
  })
}

/** Upgrades of the bottom strip (everything that is not tied to one worker). */
export const GLOBAL_UPGRADES: readonly UpgradeDef[] = [...BRIEF_UPGRADES, ...RESONANCE_UPGRADES, ...LATE_UPGRADES]

export const PRODUCER_UPGRADES: readonly UpgradeDef[] = makeProducerUpgrades(PRODUCERS)

export const UPGRADES: readonly UpgradeDef[] = [...GLOBAL_UPGRADES, ...PRODUCER_UPGRADES]

export const UPGRADE_MAP: Readonly<Record<string, UpgradeDef>> = Object.fromEntries(
  UPGRADES.map((u) => [u.id, u]),
)

/** The four upgrades of one worker, in tier order. */
export const UPGRADES_BY_PRODUCER: Readonly<Record<string, readonly UpgradeDef[]>> = Object.fromEntries(
  PRODUCERS.map((p) => [
    p.id,
    PRODUCER_UPGRADES.filter((u) => u.unlock.type === 'producerOwned' && u.unlock.producerId === p.id),
  ]),
)

/** Worker upgrades are the ones unlocked by owning a number of a worker. */
export function isWorkerUpgrade(def: UpgradeDef): boolean {
  return def.unlock.type === 'producerOwned'
}
