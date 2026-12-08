import { Fragment, type ReactNode } from 'react'
import { MILESTONES } from '../data/milestones'
import { isArmoryUnlocked } from '../systems/armory'
import { producerPlural } from '../data/producers'
import { BALANCE } from '../data/balance'
import { MATERIAL_SOURCES } from '../systems/materials'
import { isMilestoneReached } from '../systems/milestones'
import type { GameState, IconId } from '../types/game'
import { formatNumber, formatRate, formatSteadyCompact } from '../utils/format'
import { Icon } from './Icon'

/**
 * Resources column. Iron is the only spendable resource in 0.1;
 * the other materials are progression milestones unlocked by total production.
 *
 * v0.7.2: the amount sits on the name line and the note gets the whole width below, so a growing
 * number never re-wraps the note and the panels under this one stay put.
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
                <StockRow
                  icon={m.icon}
                  name={`${m.resource} ingots`}
                  note="Spend them in the workshop"
                  amount={state.ingots}
                />
                {(isArmoryUnlocked(state.totalProduced) || state.goldCoins > 0) && (
                  <StockRow
                    className="material--coins"
                    icon="goldCoin"
                    name="Gold Coins"
                    note="Earned at the armory, spent on tools"
                    amount={state.goldCoins}
                  />
                )}
              </Fragment>
            )
          }
          const sources = MATERIAL_SOURCES[m.id]
          if (reached && sources?.length) {
            const rate = materialRates[m.id] ?? 0
            const names = sources.map(producerPlural).join(' and ')
            return (
              <StockRow
                key={m.id}
                className="material--stock"
                testId={`material-${m.id}`}
                icon={m.icon}
                name={m.resource}
                note={
                  <>
                    {rate > 0 ? `+${formatRate(rate)}/s from ${names}` : `Made by ${names}`}
                    {m.id === BALANCE.mint.material && ', minted in Tools'}
                  </>
                }
                amount={Math.floor((state.materials[m.id] ?? 0) + 1e-9)}
              />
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

/** A material you hold: name and amount on one line, what it is for underneath. */
function StockRow({
  icon,
  name,
  note,
  amount,
  className,
  testId,
}: {
  icon: IconId
  name: string
  note: ReactNode
  amount: number
  className?: string
  testId?: string
}) {
  return (
    <li className={`material material--active${className ? ` ${className}` : ''}`} data-testid={testId}>
      <span className="slot slot--small">
        <Icon id={icon} size={34} />
      </span>
      <div className="material__body">
        <span className="material__head">
          <span className="material__name">{name}</span>
          <span className="material__amount">{formatSteadyCompact(amount)}</span>
        </span>
        <span className="material__note">{note}</span>
      </div>
    </li>
  )
}
