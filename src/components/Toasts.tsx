import { useEffect, useRef } from 'react'
import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import { L } from '../i18n'
import type { Toast } from '../types/game'
import { Icon } from './Icon'

const KICKER: Record<Toast['kind'], () => string> = {
  achievement: () => L('Achievement unlocked', 'Succès débloqué'),
  milestone: () => L('New material', 'Nouveau matériau'),
  event: () => L('Event', 'Événement'),
  order: () => L('New customer at the armory', 'Nouveau client à l’armurerie'),
  anvil: () => L('Anvil reforged', 'Enclume reforgée'),
  legacy: () => L('The forge passes on', 'La forge se transmet'),
  merchant: () => L('A merchant at the door', 'Un marchand à la porte'),
  jackpot: () => L('Lucky strike', 'Coup de chance'),
  relic: () => L('Relic found, kept by your whole lineage', 'Relique trouvée, gardée par toute votre lignée'),
  legend: () => L('A legend leaves your forge', 'Une légende quitte votre forge'),
  info: () => L('Notice', 'Avis'),
}

export function Toasts({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  const seen = useRef(new Set<number>())
  useEffect(() => {
    for (const t of toasts) {
      if (seen.current.has(t.id)) continue
      seen.current.add(t.id)
      if (t.kind === 'achievement' || t.kind === 'milestone') {
        sound.chime()
        haptics.play('achievement')
      } else if (t.kind === 'relic') {
        sound.jackpot(true)
        haptics.play('starfall')
      } else if (t.kind === 'order' && t.rarity === 'legendary') {
        // A legendary customer at the door: a fanfare.
        sound.record(true)
        haptics.play('record')
      } else if (t.kind === 'order' && t.rarity === 'epic') {
        sound.coin()
        haptics.play('coin')
      }
    }
  }, [toasts])

  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`toast toast--${t.kind}${t.rarity ? ` toast--${t.rarity}` : ''}`}
          onClick={() => onDismiss(t.id)}
        >
          <span className="toast__icon">
            <Icon id={t.icon} size={36} />
          </span>
          <span className="toast__body">
            <span className="toast__kicker">
              {t.kind === 'order' && (t.rarity === 'epic' || t.rarity === 'legendary')
                ? t.rarity === 'epic'
                  ? L('An epic customer at the armory', 'Un client épique à l’armurerie')
                  : L('A legendary customer at the armory', 'Un client légendaire à l’armurerie')
                : KICKER[t.kind]()}
            </span>
            <span className="toast__title">{t.title}</span>
            <span className="toast__text">{t.text}</span>
          </span>
        </button>
      ))}
    </div>
  )
}
