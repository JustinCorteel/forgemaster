import { useState } from 'react'
import { RELIC_MAP, RELICS } from '../data/relics'
import type { GameState } from '../types/game'
import { L } from '../i18n'
import { tRelic } from '../i18n/data'
import { describeRelic } from '../systems/relics'
import { Icon } from './Icon'

/**
 * The relic case (v0.7): twelve velvet slots, the found relics shining, the others as dark
 * shapes. Tap one to read it. Relics belong to the lineage: passing the forge on keeps them.
 */
export function RelicPanel({ state, armoryOpen }: { state: GameState; armoryOpen: boolean }) {
  const found = state.legacy.relics
  const [picked, setPicked] = useState<string | null>(null)
  if (!armoryOpen && found.length === 0) return null
  const shown = picked && RELIC_MAP[picked] ? tRelic(RELIC_MAP[picked]) : null
  const isFound = (id: string) => found.includes(id)
  return (
    <section className="panel relics" aria-labelledby="relics-title" data-testid="relics">
      <div className="panel__head">
        <h2 className="panel__title" id="relics-title">
          {L('Relics', 'Reliques')}
        </h2>
        <span className="panel__count" data-testid="relics-count">
          {L(`${found.length} of ${RELICS.length}`, `${found.length} sur ${RELICS.length}`)}
        </span>
      </div>
      <ul className="relic-grid">
        {RELICS.map((entry) => {
          const def = tRelic(entry)
          const have = isFound(def.id)
          return (
            <li key={def.id}>
              <button
                type="button"
                className={`relic${have ? ' relic--found' : ''}${picked === def.id ? ' relic--picked' : ''}`}
                onClick={() => setPicked(picked === def.id ? null : def.id)}
                aria-pressed={picked === def.id}
                aria-label={have ? `${def.name}: ${describeRelic(def)}` : L('A relic not found yet', 'Une relique pas encore trouvée')}
                title={have ? `${def.name}: ${describeRelic(def)}` : L('Not found yet', 'Pas encore trouvée')}
                data-testid={`relic-${def.id}`}
              >
                <Icon id={def.icon} size={40} />
              </button>
            </li>
          )
        })}
      </ul>
      <p className="relic-note" aria-live="polite">
        {shown ? (
          isFound(shown.id) ? (
            <>
              <strong>{shown.name}</strong> {describeRelic(shown)}. <em>{shown.lore}</em>
            </>
          ) : (
            L(
              'Not found yet. Legendary orders and Starfalls sometimes bring one.',
              'Pas encore trouvée. Les commandes légendaires et les Étoiles filantes en apportent parfois une.',
            )
          )
        ) : found.length === 0 ? (
          L(
            'Legendary orders and Starfalls sometimes bring a relic. Your whole lineage keeps them.',
            'Les commandes légendaires et les Étoiles filantes apportent parfois une relique. Toute votre lignée les garde.',
          )
        ) : (
          L('Tap a relic to read it. Your whole lineage keeps them.', 'Touchez une relique pour la lire. Toute votre lignée les garde.')
        )}
      </p>
    </section>
  )
}
