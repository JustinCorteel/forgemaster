import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import { GLOBAL_UPGRADES } from '../data/upgrades'
import { L } from '../i18n'
import { tUpgrade } from '../i18n/data'
import { canAfford } from '../systems/economy'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import { describeEffect, describeReveal, getUpgradeShelf } from '../systems/upgrades'
import type { UpgradeDef } from '../types/game'
import { formatCompact, formatNumber } from '../utils/format'
import { Icon, UiGlyph } from './Icon'
import { ImproveTabs, type ImproveNav } from './ImproveTabs'
import { afterPaint, byTestId, dip, stamp } from './juice'
import { GainTag } from './GainTag'
import { HammerPanel } from './HammerPanel'
import { isHammerReady, type UpgradesPart } from './sections'
import { isSectionOpen } from '../systems/guide'
import { gainOfUpgrade, type Gain } from '../systems/preview'
import { confirmPurchase } from '../hooks/purchaseConfirm'
import { costIngots, PURCHASE_VERBS } from '../i18n/purchase'

export function UpgradePanel({
  snapshot,
  engine,
  part = 'forge',
  onPart,
  improve,
}: {
  snapshot: GameSnapshot
  engine: GameEngine
  /** v0.9.1: the forge's upgrades or the hammer. */
  part?: UpgradesPart
  onPart?: (part: UpgradesPart) => void
  /** On a phone, the top of Upgrades (v0.8.6). */
  improve?: ImproveNav | null
}) {
  const { state } = snapshot
  const hammerOpen = isSectionOpen(state, 'hammer')
  const shelf = getUpgradeShelf(state)
  const buy = (id: string) => {
    const entry = GLOBAL_UPGRADES.find((u) => u.id === id)
    if (!entry) return
    const def = tUpgrade(entry)
    // v0.10.2: asks first (Workers aside, every purchase does).
    confirmPurchase(
      {
        name: def.name,
        detail: describeEffect(def.effect),
        gain: gainOfUpgrade(state, id),
        costs: [costIngots(def.cost)],
        verb: PURCHASE_VERBS.buy(),
      },
      () => {
        if (!engine.buyUpgrade(id)) return
        sound.chime(true)
        haptics.play('buy')
        afterPaint(() => {
          stamp(byTestId(`upgrade-${id}`))
          dip(byTestId('ingots'))
        })
      },
    )
  }
  return (
    <section className="panel upgrades" aria-labelledby="upgrades-title" data-view="upgrades">
      {improve && <ImproveTabs {...improve} />}
      <div className="panel__head">
        <h2 className="panel__title" id="upgrades-title">
          {L('Upgrades', 'Améliorations')}
        </h2>
        {/* v0.9.1, wide screens: the forge's upgrades or the hammer (a phone has the tabs above). */}
        {hammerOpen && onPart && (
          <div className="upgrades__parts" role="tablist" aria-label={L('Upgrades', 'Améliorations')}>
            {(['forge', 'hammer'] as const).map((id) => {
              const on = part === id
              const ready = id === 'forge' ? shelf.available.some((def) => canAfford(state.ingots, def.cost)) : isHammerReady(state)
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  className={`upgrades__part${on ? ' upgrades__part--on' : ''}`}
                  onClick={() => onPart(id)}
                  data-testid={`upgrades-part-${id}`}
                >
                  {id === 'forge' ? L('Forge', 'Forge') : L('Hammer', 'Marteau')}
                  {ready && !on && <span className="upgrades__dot" aria-hidden="true" />}
                </button>
              )
            })}
          </div>
        )}
        {part === 'forge' && (
          <span className="panel__count">
            {L(
              `${shelf.purchased.length} of ${GLOBAL_UPGRADES.length} owned`,
              `${shelf.purchased.length} sur ${GLOBAL_UPGRADES.length} achetées`,
            )}
          </span>
        )}
      </div>
      {part === 'hammer' ? (
        <HammerPanel snapshot={snapshot} engine={engine} />
      ) : (
        <ul className="upgrade-row">
          {shelf.available.map((def) => (
            <UpgradeTile
              key={def.id}
              def={def}
              status={canAfford(state.ingots, def.cost) ? 'affordable' : 'available'}
              gain={gainOfUpgrade(state, def.id)}
              onBuy={buy}
            />
          ))}
          {shelf.next && (
            <li className="upgrade upgrade--next">
              <span className="slot slot--empty">
                <Icon id="lock" size={30} />
              </span>
              <div className="upgrade__body">
                <h3 className="upgrade__name">
                  {shelf.available.length + shelf.purchased.length === 0
                    ? L('First upgrade', 'Première amélioration')
                    : L('Next upgrade', 'Prochaine amélioration')}
                </h3>
                <p className="upgrade__desc" data-testid="next-upgrade-hint">
                  {describeReveal(shelf.next.unlock, state)}
                </p>
              </div>
            </li>
          )}
          {shelf.purchased.map((def) => (
            <UpgradeTile key={def.id} def={def} status="owned" gain={null} onBuy={buy} />
          ))}
        </ul>
      )}
    </section>
  )
}

function UpgradeTile({
  def: entry,
  status,
  gain,
  onBuy,
}: {
  def: UpgradeDef
  status: 'affordable' | 'available' | 'owned'
  /** v0.9: what it would add now. */
  gain: Gain | null
  onBuy: (id: string) => void
}) {
  const def = tUpgrade(entry)
  return (
    <li className={`upgrade upgrade--${status}`} data-testid={`upgrade-${def.id}`}>
      <span className="slot">
        <Icon id={def.icon} size={40} />
      </span>
      <div className="upgrade__body">
        <h3 className="upgrade__name">{def.name}</h3>
        <p className="upgrade__effect">{describeEffect(def.effect)}</p>
        {gain && <GainTag gain={gain} testId={`gain-upgrade-${def.id}`} />}
        <p className="upgrade__desc">{def.description}</p>
        {status === 'owned' ? (
          <span className="upgrade__owned">
            <UiGlyph name="check" size={16} /> {L('Owned', 'Achetée')}
          </span>
        ) : (
          <div className="upgrade__buy">
            <span
              className={`price${status === 'affordable' ? '' : ' price--short'}`}
              title={L(`${formatNumber(def.cost)} ingots`, `${formatNumber(def.cost)} lingots`)}
            >
              <Icon id="iron" size={18} />
              {formatCompact(def.cost)}
            </span>
            <button
              type="button"
              className="button button--buy button--small"
              disabled={status !== 'affordable'}
              onClick={() => onBuy(def.id)}
              data-testid={`buy-upgrade-${def.id}`}
            >
              {L('Buy', 'Acheter')}
            </button>
          </div>
        )}
      </div>
    </li>
  )
}
