import type { GameSnapshot } from '../systems/engine'
import { GAME_VERSION } from '../systems/saveSystem'
import { useSyncExternalStore } from 'react'
import { formatAgo, formatRate, formatSteadyNumber, formatSteadyRate, formatSteadyShort } from '../utils/format'
import { Icon, UiGlyph } from './Icon'
import { RollingNumber } from './RollingNumber'

interface Props {
  snapshot: GameSnapshot
  soundOn: boolean
  onToggleSound: () => void
  musicOn: boolean
  onToggleMusic: () => void
  haptics: { supported: boolean; blocked: boolean; enabled: boolean; toggle: () => void }
  /** Tapped the vibration switch where vibration is blocked: say why. */
  onHapticsBlocked: () => void
  onOpenSaves: () => void
  /** v0.7.8: the version opens the patch notes. */
  onOpenNotes: () => void
}

/** The compact phone header (see phone.css): long numbers there use the short form ("5.00M"). */
const PHONE_HEADER = '(max-width: 640px) and (min-height: 560px)'

function subscribePhone(onChange: () => void): () => void {
  const query = window.matchMedia?.(PHONE_HEADER)
  query?.addEventListener('change', onChange)
  return () => query?.removeEventListener('change', onChange)
}

function useCompactHeader(): boolean {
  return useSyncExternalStore(subscribePhone, () => window.matchMedia?.(PHONE_HEADER).matches ?? false, () => false)
}

export function Header({
  snapshot,
  soundOn,
  onToggleSound,
  musicOn,
  onToggleMusic,
  haptics,
  onHapticsBlocked,
  onOpenSaves,
  onOpenNotes,
}: Props) {
  const { state, effectiveProduction, strikeValue } = snapshot
  const compact = useCompactHeader()
  const big = compact ? formatSteadyShort : formatSteadyNumber
  const boosted = effectiveProduction > state.productionPerSecond + 1e-9
  return (
    <header className="panel header">
      <div className="brand">
        <h1 className="brand__title">FORGEMASTER</h1>
        <button type="button" className="brand__version" onClick={onOpenNotes} title="What's new" data-testid="open-notes">
          Prototype {GAME_VERSION}
          {snapshot.legacy.generation > 1 && `, generation ${snapshot.legacy.generation}`}
        </button>
      </div>

      <div className="balance">
        <span className="balance__icon">
          <Icon id="iron" size={46} />
        </span>
        <div>
          <RollingNumber as="div" className="balance__value" testId="ingots" value={state.ingots} format={big} />
          <div className="balance__label">iron ingots</div>
        </div>
      </div>

      <div className="purses">
        {(snapshot.armory.unlocked || state.goldCoins > 0) && (
          <div className="coins" title="Gold Coins: earned at the armory, spent on tools">
            <Icon id="goldCoin" size={34} />
            <div>
              <RollingNumber
                as="div"
                className="coins__value"
                testId="gold-coins"
                value={state.goldCoins}
                format={formatSteadyNumber}
              />
              <div className="coins__label">gold coins</div>
            </div>
          </div>
        )}

        {state.legacy.totalEmbers > 0 && (
          <div
            className="coins coins--embers"
            title={`Legendary Embers to spend. Each one your line has earned adds ${Math.round(snapshot.legacy.boosts.perEmber * 100)}% to production and to your blow, spent or not`}
          >
            <Icon id="ember" size={34} />
            <div>
              <RollingNumber
                as="div"
                className="coins__value"
                testId="header-embers"
                value={state.legacy.embers}
                format={formatSteadyNumber}
              />
              <div className="coins__label">embers</div>
            </div>
          </div>
        )}
      </div>

      <dl className="stats">
        <div className="stat stat--total">
          <dt>Total produced</dt>
          <RollingNumber as="dd" testId="total-produced" value={state.totalProduced} format={big} />
        </div>
        <div className={`stat stat--rate${boosted ? ' stat--boosted' : ''}`}>
          <dt>Per second</dt>
          <RollingNumber as="dd" testId="per-second" value={effectiveProduction} format={formatSteadyRate} />
        </div>
        <div className="stat stat--click">
          <dt>Click power</dt>
          <dd data-testid="click-power">{formatRate(strikeValue)}</dd>
        </div>
      </dl>

      <div className="header__actions">
        <SaveIndicator snapshot={snapshot} />
        <button
          type="button"
          className="icon-button"
          onClick={onToggleSound}
          aria-pressed={soundOn}
          aria-label={soundOn ? 'Mute sound effects' : 'Turn sound effects on'}
          title={soundOn ? 'Mute sound effects (the music has its own button)' : 'Turn sound effects on'}
          data-testid="toggle-sound"
        >
          <UiGlyph name={soundOn ? 'soundOn' : 'soundOff'} />
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={onToggleMusic}
          aria-pressed={musicOn}
          aria-label={musicOn ? 'Turn music off' : 'Turn music on'}
          title={musicOn ? 'Turn music off' : 'Turn music on'}
          data-testid="toggle-music"
        >
          <UiGlyph name={musicOn ? 'music' : 'musicOff'} />
        </button>
        {haptics.supported && haptics.blocked && (
          <button
            type="button"
            className="icon-button icon-button--blocked"
            onClick={onHapticsBlocked}
            aria-label="Vibration is blocked here: tap to see why"
            title="Vibration is blocked here"
            data-testid="toggle-haptics"
            data-blocked="true"
          >
            <UiGlyph name="vibrateOff" />
          </button>
        )}
        {haptics.supported && !haptics.blocked && (
          <button
            type="button"
            className="icon-button"
            onClick={haptics.toggle}
            aria-pressed={haptics.enabled}
            aria-label={haptics.enabled ? 'Turn vibration off' : 'Turn vibration on'}
            title={haptics.enabled ? 'Turn vibration off' : 'Turn vibration on'}
            data-testid="toggle-haptics"
          >
            <UiGlyph name={haptics.enabled ? 'vibrate' : 'vibrateOff'} />
          </button>
        )}
        <button
          type="button"
          className="button button--quiet header__saves"
          onClick={onOpenSaves}
          aria-label="Save and load"
          data-testid="open-saves"
        >
          <span className="header__saves-glyph">
            <UiGlyph name="save" />
          </span>
          <span className="header__saves-label">Save &amp; load</span>
        </button>
      </div>
    </header>
  )
}

function SaveIndicator({ snapshot }: { snapshot: GameSnapshot }) {
  const { saveStatus, now } = snapshot
  const cloud = saveStatus.cloud
  const cloudOn = cloud.state === 'ready' || cloud.state === 'saving'
  const cloudMark =
    cloud.state === 'off' ? null : (
      <span
        className={`save-indicator__cloud save-indicator__cloud--${cloud.state}`}
        title={
          cloudOn
            ? 'Also saved to your Claude account'
            : cloud.state === 'connecting'
              ? 'Connecting to your Claude account'
              : (cloud.message ?? 'Cloud save unavailable')
        }
      >
        <UiGlyph name={cloudOn || cloud.state === 'connecting' ? 'cloud' : 'cloudOff'} size={18} />
      </span>
    )
  if (!saveStatus.persistent && !cloudOn) {
    return (
      <span className="save-indicator save-indicator--warn">
        {cloudMark}
        Not saved in this browser
      </span>
    )
  }
  if (!saveStatus.ok && !cloudOn) {
    return (
      <span className="save-indicator save-indicator--warn" title={saveStatus.error}>
        {cloudMark}
        Last save failed
      </span>
    )
  }
  const at = saveStatus.persistent ? saveStatus.lastSavedAt : cloud.lastSyncedAt
  return (
    <span className="save-indicator" data-testid="save-indicator">
      {cloudMark}
      {at === null ? 'Not saved yet' : `Saved ${formatAgo(now - at)}`}
    </span>
  )
}
