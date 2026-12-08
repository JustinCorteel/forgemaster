import { useEffect, useRef, useState } from 'react'
import { RELIC_MAP } from '../data/relics'
import { L } from '../i18n'
import { tRelic } from '../i18n/data'
import { describeRelic } from '../systems/relics'
import { Icon } from './Icon'

/**
 * A relic was found (v0.7): it rises over the forge in a halo with its name, for a few seconds.
 * Shown once per find, whatever brought it (a Starfall or a legendary order). Tap to dismiss.
 */
export function RelicBanner({ found }: { found: { id: string; seq: number } | null }) {
  const [shown, setShown] = useState<{ id: string; seq: number } | null>(null)
  const seen = useRef(found?.seq ?? 0)

  useEffect(() => {
    if (!found || found.seq === seen.current) return
    seen.current = found.seq
    setShown(found)
    const timer = window.setTimeout(() => setShown(null), 4700)
    return () => window.clearTimeout(timer)
  }, [found])

  const def = shown ? RELIC_MAP[shown.id] : null
  if (!shown || !def) return null
  return (
    <button
      key={shown.seq}
      type="button"
      className="relic-banner"
      onClick={() => setShown(null)}
      data-testid="relic-banner"
    >
      <span className="relic-banner__halo" aria-hidden="true" />
      <span className="relic-banner__icon">
        <Icon id={def.icon} size={92} />
      </span>
      <span className="relic-banner__label">{L('Relic found', 'Relique trouvée')}</span>
      <span className="relic-banner__name">{tRelic(def).name}</span>
      <span className="relic-banner__effect">{describeRelic(def)}</span>
    </button>
  )
}
