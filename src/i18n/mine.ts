import type { MineGearDef, MineGearId, MineLayerDef, MineLayerId } from '../data/mine'
import { frTypo, getLang, L } from '.'

// v0.12: grandfather's mine, in both languages.

interface LayerWords {
  name: string
  ore: string
  description: string
  /** "of the Iron Seam": "du Filon de fer", for sentences about its gallery. */
  of: string
  /** The toast when it is reached. */
  reached: string
}

const FR_LAYERS: Record<MineLayerId, LayerWords> = {
  raw_iron: {
    name: 'Filon de fer',
    ore: 'Fer brut',
    description: 'Du vrai fer, pas de la ferraille. Vos artisans (Apprentis, Forgerons, Fourneaux) le travaillent moitié mieux.',
    of: 'du Filon de fer',
    reached: 'Filon de fer atteint',
  },
  copper: {
    name: 'Veine de cuivre',
    ore: 'Minerai de cuivre',
    description: 'Une roche striée de vert. Vos fourneaux la fondent en cuivre.',
    of: 'de la Veine de cuivre',
    reached: 'Veine de cuivre atteinte',
  },
  quality_iron: {
    name: 'Fer profond',
    ore: 'Fer de qualité',
    description: 'Le fer dont votre grand-père était fier. Vos machines en ont besoin pour tourner à plein, et les ateliers en font de l’acier.',
    of: 'du Fer profond',
    reached: 'Fer profond atteint',
  },
}

export function tMineLayer(def: MineLayerDef): LayerWords {
  if (getLang() === 'fr') {
    const fr = FR_LAYERS[def.id]
    return {
      name: frTypo(fr.name),
      ore: frTypo(fr.ore),
      description: frTypo(fr.description),
      of: frTypo(fr.of),
      reached: frTypo(fr.reached),
    }
  }
  return { name: def.name, ore: def.ore, description: def.description, of: `the ${def.name}`, reached: `${def.name} reached` }
}

const FR_GEAR: Record<MineGearId, { name: string; description: string }> = {
  pickaxes: {
    name: 'Pioches forgées',
    description: 'Des pioches de votre propre forge : les mineurs extraient et creusent deux fois plus vite par niveau.',
  },
  props: {
    name: 'Étais de bois',
    description: 'Des galeries étayées : les éboulements sont deux fois plus rares par niveau, et laissent plus de temps pour étayer.',
  },
  cable: {
    name: 'Câble d’acier',
    description: 'Un câble d’acier pour le monte-charge : il emporte deux fois plus par niveau.',
  },
}

export function tMineGear(def: MineGearDef): { name: string; description: string } {
  if (getLang() === 'fr') return { name: frTypo(FR_GEAR[def.id].name), description: frTypo(FR_GEAR[def.id].description) }
  return { name: def.name, description: def.description }
}

/** Words used across the mine's screens. */
export const MINE_WORDS = {
  mine: () => L('Mine', 'Mine'),
  forge: () => L('Forge', 'Forge'),
  title: () => L('Grandfather’s mine', 'La mine de grand-père'),
  galleries: () => L('Galleries', 'Galeries'),
  lift: () => L('Lift', 'Monte-charge'),
  gear: () => L('Gear', 'Équipement'),
  miners: (n: number) => L(n === 1 ? '1 miner' : `${n} miners`, n <= 1 ? `${n} mineur` : `${n} mineurs`),
  hire: () => L('Hire', 'Embaucher'),
  rockFace: () => L('Rock face', 'Paroi'),
}
