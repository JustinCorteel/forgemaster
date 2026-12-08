import { L } from '../i18n'
import { canAfford } from '../systems/economy'
import type { GameSnapshot } from '../systems/engine'
import { getUpgradeShelf } from '../systems/upgrades'
import { Icon } from './Icon'
import { getSideTabs, shownSideTab, type PhoneNavId, type PhoneView, type SideTab } from './sections'

const ICONS: Record<PhoneNavId, string> = {
  workers: 'apprentice',
  upgrades: 'doubleHammer',
  armory: 'sword',
  tools: 'coinMold',
  anvil: 'anvil',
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
 */
export function PhoneNav({ snapshot, tab, view, onPick }: Props) {
  const { state } = snapshot
  const sideTabs = getSideTabs(snapshot)
  const side = shownSideTab(tab, sideTabs)
  const upgradesReady = getUpgradeShelf(state).available.some((def) => canAfford(state.ingots, def.cost))

  const items: { id: PhoneNavId; label: string; ready: boolean; hint: string }[] = [
    sideTabs[0],
    {
      id: 'upgrades',
      // A short word: the bar has seven buttons on a phone.
      label: L('Upgrades', 'Amélios'),
      ready: upgradesReady,
      hint: L('You can afford an upgrade', 'Vous pouvez payer une amélioration'),
    },
    ...sideTabs.slice(1),
    { id: 'stock', label: L('Stock', 'Stock'), ready: false, hint: '' },
  ]
  const current: PhoneNavId = view === 'side' ? side : view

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
