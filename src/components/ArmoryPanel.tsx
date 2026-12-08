import type { ReactNode } from 'react'
import { getOrderLegend } from '../data/legends'
import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import { ORDER_CLIENT_MAP, ORDER_RARITY_MAP } from '../data/orders'
import { MILESTONES } from '../data/milestones'
import { L } from '../i18n'
import { tClient, tItem, tLegend, tMaterial, tRareItem, tRarity } from '../i18n/data'
import { getOrderReward } from '../systems/anvil'
import { ARMORY_UNLOCK_AT, canDeliverOrder } from '../systems/armory'
import { canAfford } from '../systems/economy'
import { getMaterialStock } from '../systems/materials'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import type { ArmoryOrder } from '../types/game'
import { formatCompact, formatNumber } from '../utils/format'
import { Icon } from './Icon'
import { afterPaint, byTestId, dip, flash, pop } from './juice'

const MATERIAL_INFO = Object.fromEntries(MILESTONES.map((m) => [m.id, m]))

export function ArmoryPanel({ snapshot, engine }: { snapshot: GameSnapshot; engine: GameEngine }) {
  const { state } = snapshot
  const content = (body: ReactNode) => (
    <div className="side-panel__content side-panel__body" id="tab-armory" role="tabpanel" aria-labelledby="tab-button-armory">
      {body}
    </div>
  )

  if (!snapshot.armory.unlocked) {
    const ratio = Math.min(1, state.totalProduced / ARMORY_UNLOCK_AT)
    return content(
      <div className="side-empty">
        <span className="slot slot--empty">
          <Icon id="sword" size={40} />
        </span>
        <p>
          {L('The armory opens at ', 'L’armurerie ouvre à ')}
          <strong>{L(`${formatNumber(ARMORY_UNLOCK_AT)} ingots produced`, `${formatNumber(ARMORY_UNLOCK_AT)} lingots produits`)}</strong>
          {L(
            '. Customers will order weapons and armor, paid in Gold Coins.',
            '. Des clients commanderont des armes et des armures, payées en pièces d’or.',
          )}
        </p>
        <span className="progress" aria-hidden="true">
          <span className="progress__fill" style={{ width: `${ratio * 100}%` }} />
        </span>
      </div>,
    )
  }

  const { orders, delivered } = state.armory
  const { progress, customerWaiting } = snapshot.armory
  const free = snapshot.armory.capacity - orders.length
  const deliver = (order: ArmoryOrder) => {
    if (!engine.deliverOrder(order.id)) return
    const rarity = order.rarity ?? 'common'
    // The rarer the order, the bigger the payday.
    if (rarity === 'legendary') {
      sound.jackpot(false)
      haptics.play('jackpot')
    } else if (rarity === 'epic') {
      sound.chime()
      haptics.play('tier')
    } else {
      sound.collect()
      haptics.play('collect')
    }
    afterPaint(() => {
      pop(byTestId('gold-coins'), rarity === 'legendary' ? 2.6 : rarity === 'epic' ? 2.2 : 1.8)
      if (rarity === 'legendary' || rarity === 'epic') flash(byTestId('gold-coins'), 'rgba(255, 214, 110, 0.8)')
      dip(byTestId('ingots'))
    })
  }

  return content(
    <>
      <p className="side-panel__intro">
        {L(
          'Customers come as your forge works: every ingot your workers produce brings the next one closer, and each strike on the anvil adds a little more. From the Soldier on, they want their items made of copper, steel, gold and rarer metals, which your workers make once you discover them.',
          'Les clients viennent au rythme de votre forge : chaque lingot produit par vos ouvriers rapproche le suivant, et chaque coup sur l’enclume y ajoute un peu. À partir du Soldat, ils veulent des objets en cuivre, en acier, en or et en métaux plus rares, que vos ouvriers produisent une fois découverts.',
        )}
      </p>
      <ul className="order-list">
        {orders.map((order) => {
          const ironOk = canAfford(state.ingots, order.cost)
          const ready = canDeliverOrder(order, state.ingots, state.materials)
          const materialDef = order.material ? MATERIAL_INFO[order.material] : undefined
          const material = materialDef ? tMaterial(materialDef) : undefined
          const have = order.material ? getMaterialStock(state.materials, order.material) : 0
          const materialOk = !order.material || have >= (order.materialAmount ?? 0)
          const rarity = ORDER_RARITY_MAP[order.rarity ?? 'common']
          // A legendary piece is called by its name, with its story under it (v0.8.4).
          const legend = getOrderLegend(order)
          return (
            <li
              key={order.id}
              className={`order order--${rarity.id}${ready ? ' order--ready' : ''}`}
              data-testid="order"
              data-rarity={rarity.id}
            >
              <span className="slot">
                <Icon id={order.icon} size={42} />
              </span>
              <div className="order__body">
                <span className="order__client">
                  {ORDER_CLIENT_MAP[order.clientId]
                    ? tClient(order.clientId, ORDER_CLIENT_MAP[order.clientId].name)
                    : L('Customer', 'Client')}
                  {rarity.id !== 'common' && (
                    <span className={`order__rarity order__rarity--${rarity.id}`}>
                      {legend ? tRareItem(rarity.id, rarity.name, order.itemName) : tRarity(rarity.id, rarity.name)}
                    </span>
                  )}
                </span>
                <h3 className="order__item" data-testid={legend ? `order-legend-${order.id}` : undefined}>
                  {legend ? tLegend(legend).name : tItem(order.itemName)}
                </h3>
                {legend && <p className="order__lore">{tLegend(legend).lore}</p>}
                <div className="order__terms">
                  <span className={`price${ironOk ? '' : ' price--short'}`} title={L(`${formatNumber(order.cost)} iron ingots`, `${formatNumber(order.cost)} lingots de fer`)}>
                    <Icon id="iron" size={18} />
                    {formatCompact(order.cost)}
                  </span>
                  {material && (
                    <span
                      className={`price price--material${materialOk ? '' : ' price--short'}`}
                      title={L(
                        `${formatNumber(order.materialAmount ?? 0)} ${material.resource.toLowerCase()} (you have ${formatNumber(have)})`,
                        `${formatNumber(order.materialAmount ?? 0)} ${material.resource.toLowerCase()} (vous en avez ${formatNumber(have)})`,
                      )}
                      data-testid={`order-material-${order.id}`}
                    >
                      <Icon id={material.icon} size={18} />
                      {formatCompact(order.materialAmount ?? 0)}
                    </span>
                  )}
                  <span className="order__arrow" aria-hidden="true">
                    {L('for', 'pour')}
                  </span>
                  <span className="price price--coins" title={L(
                      `${getOrderReward(order.reward, state.anvil, snapshot.legacy.boosts.orderCoins)} Gold Coins`,
                      `${getOrderReward(order.reward, state.anvil, snapshot.legacy.boosts.orderCoins)} pièces d’or`,
                    )}>
                    <Icon id="goldCoin" size={18} />
                    {getOrderReward(order.reward, state.anvil, snapshot.legacy.boosts.orderCoins)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="button button--buy"
                disabled={!ready}
                onClick={() => deliver(order)}
                data-testid={`deliver-${order.id}`}
              >
                {L('Deliver', 'Livrer')}
              </button>
            </li>
          )
        })}
        {Array.from({ length: free }, (_, i) => (
          <li key={`free-${i}`} className="order order--empty">
            {i === 0 ? (
              <>
                <span className="order__waiting">
                  {L('Next customer ', 'Prochain client ')}
                  <strong data-testid="reputation">{L(`${Math.floor(progress * 100)}%`, `${Math.floor(progress * 100)} %`)}</strong>
                </span>
                <span
                  className="progress progress--reputation"
                  role="progressbar"
                  aria-label={L('Next customer', 'Prochain client')}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.floor(progress * 100)}
                >
                  <span className="progress__fill" style={{ width: `${progress * 100}%` }} />
                </span>
              </>
            ) : (
              <span className="order__waiting">{L('Free slot', 'Place libre')}</span>
            )}
          </li>
        ))}
      </ul>
      <p className="side-panel__footnote">
        {free > 0
          ? L(
              `Your workers keep bringing customers while you are away, up to ${
                ['three', 'four', 'five'][snapshot.armory.capacity - 3] ?? snapshot.armory.capacity
              } orders.`,
              `Vos ouvriers continuent d’attirer des clients pendant votre absence, jusqu’à ${
                ['trois', 'quatre', 'cinq'][snapshot.armory.capacity - 3] ?? snapshot.armory.capacity
              } commandes.`,
            )
          : customerWaiting
            ? L(
                'The board is full and a customer is waiting outside: deliver an order to let them in.',
                'Le tableau est plein et un client attend dehors : livrez une commande pour le faire entrer.',
              )
            : L(
                'The board is full. Deliver an order to make room for the next customer.',
                'Le tableau est plein. Livrez une commande pour faire de la place au prochain client.',
              )}{' '}
        {delivered > 0 && L(`${delivered} delivered so far.`, `${delivered} livrées jusqu’ici.`)}
      </p>
    </>,
  )
}
