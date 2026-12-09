import { L } from '../i18n'
import type { GameSnapshot } from '../systems/engine'
import { Icon } from './Icon'
import { getImproveTabs, getSideTabs, phoneNavShown, shownSideTab, type PhoneNavId, type PhoneView, type SideTab } from './sections'

const ICONS: Record<PhoneNavId, string> = {
  workers: 'apprentice',
  improve: 'doubleHammer',
  armory: 'sword',
  legacy: 'ember',
  stock: 'medal',
}

interface Props {
  snapshot: GameSnapshot
  tab: SideTab
  view: PhoneView
  onPick: (id: PhoneNavId) => void
}

/**
 * The bar along the bottom of a phone held upright. The forge stays on screen above; this picks
 * what shows between the two. Hidden on wider screens, where every panel already has its place.
 * v0.8.6: five buttons at most (four before the Legacy); Upgrades holds the forge's upgrades, the
 * tools and the anvil, picked at the top of the section (ImproveTabs).
 */
export function PhoneNav({ snapshot, tab, view, onPick }: Props) {
  const sideTabs = getSideTabs(snapshot)
  const side = shownSideTab(tab, sideTabs)
  const improve = getImproveTabs(snapshot, sideTabs)
  const info = (id: SideTab) => sideTabs.find((t) => t.id === id)

  const items: { id: PhoneNavId; label: string; ready: boolean; hint: string }[] = [
    { id: 'workers', label: info('workers')?.label ?? '', ready: info('workers')?.ready ?? false, hint: info('workers')?.hint ?? '' },
    {
      id: 'improve',
      label: L('Upgrades', 'Améliorations'),
      ready: improve.some((t) => t.ready),
      hint: L('Something to upgrade', 'Quelque chose à améliorer'),
    },
    { id: 'armory', label: info('armory')?.label ?? '', ready: info('armory')?.ready ?? false, hint: info('armory')?.hint ?? '' },
  ]
  const legacy = info('legacy')
  if (legacy) items.push({ id: 'legacy', label: legacy.label, ready: legacy.ready, hint: legacy.hint })
  items.push({ id: 'stock', label: L('Stock', 'Stock'), ready: false, hint: '' })
  const current = phoneNavShown(view, side)

  return (
    <nav className="phone-nav" aria-label={L('Forge sections', 'Sections de la forge')}>
      {items.map((item) => {
        const on = item.id === current
        return (
          <button
            key={item.id}
            type="button"
            className={`phone-nav__item phone-nav__item--${item.id}${on ? ' phone-nav__item--on' : ''}`}
            aria-pressed={on}
            onClick={() => onPick(item.id)}
            data-testid={`nav-${item.id}`}
          >
            <span className="phone-nav__icon">
              <Icon id={ICONS[item.id]} size={28} />
            </span>
            <span className="phone-nav__label">{item.label}</span>
            {item.ready && !on && <span className="phone-nav__dot" title={item.hint} aria-label={item.hint} />}
            {item.id === 'armory' && snapshot.armory.unlocked && (
              <span className="phone-nav__bar" aria-hidden="true">
                <span style={{ width: `${snapshot.armory.progress * 100}%` }} />
              </span>
            )}
          </button>
        )
      })}
    </nav>
  )
}
