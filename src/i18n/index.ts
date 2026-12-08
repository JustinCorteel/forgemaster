import { useSyncExternalStore } from 'react'
import { STORAGE_PREFIX } from '../config'

// v0.8.5: the game in English or French. English stays the default; the choice is kept on the
// device (not in the save), like the sound settings.
//
// Text is written in both languages where it is used: `L('Deliver', 'Livrer')`. Game data (workers,
// upgrades, relics…) keeps its English text in src/data and its French in src/i18n/fr.ts, keyed by
// id; `loc(def, table)` gives the entry in the current language. tests/i18n.test.ts checks that
// every entry has its French.

export type Lang = 'en' | 'fr'

export const LANG_KEY = `${STORAGE_PREFIX}.lang`

function readStored(): Lang {
  try {
    return globalThis.localStorage?.getItem(LANG_KEY) === 'fr' ? 'fr' : 'en'
  } catch {
    return 'en'
  }
}

let current: Lang = readStored()
if (typeof document !== 'undefined') document.documentElement.lang = current
const listeners = new Set<() => void>()

export function getLang(): Lang {
  return current
}

export function setLang(lang: Lang): void {
  if (lang === current) return
  current = lang
  try {
    globalThis.localStorage?.setItem(LANG_KEY, lang)
  } catch {
    // Private mode or storage full: the choice lasts until the page is closed.
  }
  if (typeof document !== 'undefined') document.documentElement.lang = lang
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The current language; the component renders again when it changes. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, () => 'en' as Lang)
}

const typoCache = new Map<string, string>()

/**
 * French typography: a narrow no-break space before ; ! ? % and inside « », a no-break space before
 * a colon, so they never start a line. French text is written with plain spaces.
 */
export function frTypo(text: string): string {
  const hit = typoCache.get(text)
  if (hit !== undefined) return hit
  const out = text
    .replace(/ ([;!?%])/g, '\u202f$1')
    .replace(/ :/g, '\u00a0:')
    .replace(/« /g, '«\u202f')
    .replace(/ »/g, '\u202f»')
  if (typoCache.size < 5000) typoCache.set(text, out)
  return out
}

/** The text in the current language. */
export function L(en: string, fr: string): string {
  return current === 'fr' ? frTypo(fr) : en
}

/** A data entry in the current language: in French, its fields from the French table laid over it. */
export function loc<T extends object>(def: T, fr: Partial<T> | undefined): T {
  if (current !== 'fr' || !fr) return def
  const out: Record<string, unknown> = { ...(def as Record<string, unknown>) }
  for (const [key, value] of Object.entries(fr)) out[key] = typeof value === 'string' ? frTypo(value) : value
  return out as T
}

/** French plural of a noun after a count: 1 lingot, 2 lingots (0 and 1 take the singular). */
export function plural(n: number, one: string, many: string): string {
  return Math.abs(n) < 2 ? one : many
}
