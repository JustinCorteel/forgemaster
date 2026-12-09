import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import { TOOLS } from '../data/tools'
import { L, plural } from '../i18n'
import { tTool } from '../i18n/data'
import { canAfford } from '../systems/economy'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import { describeToolEffect, describeToolTotal, getNextToolLevel, getToolLevel } from '../systems/tools'
import { formatNumber } from '../utils/format'
import { BALANCE } from '../data/balance'
import { getMaterialStock, getMintableCoins, isMaterialDiscovered } from '../systems/materials'
import { GuildHall } from './GuildHall'
import { GainTag } from './GainTag'
import { gainOfTool } from '../systems/preview'
import { HammerIcon } from './anvilArt'
import { Icon } from './Icon'
import { afterPaint, bounce, byTestId, dip, flash, pop } from './juice'
import { confirmPurchase } from '../hooks/purchaseConfirm'
import { costCoins, PURCHASE_VERBS } from '../i18n/purchase'

export function ToolsPanel({ snapshot, engine }: { snapshot: GameSnapshot; engine: GameEngine }) {
  const { state } = snapshot
  return (
    <div className="side-panel__content side-panel__body" id="tab-tools" role="tabpanel" aria-labelledby="tab-button-tools">
      <p className="side-panel__intro">
        {L('Better tools for the forge and the armory. You have ', 'De meilleurs outils pour la forge et l’armurerie. Vous avez ')}
        <strong className="coin-amount">
          <Icon id="goldCoin" size={18} />{' '}
          {L(
            `${formatNumber(state.goldCoins)} Gold Coins`,
            `${formatNumber(state.goldCoins)} ${plural(state.goldCoins, 'pièce', 'pièces')} d’or`,
          )}
        </strong>
        {!snapshot.armory.unlocked && L(', earned from armory orders', ', gagnées avec les commandes de l’armurerie')}.
      </p>
      {isMaterialDiscovered(BALANCE.mint.material, state.totalProduced) && <MintBox snapshot={snapshot} engine={engine} />}
      <ul className="tool-list">
        {/* v0.9.1: the hammer has its own place, in Upgrades. */}
        {TOOLS.filter((entry) => entry.id !== 'hammer').map((entry) => {
          const def = tTool(entry)
          const level = getToolLevel(state.tools, def.id)
          const next = getNextToolLevel(def, level)
          const current = level > 0 ? def.levels[level - 1] : null
          const affordable = next !== null && canAfford(state.goldCoins, next.cost)
          const total = describeToolTotal(def, level)
          return (
            <li
              key={def.id}
              className={`tool${affordable ? ' tool--ready' : ''}${level === 0 ? ' tool--new' : ''}`}
              data-testid={`tool-${def.id}`}
            >
              <span className="slot">
                {def.id === 'hammer' ? <HammerIcon level={level} size={50} /> : <Icon id={def.icon} size={44} />}
                <span className="tool__pips" aria-hidden="true">
                  {def.levels.map((_, i) => (
                    <span key={i} className={`tool__pip${i < level ? ' tool__pip--on' : ''}`} />
                  ))}
                </span>
              </span>
              <div className="tool__body">
                <div className="tool__top">
                  <h3 className="tool__name">{current?.name ?? def.name}</h3>
                  <span className="tool__level" data-testid={`tool-level-${def.id}`}>
                    {level}/{def.levels.length}
                  </span>
                </div>
                <p className="tool__role">{def.role}</p>
                {total && <p className="tool__total">{total}</p>}
                {next ? (
                  <>
                    <p className="tool__next">
                      {L('Next: ', 'Ensuite : ')}
                      <strong>{next.name}</strong>. {describeToolEffect(next.effect)}.
                    </p>
                    <GainTag gain={gainOfTool(state, def.id)} testId={`gain-tool-${def.id}`} />
                    <div className="tool__buy">
                      <span className={`price price--coins${affordable ? '' : ' price--short'}`}>
                        <Icon id="goldCoin" size={18} />
                        {next.cost}
                      </span>
                      <button
                        type="button"
                        className="button button--buy"
                        disabled={!affordable}
                        onClick={() =>
                          // v0.10.2: asks first.
                          confirmPurchase(
                            {
                              name: next.name,
                              detail: `${describeToolEffect(next.effect)}.`,
                              gain: gainOfTool(state, def.id),
                              costs: [costCoins(next.cost)],
                              verb: level === 0 ? PURCHASE_VERBS.buy() : PURCHASE_VERBS.upgrade(),
                            },
                            () => {
                              if (!engine.upgradeTool(def.id)) return
                              sound.chime(true)
                              haptics.play('buy')
                              afterPaint(() => {
                                const card = byTestId(`tool-${def.id}`)
                                flash(card)
                                const lit = card?.querySelectorAll('.tool__pip--on')
                                bounce(lit?.[lit.length - 1])
                                bounce(card?.querySelector('.slot'))
                                dip(byTestId('gold-coins'))
                              })
                            },
                          )
                        }
                        data-testid={`upgrade-tool-${def.id}`}
                      >
                        {level === 0 ? L('Buy', 'Acheter') : L('Upgrade', 'Améliorer')}
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="tool__max">
                    {L('Fully upgraded. ', 'Au maximum. ')}
                    {current?.description}
                  </p>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <GuildHall snapshot={snapshot} engine={engine} />
    </div>
  )
}

/** Gold Mint: gold from Master Blacksmiths becomes Gold Coins. */
function MintBox({ snapshot, engine }: { snapshot: GameSnapshot; engine: GameEngine }) {
  const { state } = snapshot
  const gold = getMaterialStock(state.materials, BALANCE.mint.material)
  const mintable = getMintableCoins(state.materials)
  const rate = snapshot.materialRates[BALANCE.mint.material] ?? 0
  const mint = (count: number | 'all') => {
    if (engine.mintCoins(count) <= 0) return
    sound.collect()
    haptics.play('coin')
    afterPaint(() => {
      pop(byTestId('gold-coins'), 1.6)
      flash(byTestId('mint'))
    })
  }
  return (
    <div className="mint" data-testid="mint">
      <span className="slot slot--small">
        <Icon id="gold" size={34} />
      </span>
      <div className="mint__body">
        <h3 className="mint__title">{L('Gold Mint', 'Hôtel des monnaies')}</h3>
        <p className="mint__text">
          {L(`${BALANCE.mint.perCoin} gold makes 1 Gold Coin. You have `, `${BALANCE.mint.perCoin} or font 1 pièce d’or. Vous avez `)}
          <strong>{L(`${formatNumber(gold)} gold`, `${formatNumber(gold)} or`)}</strong>
          {rate > 0 ? '.' : L(': hire Master Blacksmiths to make some.', ' : embauchez des Maîtres forgerons pour en produire.')}{' '}
          {L('Nobles want gold too.', 'Les nobles veulent de l’or aussi.')}
        </p>
      </div>
      <div className="mint__buttons">
        {mintable >= 2 && (
          <button type="button" className="button button--quiet button--small" onClick={() => mint(1)} data-testid="mint-one">
            {L('Mint 1', 'Frapper 1')}
          </button>
        )}
        <button
          type="button"
          className="button button--buy button--small"
          disabled={mintable < 1}
          onClick={() => mint('all')}
          data-testid="mint-all"
        >
          {L('Mint', 'Frapper')} {mintable >= 1 ? formatNumber(mintable) : ''}
        </button>
      </div>
    </div>
  )
}
