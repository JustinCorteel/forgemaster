import { Fragment } from 'react'
import { MILESTONES } from '../data/milestones'
import { isArmoryUnlocked } from '../systems/armory'
import { producerPlural } from '../data/producers'
import { BALANCE } from '../data/balance'
import { MATERIAL_SOURCES } from '../systems/materials'
import { isMilestoneReached } from '../systems/milestones'
import type { GameState } from '../types/game'
import { formatCompact, formatNumber, formatRate } from '../utils/format'
import { Icon } from './Icon'

/**
 * Resources column. Iron is the only spendable resource in 0.1;
 * the other materials are progression milestones unlocked by total production.
 */
export function ResourcePanel({
  state,
  materialRates,
}: {
  state: GameState
  materialRates: Readonly<Record<string, number>>
}) {
  // Discovered materials plus the next one to aim for; the rest stay a surprise.
  const nextIndex = MILESTONES.findIndex((m) => !isMilestoneReached(m, state.totalProduced))
  const hidden = nextIndex < 0 ? 0 : MILESTONES.length - nextIndex - 1
  return (
    <section className="panel resources" aria-labelledby="resources-title">
      <div className="panel__head">
        <h2 className="panel__title" id="resources-title">
          Materials
        </h2>
      </div>
      <ul className="materials">
        {MILESTONES.map((m, index) => {
          if (nextIndex >= 0 && index > nextIndex) return null
          const reached = isMilestoneReached(m, state.totalProduced)
          if (m.functional) {
            return (
              <Fragment key={m.id}>
              <li className="material material--active">
                <span className="slot slot--small">
                  <Icon id={m.icon} size={34} />
                </span>
                <div className="material__body">
                  <span className="material__name">{m.resource} ingots</span>
                  <span className="material__note">Spend them in the workshop</span>
                </div>
                <span className="material__amount">{formatCompact(state.ingots)}</span>
              </li>
              {(isArmoryUnlocked(state.totalProduced) || state.goldCoins > 0) && (
                <li className="material material--active material--coins">
                  <span className="slot slot--small">
                    <Icon id="goldCoin" size={34} />
                  </span>
                  <div className="material__body">
                    <span className="material__name">Gold Coins</span>
                    <span className="material__note">Earned at the armory, spent on tools</span>
                  </div>
                  <span className="material__amount">{formatCompact(state.goldCoins)}</span>
                </li>
              )}
              </Fragment>
            )
          }
          const sources = MATERIAL_SOURCES[m.id]
          if (reached && sources?.length) {
            const rate = materialRates[m.id] ?? 0
            const names = sources.map(producerPlural).join(' and ')
            return (
              <li key={m.id} className="material material--active material--stock" data-testid={`material-${m.id}`}>
                <span className="slot slot--small">
                  <Icon id={m.icon} size={34} />
                </span>
                <div className="material__body">
                  <span className="material__name">{m.resource}</span>
                  <span className="material__note">
                    {rate > 0 ? `+${formatRate(rate)}/s from ${names}` : `Made by ${names}`}
                    {m.id === BALANCE.mint.material && ', minted in Tools'}
                  </span>
                </div>
                <span className="material__amount">{formatCompact(Math.floor((state.materials[m.id] ?? 0) + 1e-9))}</span>
              </li>
            )
          }
          if (reached) {
            return (
              <li key={m.id} className="material material--discovered">
                <span className="slot slot--small">
                  <Icon id={m.icon} size={34} />
                </span>
                <div className="material__body">
                  <span className="material__name">{m.resource}</span>
                  <span className="material__note" title="This material gets a use in a later version.">
                    Discovered, used in a later version
                  </span>
                </div>
              </li>
            )
          }
          const ratio = Math.min(1, state.totalProduced / m.threshold)
          return (
            <li key={m.id} className="material material--locked">
              <span className="slot slot--small">
                <Icon id={m.icon} size={34} />
              </span>
              <div className="material__body">
                <span className="material__name">{m.resource}</span>
                <span className="material__note">At {formatNumber(m.threshold)} ingots produced</span>
                <span className="progress" aria-hidden="true">
                  <span className="progress__fill" style={{ width: `${ratio * 100}%` }} />
                </span>
              </div>
            </li>
          )
        })}
        {hidden > 0 && (
          <li className="material material--more" data-testid="materials-more">
            {hidden === 1 ? 'One more material to discover' : `${hidden} more materials to discover`}
          </li>
        )}
      </ul>
    </section>
  )
}
