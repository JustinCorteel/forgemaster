import { useCallback } from 'react'
import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import { MINE, MINE_GEAR, MINE_LAYERS, type MineLayerDef } from '../data/mine'
import { confirmPurchase } from '../hooks/purchaseConfirm'
import { L } from '../i18n'
import { MINE_WORDS, tMineGear, tMineLayer } from '../i18n/mine'
import { costIngots, costMaterial, PURCHASE_VERBS } from '../i18n/purchase'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import { canAfford } from '../systems/economy'
import {
  getGearCost,
  getGearLevel,
  getLiftCapacity,
  getLiftCost,
  getMinerTierMultiplier,
  getNextMinerTier,
  getPickaxeMultiplier,
  isLayerOpen,
  type IronSupply,
} from '../systems/mine'
import { previewGain } from '../systems/preview'
import { gearAffordable, getMineTabs, minerQuote, type MineTab } from './mineTabs'
import type { BuyMode, IronKind } from '../types/game'
import { formatCompact, formatNumber, formatRate, formatTimes } from '../utils/format'
import { GainTag } from './GainTag'
import { Icon } from './Icon'
import { afterPaint, bounce, byTestId, dip, flash, pop } from './juice'

const MODES: { mode: BuyMode; label: () => string }[] = [
  { mode: 1, label: () => '×1' },
  { mode: 10, label: () => '×10' },
  { mode: 'max', label: () => L('Max', 'Max') },
]

/** v0.12: the mine's right column (or what a phone shows under the mine): galleries, lift, gear. */
export function MinePanel({
  snapshot,
  engine,
  tab,
  onTab,
}: {
  snapshot: GameSnapshot
  engine: GameEngine
  tab: MineTab
  onTab: (tab: MineTab) => void
}) {
  const tabs = getMineTabs(snapshot)
  return (
    <section className="panel producers side-panel mine-panel" aria-label={MINE_WORDS.title()} data-view="side">
      <div className="side-panel__tabs" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-button-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`tab-${t.id}`}
            className={`side-tab side-tab--${t.id}${tab === t.id ? ' side-tab--on' : ''}`}
            onClick={() => onTab(t.id)}
            data-testid={`mine-tab-${t.id}`}
          >
            {t.label}
            {t.ready && tab !== t.id && <span className="side-tab__dot" title={t.hint} aria-label={t.hint} />}
          </button>
        ))}
      </div>
      {tab === 'galleries' && <Galleries snapshot={snapshot} engine={engine} />}
      {tab === 'lift' && <Lift snapshot={snapshot} engine={engine} />}
      {tab === 'gear' && <Gear snapshot={snapshot} engine={engine} />}
    </section>
  )
}

function Galleries({ snapshot, engine }: { snapshot: GameSnapshot; engine: GameEngine }) {
  const { state, buyMode } = snapshot
  const onBuy = useCallback(
    (id: MineLayerDef['id']) => {
      if (!engine.buyMiners(id)) return
      sound.purchase()
      haptics.play('buy')
      afterPaint(() => {
        const card = byTestId(`mine-gallery-${id}`)
        flash(card)
        bounce(card?.querySelector('.slot'))
        pop(card?.querySelector('.producer__owned'), 1.6)
        dip(byTestId('ingots'))
      })
    },
    [engine],
  )
  const next = MINE_LAYERS.find((l) => !isLayerOpen(state.mine, l)) ?? null
  return (
    <div className="side-panel__content" id="tab-galleries" role="tabpanel" aria-labelledby="tab-button-galleries">
      <div className="side-panel__toolbar">
        <span className="side-panel__hint">
          {L(
            'Miners extract ore; the deepest ones dig further down.',
            'Les mineurs extraient le minerai ; ceux de la galerie la plus profonde creusent plus bas.',
          )}
        </span>
        <div className="segmented" role="radiogroup" aria-label={L('Quantity to buy', 'Quantité à acheter')}>
          {MODES.map(({ mode, label }) => (
            <button
              key={String(mode)}
              type="button"
              role="radio"
              aria-checked={buyMode === mode}
              className={`segmented__option${buyMode === mode ? ' segmented__option--on' : ''}`}
              onClick={() => engine.setBuyMode(mode)}
            >
              {label()}
            </button>
          ))}
        </div>
      </div>
      <ul className="producer-list">
        {MINE_LAYERS.filter((l) => isLayerOpen(state.mine, l)).map((layer) => (
          <GalleryCard key={layer.id} snapshot={snapshot} layer={layer} onBuy={onBuy} />
        ))}
        {next && (
          <li className="producer producer--hidden mine-next" data-testid={`mine-next-${next.id}`}>
            <span className="slot slot--empty">
              <Icon id={next.icon} size={40} />
            </span>
            <div className="producer__body">
              <h3 className="producer__name">{tMineLayer(next).name}</h3>
              <p className="producer__desc">
                {L(
                  `At ${next.depth} m. ${Math.ceil(Math.max(0, next.depth - state.mine.depth))} m to dig.`,
                  `À ${next.depth} m. Encore ${Math.ceil(Math.max(0, next.depth - state.mine.depth))} m à creuser.`,
                )}
              </p>
            </div>
          </li>
        )}
      </ul>
    </div>
  )
}

/** Who works this iron, and whether the mine sends them enough (or more than they can use). */
function ironUse(kind: IronKind, supply: IronSupply): string {
  const who = kind === 'raw' ? L('artisans', 'artisans') : L('machines', 'machines')
  if (supply.demand <= 0) return kind === 'raw' ? L('No artisans to work it yet', 'Aucun artisan pour le travailler') : L('No machines to work it yet', 'Aucune machine pour le travailler')
  const spare = supply.used >= supply.demand - 1e-9
  return spare
    ? L(`Your ${who} have all they need (${formatRate(supply.demand)}/s)`, `Vos ${who} en ont assez (${formatRate(supply.demand)}/s)`)
    : L(
        `Your ${who} use it all: ${formatRate(supply.used)} of the ${formatRate(supply.demand)}/s they need`,
        `Vos ${who} prennent tout : ${formatRate(supply.used)} des ${formatRate(supply.demand)}/s qu’il leur faut`,
      )
}

function GalleryCard({ snapshot, layer, onBuy }: { snapshot: GameSnapshot; layer: MineLayerDef; onBuy: (id: MineLayerDef['id']) => void }) {
  const { state, buyMode } = snapshot
  const t = tMineLayer(layer)
  const miners = state.mine.miners[layer.id] ?? 0
  const quote = minerQuote(state, layer, buyMode)
  const { flow } = snapshot.mine
  const extracted = flow.extraction[layer.id]
  const delivered = flow.delivered[layer.id]
  const each = layer.minerRate * getMinerTierMultiplier(miners) * getPickaxeMultiplier(state.mine)
  const tier = getNextMinerTier(miners)
  // v0.12.1: the iron galleries each serve their own workers: the card says how well.
  const kind = layer.id === 'raw_iron' ? 'raw' : layer.id === 'quality_iron' ? 'quality' : null
  const add = quote.quantity > 0 ? quote.quantity : 1
  // Iron galleries lift production: the card says by how much, like a worker's.
  const gain = layer.quality
    ? previewGain(state, (s) => ({ ...s, mine: { ...s.mine, miners: { ...s.mine.miners, [layer.id]: miners + add } } }))
    : null
  return (
    <li className={`producer${quote.affordable ? ' producer--affordable' : ''}`} data-testid={`mine-gallery-${layer.id}`}>
      <span className="slot">
        <Icon id={layer.icon} size={46} />
      </span>
      <div className="producer__body">
        <div className="producer__top">
          <h3 className="producer__name">{t.name}</h3>
          <span className="producer__owned" title={MINE_WORDS.miners(miners)} aria-label={MINE_WORDS.miners(miners)}>
            {miners}
          </span>
        </div>
        <p className="producer__desc">{t.description}</p>
        <div className="producer__buy">
          <p className="producer__rate">
            <span>{L(`${formatRate(each)} ${t.ore.toLowerCase()}/s each`, `${formatRate(each)} ${t.ore.toLowerCase()}/s chacun`)}</span>
            {miners > 0 && (
              <span className="producer__total" data-testid={`mine-delivered-${layer.id}`}>
                {delivered + 1e-9 < extracted
                  ? L(
                      `The lift takes ${formatRate(delivered)} of ${formatRate(extracted)}/s`,
                      `Le monte-charge en prend ${formatRate(delivered)} sur ${formatRate(extracted)}/s`,
                    )
                  : kind
                    ? ironUse(kind, flow.iron[kind])
                    : L(`In all: ${formatRate(extracted)}/s to the forge`, `En tout : ${formatRate(extracted)}/s vers la forge`)}
              </span>
            )}
          </p>
          <span className="producer__deal">
            {gain && <GainTag gain={gain} short testId={`mine-gain-${layer.id}`} />}
            <span
              className={`price${quote.affordable ? '' : ' price--short'}`}
              title={L(`${formatNumber(quote.cost)} ingots`, `${formatNumber(quote.cost)} lingots`)}
            >
              <Icon id="iron" size={20} />
              {formatCompact(quote.cost)}
            </span>
          </span>
          <button
            type="button"
            className="button button--buy"
            disabled={!quote.affordable}
            onClick={() => onBuy(layer.id)}
            data-testid={`hire-miner-${layer.id}`}
          >
            {buyMode === 1
              ? MINE_WORDS.hire()
              : `${MINE_WORDS.hire()} ${quote.quantity > 0 ? quote.quantity : buyMode === 'max' ? '' : buyMode}`.trim()}
          </button>
        </div>
        {tier !== null && (
          <p className="mine-tier" data-testid={`mine-tier-${layer.id}`}>
            {L(`At ${tier} miners: extraction ×2`, `À ${tier} mineurs : extraction ×2`)}
            <span className="progress mine-tier__bar" aria-hidden="true">
              <span className="progress__fill" style={{ width: `${Math.min(1, miners / tier) * 100}%` }} />
            </span>
          </p>
        )}
      </div>
    </li>
  )
}

function Lift({ snapshot, engine }: { snapshot: GameSnapshot; engine: GameEngine }) {
  const { state } = snapshot
  const { flow } = snapshot.mine
  const level = state.mine.lift
  const cost = getLiftCost(level + 1)
  const affordable = canAfford(state.ingots, cost)
  const nextCapacity = getLiftCapacity({ ...state.mine, lift: level + 1 })
  const buy = () =>
    confirmPurchase(
      {
        name: L(`Lift, level ${level + 1}`, `Monte-charge, niveau ${level + 1}`),
        detail: L(
          `Carries ${formatRate(nextCapacity)} ore per second instead of ${formatRate(flow.liftCapacity)}.`,
          `Emporte ${formatRate(nextCapacity)} minerais par seconde au lieu de ${formatRate(flow.liftCapacity)}.`,
        ),
        costs: [costIngots(cost)],
        verb: PURCHASE_VERBS.upgrade(),
      },
      () => {
        if (!engine.buyLift()) return
        sound.chime(true)
        haptics.play('buy')
        afterPaint(() => {
          flash(byTestId('mine-lift'))
          dip(byTestId('ingots'))
        })
      },
    )
  return (
    <div className="side-panel__content" id="tab-lift" role="tabpanel" aria-labelledby="tab-button-lift">
      <p className="side-panel__hint mine-hint">
        {L(
          'One lift carries the ore of every gallery up to the forge. When it is full, the ore piles up below.',
          'Un seul monte-charge porte le minerai de toutes les galeries jusqu’à la forge. Plein, il laisse le minerai s’entasser en bas.',
        )}
      </p>
      <ul className="producer-list">
        <li className={`producer${affordable ? ' producer--affordable' : ''}`} data-testid="mine-lift">
          <span className="slot">
            <Icon id="lift" size={46} />
          </span>
          <div className="producer__body">
            <div className="producer__top">
              <h3 className="producer__name">{MINE_WORDS.lift()}</h3>
              <span className="producer__owned" title={L(`Level ${level}`, `Niveau ${level}`)}>
                {level}
              </span>
            </div>
            <p className="producer__desc">
              {L(
                `Carries ${formatRate(flow.liftCapacity)} ore/s. The galleries send ${formatRate(flow.load)}/s.`,
                `Emporte ${formatRate(flow.liftCapacity)} minerais/s. Les galeries en envoient ${formatRate(flow.load)}/s.`,
              )}
            </p>
            <span className="progress mine-lift__bar" aria-hidden="true">
              <span className="progress__fill" style={{ width: `${Math.min(1, flow.load / Math.max(1e-9, flow.liftCapacity)) * 100}%` }} />
            </span>
            <div className="producer__buy">
              <p className="producer__rate">
                <span>
                  {L(`Next: ${formatRate(nextCapacity)}/s`, `Niveau suivant : ${formatRate(nextCapacity)}/s`)} (
                  {formatTimes(MINE.lift.growth)})
                </span>
              </p>
              <span className="producer__deal">
                <span className={`price${affordable ? '' : ' price--short'}`}>
                  <Icon id="iron" size={20} />
                  {formatCompact(cost)}
                </span>
              </span>
              <button type="button" className="button button--buy" disabled={!affordable} onClick={buy} data-testid="buy-lift">
                {PURCHASE_VERBS.upgrade()}
              </button>
            </div>
          </div>
        </li>
      </ul>
    </div>
  )
}

function Gear({ snapshot, engine }: { snapshot: GameSnapshot; engine: GameEngine }) {
  const { state } = snapshot
  return (
    <div className="side-panel__content" id="tab-gear" role="tabpanel" aria-labelledby="tab-button-gear">
      <p className="side-panel__hint mine-hint">
        {L(
          'Gear forged for the mine: paid in ingots, then in copper or steel.',
          'De l’équipement forgé pour la mine : payé en lingots, puis en cuivre ou en acier.',
        )}
      </p>
      <ul className="producer-list">
        {MINE_GEAR.map((def) => {
          const t = tMineGear(def)
          const level = getGearLevel(state.mine, def.id)
          const maxed = level >= def.maxLevel
          const cost = maxed ? null : getGearCost(def, level + 1)
          const affordable = !maxed && gearAffordable(state, def)
          const buy = () => {
            if (!cost) return
            confirmPurchase(
              {
                name: L(`${t.name}, level ${level + 1}`, `${t.name}, niveau ${level + 1}`),
                detail: t.description,
                costs: [costIngots(cost.ingots), ...(cost.material ? [costMaterial(cost.material.id, cost.material.amount)] : [])],
                verb: level === 0 ? PURCHASE_VERBS.buy() : PURCHASE_VERBS.upgrade(),
              },
              () => {
                if (!engine.buyGear(def.id)) return
                sound.chime(true)
                haptics.play('buy')
                afterPaint(() => {
                  flash(byTestId(`mine-gear-${def.id}`))
                  dip(byTestId('ingots'))
                })
              },
            )
          }
          return (
            <li key={def.id} className={`producer${affordable ? ' producer--affordable' : ''}`} data-testid={`mine-gear-${def.id}`}>
              <span className="slot">
                <Icon id={def.icon} size={46} />
              </span>
              <div className="producer__body">
                <div className="producer__top">
                  <h3 className="producer__name">{t.name}</h3>
                  <span className="producer__owned" data-testid={`mine-gear-level-${def.id}`}>
                    {level}/{def.maxLevel}
                  </span>
                </div>
                <p className="producer__desc">{t.description}</p>
                <div className="producer__buy">
                  {cost ? (
                    <>
                      <span className="producer__deal mine-gear__costs">
                        <span className={`price${canAfford(state.ingots, cost.ingots) ? '' : ' price--short'}`}>
                          <Icon id="iron" size={20} />
                          {formatCompact(cost.ingots)}
                        </span>
                        {cost.material && (
                          <span
                            className={`price${(state.materials[cost.material.id] ?? 0) + 1e-9 >= cost.material.amount ? '' : ' price--short'}`}
                          >
                            <Icon id={cost.material.id} size={20} />
                            {formatCompact(cost.material.amount)}
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        className="button button--buy"
                        disabled={!affordable}
                        onClick={buy}
                        data-testid={`buy-gear-${def.id}`}
                      >
                        {level === 0 ? PURCHASE_VERBS.buy() : PURCHASE_VERBS.upgrade()}
                      </button>
                    </>
                  ) : (
                    <p className="producer__rate">{L('Fully forged', 'Entièrement forgé')}</p>
                  )}
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
