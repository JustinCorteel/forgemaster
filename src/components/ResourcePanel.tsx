import { Fragment, type ReactNode } from 'react'
import { MILESTONES } from '../data/milestones'
import { isSectionOpen } from '../systems/guide'
import { L } from '../i18n'
import { tMaterial, tProducerPlural } from '../i18n/data'
import { BALANCE } from '../data/balance'
import { MATERIAL_SOURCES } from '../systems/materials'
import { isMaterialDiscovered } from '../systems/materials'
import { MINED_MATERIALS } from '../systems/mine'
import { MINE_LAYER_MAP } from '../data/mine'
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
  // v0.12: copper and steel are found in the mine.
  const nextIndex = MILESTONES.findIndex((m) => !isMaterialDiscovered(m.id, state))
  const hidden = nextIndex < 0 ? 0 : MILESTONES.length - nextIndex - 1
  return (
    <section className="panel resources" aria-labelledby="resources-title">
      <div className="panel__head">
        <h2 className="panel__title" id="resources-title">
          {L('Materials', 'Matériaux')}
        </h2>
      </div>
      <ul className="materials">
        {MILESTONES.map((entry, index) => {
          const m = tMaterial(entry)
          if (nextIndex >= 0 && index > nextIndex) return null
          const reached = isMaterialDiscovered(m.id, state)
          const mined = MINED_MATERIALS[m.id]
          if (m.functional) {
            return (
              <Fragment key={m.id}>
                <StockRow
                  icon={m.icon}
                  name={L(`${m.resource} ingots`, 'Lingots de fer')}
                  note={L('Spend them in the workshop', 'À dépenser dans l’atelier')}
                  amount={state.ingots}
                />
                {(isSectionOpen(state, 'armory') || isSectionOpen(state, 'tools') || state.goldCoins > 0) && (
                  <StockRow
                    className="material--coins"
                    icon="goldCoin"
                    name={L('Gold Coins', 'Pièces d’or')}
                    note={L('Earned at the armory, spent on tools', 'Gagnées à l’armurerie, dépensées en outils')}
                    amount={state.goldCoins}
                  />
                )}
              </Fragment>
            )
          }
          const sources = MATERIAL_SOURCES[m.id]
          if (reached && sources?.length) {
            const rate = materialRates[m.id] ?? 0
            const names = sources.map(tProducerPlural).join(L(' and ', ' et '))
            return (
              <StockRow
                key={m.id}
                className="material--stock"
                testId={`material-${m.id}`}
                icon={m.icon}
                name={m.resource}
                note={
                  <>
                    {mined
                      ? rate > 0
                        ? L(`+${formatRate(rate)}/s smelted by ${names}`, `+${formatRate(rate)}/s fondu par les ${names}`)
                        : L(`Smelted by ${names} from the mine’s ore`, `Fondu par les ${names} à partir du minerai`)
                      : rate > 0
                        ? L(`+${formatRate(rate)}/s from ${names}`, `+${formatRate(rate)}/s par les ${names}`)
                        : L(`Made by ${names}`, `Produit par les ${names}`)}
                    {m.id === BALANCE.mint.material && L(', minted in Tools', ', frappé en pièces dans Outils')}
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
                  <span
                    className="material__note"
                    title={L('This material gets a use in a later version.', 'Ce matériau servira dans une prochaine version.')}
                  >
                    {L('Discovered, used in a later version', 'Découvert, servira plus tard')}
                  </span>
                </div>
              </li>
            )
          }
          const layer = mined ? MINE_LAYER_MAP[mined.layer] : null
          const ratio = layer ? Math.min(1, state.mine.depth / layer.depth) : Math.min(1, state.totalProduced / m.threshold)
          return (
            <li key={m.id} className="material material--locked">
              <span className="slot slot--small">
                <Icon id={m.icon} size={34} />
              </span>
              <div className="material__body">
                <span className="material__name">{m.resource}</span>
                <span className="material__note">
                  {layer
                    ? L(`In grandfather’s mine, at ${layer.depth} m`, `Dans la mine de grand-père, à ${layer.depth} m`)
                    : L(`At ${formatNumber(m.threshold)} ingots produced`, `À ${formatNumber(m.threshold)} lingots produits`)}
                </span>
                <span className="progress" aria-hidden="true">
                  <span className="progress__fill" style={{ width: `${ratio * 100}%` }} />
                </span>
              </div>
            </li>
          )
        })}
        {hidden > 0 && (
          <li className="material material--more" data-testid="materials-more">
            {hidden === 1
              ? L('One more material to discover', 'Encore un matériau à découvrir')
              : L(`${hidden} more materials to discover`, `Encore ${hidden} matériaux à découvrir`)}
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
