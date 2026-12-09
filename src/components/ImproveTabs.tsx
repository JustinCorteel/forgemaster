import { L } from '../i18n'
import type { ImproveTab, ImproveTabInfo } from './sections'

export interface ImproveNav {
  tabs: ImproveTabInfo[]
  current: ImproveTab
  onPick: (id: ImproveTab) => void
}

/**
 * The top of the Upgrades section on a phone (v0.8.6): Forge | Tools | Anvil. It stays at the top
 * while the list scrolls, and lights a dot where something can be bought. Hidden on wider screens,
 * where each of these has its own place.
 */
export function ImproveTabs({ tabs, current, onPick }: ImproveNav) {
  // v0.9: while the forge's upgrades are the only part open, there is nothing to pick.
  if (tabs.length < 2) return null
  return (
    <div className="improve-tabs" role="tablist" aria-label={L('Upgrades', 'Améliorations')}>
      {tabs.map((t) => {
        const on = t.id === current
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={on}
            className={`improve-tabs__tab${on ? ' improve-tabs__tab--on' : ''}`}
            onClick={() => onPick(t.id)}
            data-testid={`improve-${t.id}`}
          >
            {t.label}
            {t.ready && !on && <span className="improve-tabs__dot" title={t.hint} aria-label={t.hint} />}
          </button>
        )
      })}
    </div>
  )
}
