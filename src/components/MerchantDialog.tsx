import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import { SCROLL_MAP } from '../data/merchant'
import { L } from '../i18n'
import { tScroll } from '../i18n/data'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import { Icon } from './Icon'
import { Modal } from './Modal'

type Offer = NonNullable<GameSnapshot['merchant']['offer']>

const RARITY_LABEL = {
  common: () => L('Common', 'Commun'),
  rare: () => L('Rare', 'Rare'),
  epic: () => L('Epic', 'Épique'),
} as const

/** The wandering merchant's table: three scrolls, take one. */
export function MerchantDialog({ offer, engine, onClose }: { offer: Offer; engine: GameEngine; onClose: () => void }) {
  const take = (id: string) => {
    const result = engine.chooseScroll(id)
    if (!result) return
    if (result.won === false) sound.purchase()
    else sound.chime()
    haptics.play('collect')
    onClose()
  }
  return (
    <Modal
      title={L('The wandering merchant', 'Le marchand ambulant')}
      wide
      onEscape={onClose}
      actions={
        <button type="button" className="button button--quiet-dark" onClick={onClose}>
          {L('Decide later', 'Décider plus tard')}
        </button>
      }
    >
      <p>
        {L(
          'Three scrolls on your workbench. Take one: the merchant packs up the others and moves on.',
          'Trois parchemins sur votre établi. Prenez-en un : le marchand remballe les autres et reprend la route.',
        )}
      </p>
      <ul className="scroll-cards">
        {offer.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              className={`scroll-card scroll-card--${s.rarity}`}
              onClick={() => take(s.id)}
              data-testid={`scroll-${s.id}`}
            >
              <span className="scroll-card__rarity">{RARITY_LABEL[s.rarity]()}</span>
              <span className="scroll-card__icon">
                <Icon id={s.icon} size={44} />
              </span>
              <span className="scroll-card__name">{SCROLL_MAP[s.id] ? tScroll(SCROLL_MAP[s.id]).name : s.name}</span>
              <span className="scroll-card__text">{s.text}</span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  )
}
