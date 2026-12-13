import { L } from '../i18n'
import type { GameSnapshot } from '../systems/engine'
import { Icon } from './Icon'
import { getMineTabs, type MineTab } from './mineTabs'
import { isSectionOpen } from '../systems/guide'
import { getPhoneNav, getSideTabs, phoneNavShown, shownSideTab, type PhoneNavId, type PhoneView, type SideTab } from './sections'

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
 * v0.9: only the sections already open, and no bar at all while the workers are the only one.
 */
export function PhoneNav({ snapshot, tab, view, onPick }: Props) {
  const sideTabs = getSideTabs(snapshot)
  const side = shownSideTab(tab, sideTabs)
  const items = getPhoneNav(snapshot, sideTabs)
  // v0.9: a bar with one button has nothing to pick.
  if (items.length < 2) return null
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

/** v0.12: the bottom bar in the mine: its three tabs, then the Legacy (in the forge) and the stock. */
export type MineNavId = MineTab | 'legacy' | 'stock'

const MINE_ICONS: Record<MineNavId, string> = {
  galleries: 'pickaxe',
  lift: 'lift',
  gear: 'minecart',
  legacy: 'ember',
  stock: 'medal',
}

export function MineNav({
  snapshot,
  tab,
  view,
  onPick,
}: {
  snapshot: GameSnapshot
  tab: MineTab
  view: PhoneView
  onPick: (id: MineNavId) => void
}) {
  const items: { id: MineNavId; label: string; ready: boolean; hint: string }[] = [...getMineTabs(snapshot)]
  if (snapshot.legacy.revealed) items.push({ id: 'legacy', label: L('Legacy', 'Héritage'), ready: false, hint: '' })
  if (isSectionOpen(snapshot.state, 'stock') || isSectionOpen(snapshot.state, 'relics')) {
    items.push({ id: 'stock', label: L('Stock', 'Stock'), ready: false, hint: '' })
  }
  const current: MineNavId = view === 'stock' ? 'stock' : tab
  return (
    <nav className="phone-nav" aria-label={L('Mine sections', 'Sections de la mine')}>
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
              <Icon id={MINE_ICONS[item.id]} size={28} />
            </span>
            <span className="phone-nav__label">{item.label}</span>
            {item.ready && !on && <span className="phone-nav__dot" title={item.hint} aria-label={item.hint} />}
          </button>
        )
      })}
    </nav>
  )
}
