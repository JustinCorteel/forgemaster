import { useEffect, useRef } from 'react'
import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import type { Toast } from '../types/game'
import { Icon } from './Icon'

const KICKER: Record<Toast['kind'], string> = {
  achievement: 'Achievement unlocked',
  milestone: 'New material',
  event: 'Event',
  order: 'New customer at the armory',
  anvil: 'Anvil reforged',
  legacy: 'The forge passes on',
  merchant: 'A merchant at the door',
  jackpot: 'Lucky strike',
  relic: 'Relic found, kept by your whole lineage',
  legend: 'A legend leaves your forge',
  info: 'Notice',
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
                ? `${t.rarity === 'epic' ? 'An epic' : 'A legendary'} customer at the armory`
                : KICKER[t.kind]}
            </span>
            <span className="toast__title">{t.title}</span>
            <span className="toast__text">{t.text}</span>
          </span>
        </button>
      ))}
    </div>
  )
}
