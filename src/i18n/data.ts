import type { AnvilFormDef } from '../data/anvil'
import type { RuneDef } from '../data/hammer'
import { EVENT_LIST } from '../data/events'
import { SCROLLS } from '../data/merchant'
import type { LegendDef } from '../data/legends'
import type { PatchNote } from '../data/patchNotes'
import type {
  AchievementDef,
  EventDef,
  GuildUpgradeDef,
  MasterDef,
  MilestoneDef,
  ProducerDef,
  RelicDef,
  ScrollDef,
  ToolDef,
  UpgradeDef,
} from '../types/game'
import {
  FR_ACHIEVEMENTS,
  FR_ANVIL_FORMS,
  FR_CLIENTS,
  FR_COMBO_TIERS,
  FR_EVENTS,
  FR_GUILD,
  FR_ITEMS,
  FR_JACKPOTS,
  FR_LEGENDS,
  FR_MASTERS,
  FR_MATERIALS,
  FR_PATCH_NOTES,
  FR_PRODUCERS,
  FR_RARITIES,
  FR_RELICS,
  FR_SCROLLS,
  FR_TOOLS,
  FR_UPGRADES,
  FR_RUNES,
} from './fr'
import { frTypo, getLang, loc } from '.'

// Game data in the current language (v0.8.5): each takes the English entry and gives it back in
// French when the game is in French.

const fr = () => getLang() === 'fr'

export function tProducer(def: ProducerDef): ProducerDef {
  return loc(def, FR_PRODUCERS[def.id])
}

/** "Apprentices", "Apprentis". */
export function tProducerPlural(def: ProducerDef): string {
  if (fr() && FR_PRODUCERS[def.id]) return frTypo(FR_PRODUCERS[def.id].plural)
  return def.plural ?? `${def.name}s`
}

export function tUpgrade(def: UpgradeDef): UpgradeDef {
  const t = FR_UPGRADES[def.id]
  return t ? loc(def, { name: t[0], description: t[1] }) : def
}

export function tTool(def: ToolDef): ToolDef {
  const t = FR_TOOLS[def.id]
  if (!fr() || !t) return def
  return {
    ...def,
    name: frTypo(t.name),
    role: frTypo(t.role),
    levels: def.levels.map((level, i) =>
      t.levels[i] ? { ...level, name: frTypo(t.levels[i][0]), description: frTypo(t.levels[i][1]) } : level,
    ),
  }
}

export function tAchievement(def: AchievementDef): AchievementDef {
  const t = FR_ACHIEVEMENTS[def.id]
  return t ? loc(def, { name: t[0], description: t[1] }) : def
}

export function tEvent(def: EventDef): EventDef {
  const t = FR_EVENTS[def.kind]
  return t ? loc(def, { name: t[0], description: t[1] }) : def
}

/** "Golden Spark", "Étoile filante". */
export function tJackpot(kind: 'spark' | 'starfall', english: string): string {
  return fr() ? FR_JACKPOTS[kind] : english
}

/** "Hot iron", "Fer chaud". */
export function tComboTier(english: string): string {
  return fr() ? (FR_COMBO_TIERS[english] ?? english) : english
}

export function tMaterial(def: MilestoneDef): MilestoneDef {
  const t = FR_MATERIALS[def.id]
  return t ? loc(def, { resource: t.resource, description: t.description }) : def
}

/** The notice when a material is found: "Copper discovered", "Adamantite découverte". */
export function tMaterialFound(def: MilestoneDef): string {
  return fr() && FR_MATERIALS[def.id] ? FR_MATERIALS[def.id].found : `${def.resource} discovered`
}

/** A customer's name: "Knight", "Chevalier". */
export function tClient(id: string, english: string): string {
  return fr() ? (FR_CLIENTS[id] ?? english) : english
}

/** An ordered item, by the English name orders keep: "Kite Shield", "Bouclier normand". */
export function tItem(english: string): string {
  return fr() ? (FR_ITEMS[english] ?? english) : english
}

/** An order's rarity on its own: "Legendary", "Légendaire". */
export function tRarity(id: string, english: string): string {
  return fr() ? (FR_RARITIES[id]?.badge ?? english) : english
}

/** An item with its rarity: "Legendary Kite Shield", "Bouclier normand légendaire". */
export function tRareItem(rarityId: string, rarityEnglish: string, itemEnglish: string): string {
  if (!fr()) return `${rarityEnglish} ${itemEnglish}`
  return `${tItem(itemEnglish)} ${FR_RARITIES[rarityId]?.adjective ?? rarityEnglish.toLowerCase()}`
}

export function tLegend(def: LegendDef): LegendDef {
  return loc(def, FR_LEGENDS[def.id])
}

export function tRelic(def: RelicDef): RelicDef {
  return loc(def, FR_RELICS[def.id])
}

export function tMaster(def: MasterDef): MasterDef {
  return loc(def, FR_MASTERS[def.id])
}

export function tAnvilForm(def: AnvilFormDef): AnvilFormDef {
  const t = FR_ANVIL_FORMS[def.id]
  return t ? loc(def, { name: t.name, description: t.description }) : def
}

/** A form's short name for the forms grid: "Copper-Banded", "Cuivre". */
export function tAnvilFormShort(def: AnvilFormDef): string {
  return fr() && FR_ANVIL_FORMS[def.id] ? FR_ANVIL_FORMS[def.id].short : def.name.replace(' Anvil', '')
}

export function tGuild(def: GuildUpgradeDef): GuildUpgradeDef {
  return loc(def, FR_GUILD[def.id])
}

export function tScroll(def: ScrollDef): ScrollDef {
  const name = FR_SCROLLS[def.id]
  return name ? loc(def, { name }) : def
}

export function tPatchNote(note: PatchNote): PatchNote {
  const t = FR_PATCH_NOTES[note.version]
  if (!fr() || !t) return note
  return { ...note, title: frTypo(t.title), changes: t.changes.map(frTypo) }
}

/**
 * A running effect's name (they keep the English name of what started them): "Hammer of Destiny",
 * "Marteau du destin"; the crystal's song too.
 */
const EFFECT_NAMES_FR: Record<string, string> = Object.fromEntries([
  ...EVENT_LIST.map((e) => [e.name, FR_EVENTS[e.kind]?.[0] ?? e.name]),
  ...SCROLLS.map((s) => [s.name, FR_SCROLLS[s.id] ?? s.name]),
  ['Crystal Song', 'Chant du cristal'],
])

export function tEffectName(english: string): string {
  return fr() ? (EFFECT_NAMES_FR[english] ?? english) : english
}

/** v0.9.1: a rune of the hammer, in the language in use. */
export function tRune(def: RuneDef): RuneDef {
  const t = FR_RUNES[def.id]
  if (!fr() || !t) return def
  return { ...def, name: frTypo(t.name), description: frTypo(t.description) }
}
