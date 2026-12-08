import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import { GUILD_UPGRADES } from '../data/guild'
import { canAfford } from '../systems/economy'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import { describeGuild, describeGuildStep, getGuildCost, getGuildLevel } from '../systems/guild'
import { formatCompact, formatNumber } from '../utils/format'
import { Icon } from './Icon'
import { afterPaint, bounce, byTestId, dip, flash, pop } from './juice'

/**
 * Guild Hall (v0.7), at the bottom of the Tools tab: endless upgrades for the Gold Coins that pile
 * up once the workshop is complete. Before that, a line says how close it is.
 */
export function GuildHall({ snapshot, engine }: { snapshot: GameSnapshot; engine: GameEngine }) {
  const { state, guild } = snapshot
  if (!guild.open) {
    const { owned, total } = guild.workshop
    if (owned === 0) return null
    return (
      <section className="guild guild--locked" aria-labelledby="guild-title" data-testid="guild-locked">
        <h3 className="guild__title" id="guild-title">
          <Icon id="lock" size={22} /> Guild Hall
        </h3>
        <p className="guild__intro">
          Opens once every tool is fully upgraded: {owned} of {total} levels so far. Its upgrades never run out.
        </p>
        <span className="progress" role="progressbar" aria-label="Workshop" aria-valuemin={0} aria-valuemax={total} aria-valuenow={owned}>
          <span className="progress__fill" style={{ width: `${(owned / total) * 100}%` }} />
        </span>
      </section>
    )
  }

  const buy = (id: string) => {
    if (!engine.buyGuild(id)) return
    sound.chime(true)
    haptics.play('buy')
    afterPaint(() => {
      const card = byTestId(`guild-${id}`)
      flash(card)
      bounce(card?.querySelector('.slot'))
      pop(byTestId(`guild-level-${id}`), 1.6)
      dip(byTestId('gold-coins'))
    })
  }

  return (
    <section className="guild" aria-labelledby="guild-title" data-testid="guild">
      <div className="guild__head">
        <h3 className="guild__title" id="guild-title">
          Guild Hall
        </h3>
        <span className="guild__note">No last level. Starts over when the forge is passed on.</span>
      </div>
      <ul className="tool-list">
        {GUILD_UPGRADES.map((def) => {
          const level = getGuildLevel(state.guild, def.id)
          const cost = getGuildCost(def, level + 1, guild.discount)
          const affordable = canAfford(state.goldCoins, cost)
          return (
            <li key={def.id} className={`tool guild-item${affordable ? ' tool--ready' : ''}`} data-testid={`guild-${def.id}`}>
              <span className="slot">
                <Icon id={def.icon} size={44} />
              </span>
              <div className="tool__body">
                <div className="tool__top">
                  <h3 className="tool__name">{def.name}</h3>
                  <span className="tool__level" data-testid={`guild-level-${def.id}`}>
                    Level {level}
                  </span>
                </div>
                <p className="tool__role">{def.title}</p>
                {level > 0 && <p className="tool__total">{describeGuild(def, level)}</p>}
                <p className="tool__next">Next level: {describeGuildStep(def)}.</p>
                <div className="tool__buy">
                  <span
                    className={`price price--coins${affordable ? '' : ' price--short'}`}
                    title={`${formatNumber(cost)} Gold Coins`}
                  >
                    <Icon id="goldCoin" size={18} />
                    {formatCompact(cost)}
                  </span>
                  <button
                    type="button"
                    className="button button--buy"
                    disabled={!affordable}
                    onClick={() => buy(def.id)}
                    data-testid={`buy-guild-${def.id}`}
                  >
                    {level === 0 ? 'Buy' : 'Upgrade'}
                  </button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
