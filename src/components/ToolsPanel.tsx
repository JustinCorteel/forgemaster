import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import { TOOLS } from '../data/tools'
import { canAfford } from '../systems/economy'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import { describeToolEffect, describeToolTotal, getNextToolLevel, getToolLevel } from '../systems/tools'
import { formatNumber } from '../utils/format'
import { BALANCE } from '../data/balance'
import { getMaterialStock, getMintableCoins, isMaterialDiscovered } from '../systems/materials'
import { GuildHall } from './GuildHall'
import { HammerIcon } from './anvilArt'
import { Icon } from './Icon'
import { afterPaint, bounce, byTestId, dip, flash, pop } from './juice'

export function ToolsPanel({ snapshot, engine }: { snapshot: GameSnapshot; engine: GameEngine }) {
  const { state } = snapshot
  return (
    <div className="side-panel__content side-panel__body" id="tab-tools" role="tabpanel" aria-labelledby="tab-button-tools">
      <p className="side-panel__intro">
        Better tools make every strike count. You have{' '}
        <strong className="coin-amount">
          <Icon id="goldCoin" size={18} /> {formatNumber(state.goldCoins)} Gold Coins
        </strong>
        {!snapshot.armory.unlocked && ', earned from armory orders'}.
      </p>
      {isMaterialDiscovered(BALANCE.mint.material, state.totalProduced) && (
        <MintBox snapshot={snapshot} engine={engine} />
      )}
      <ul className="tool-list">
        {TOOLS.map((def) => {
          const level = getToolLevel(state.tools, def.id)
          const next = getNextToolLevel(def, level)
          const current = level > 0 ? def.levels[level - 1] : null
          const affordable = next !== null && canAfford(state.goldCoins, next.cost)
          const total = describeToolTotal(def, level)
          return (
            <li key={def.id} className={`tool${affordable ? ' tool--ready' : ''}${level === 0 ? ' tool--new' : ''}`} data-testid={`tool-${def.id}`}>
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
                      Next: <strong>{next.name}</strong>. {describeToolEffect(next.effect)}.
                    </p>
                    <div className="tool__buy">
                      <span className={`price price--coins${affordable ? '' : ' price--short'}`}>
                        <Icon id="goldCoin" size={18} />
                        {next.cost}
                      </span>
                      <button
                        type="button"
                        className="button button--buy"
                        disabled={!affordable}
                        onClick={() => {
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
                        }}
                        data-testid={`upgrade-tool-${def.id}`}
                      >
                        {level === 0 ? 'Buy' : 'Upgrade'}
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="tool__max">Fully upgraded. {current?.description}</p>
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
        <h3 className="mint__title">Gold Mint</h3>
        <p className="mint__text">
          {BALANCE.mint.perCoin} gold makes 1 Gold Coin. You have <strong>{formatNumber(gold)} gold</strong>
          {rate > 0 ? '.' : ': hire Master Blacksmiths to make some.'} Nobles want gold too.
        </p>
      </div>
      <div className="mint__buttons">
        {mintable >= 2 && (
          <button type="button" className="button button--quiet button--small" onClick={() => mint(1)} data-testid="mint-one">
            Mint 1
          </button>
        )}
        <button
          type="button"
          className="button button--buy button--small"
          disabled={mintable < 1}
          onClick={() => mint('all')}
          data-testid="mint-all"
        >
          Mint {mintable >= 1 ? formatNumber(mintable) : ''}
        </button>
      </div>
    </div>
  )
}
