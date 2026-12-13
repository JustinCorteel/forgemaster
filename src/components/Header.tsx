import type { GameSnapshot } from '../systems/engine'
import { isSectionOpen } from '../systems/guide'
import { GAME_VERSION } from '../systems/saveSystem'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { getLang, L, setLang } from '../i18n'
import { formatAgo, formatPercent, formatRate, formatSteadyNumber, formatSteadyRate, formatSteadyShort, formatTimes } from '../utils/format'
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
  /** v0.9: the balance opens the production sheet. */
  onOpenProduction: () => void
  /** v0.10: the smith's journal (guide, stats, lineage). */
  onOpenJournal: () => void
}

/** The compact phone header (see phone.css): long numbers there use the short form ("5.00M"). */
const PHONE_HEADER = '(max-width: 640px) and (min-height: 560px)'

function subscribePhone(onChange: () => void): () => void {
  const query = window.matchMedia?.(PHONE_HEADER)
  query?.addEventListener('change', onChange)
  return () => query?.removeEventListener('change', onChange)
}

function useCompactHeader(): boolean {
  return useSyncExternalStore(
    subscribePhone,
    () => window.matchMedia?.(PHONE_HEADER).matches ?? false,
    () => false,
  )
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
  onOpenProduction,
  onOpenJournal,
}: Props) {
  const { state, effectiveProduction, strikeValue } = snapshot
  const compact = useCompactHeader()
  const big = compact ? formatSteadyShort : formatSteadyNumber
  const boosted = effectiveProduction > state.productionPerSecond + 1e-9
  const [menuWanted, setSettingsOpen] = useState(false)
  // The menu only exists on a phone: turned wide, the switches are back in the toolbar.
  const settingsOpen = compact && menuWanted
  const settingsRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!settingsOpen) return
    // A tap anywhere else, or Escape, closes the menu; the switches inside keep it open.
    const onDown = (event: PointerEvent) => {
      if (!settingsRef.current?.contains(event.target as Node)) setSettingsOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSettingsOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [settingsOpen])
  const on = L('on', 'activés')
  const off = L('off', 'coupés')
  const switches = (
    <>
      <button
        type="button"
        className="icon-button"
        onClick={onToggleSound}
        aria-pressed={soundOn}
        aria-label={
          soundOn ? L('Mute sound effects', 'Couper les effets sonores') : L('Turn sound effects on', 'Activer les effets sonores')
        }
        title={
          soundOn
            ? L('Mute sound effects (the music has its own button)', 'Couper les effets sonores (la musique a son propre bouton)')
            : L('Turn sound effects on', 'Activer les effets sonores')
        }
        data-testid="toggle-sound"
      >
        <UiGlyph name={soundOn ? 'soundOn' : 'soundOff'} />
        <SwitchLabel name={L('Sound effects', 'Effets sonores')} state={soundOn ? on : off} />
      </button>
      <button
        type="button"
        className="icon-button"
        onClick={onToggleMusic}
        aria-pressed={musicOn}
        aria-label={musicOn ? L('Turn music off', 'Couper la musique') : L('Turn music on', 'Activer la musique')}
        title={musicOn ? L('Turn music off', 'Couper la musique') : L('Turn music on', 'Activer la musique')}
        data-testid="toggle-music"
      >
        <UiGlyph name={musicOn ? 'music' : 'musicOff'} />
        <SwitchLabel name={L('Music', 'Musique')} state={musicOn ? L('on', 'activée') : L('off', 'coupée')} />
      </button>
      {haptics.supported && haptics.blocked && (
        <button
          type="button"
          className="icon-button icon-button--blocked"
          onClick={onHapticsBlocked}
          aria-label={L('Vibration is blocked here: tap to see why', 'Les vibrations sont bloquées ici : touchez pour savoir pourquoi')}
          title={L('Vibration is blocked here', 'Les vibrations sont bloquées ici')}
          data-testid="toggle-haptics"
          data-blocked="true"
        >
          <UiGlyph name="vibrateOff" />
          <SwitchLabel name={L('Vibration', 'Vibrations')} state={L('blocked here', 'bloquées ici')} />
        </button>
      )}
      {haptics.supported && !haptics.blocked && (
        <button
          type="button"
          className="icon-button"
          onClick={haptics.toggle}
          aria-pressed={haptics.enabled}
          aria-label={haptics.enabled ? L('Turn vibration off', 'Couper les vibrations') : L('Turn vibration on', 'Activer les vibrations')}
          title={haptics.enabled ? L('Turn vibration off', 'Couper les vibrations') : L('Turn vibration on', 'Activer les vibrations')}
          data-testid="toggle-haptics"
        >
          <UiGlyph name={haptics.enabled ? 'vibrate' : 'vibrateOff'} />
          <SwitchLabel name={L('Vibration', 'Vibrations')} state={haptics.enabled ? L('on', 'activées') : L('off', 'coupées')} />
        </button>
      )}
      <LanguageButton />
    </>
  )
  return (
    <header className="panel header">
      <div className="brand">
        <h1 className="brand__title">FORGEMASTER</h1>
        <button
          type="button"
          className="brand__version"
          onClick={onOpenNotes}
          title={L("What's new", 'Nouveautés')}
          data-testid="open-notes"
        >
          {L('Prototype', 'Prototype')} {GAME_VERSION}
          {snapshot.legacy.generation > 1 && L(`, generation ${snapshot.legacy.generation}`, `, génération ${snapshot.legacy.generation}`)}
        </button>
      </div>

      {/* v0.9: the production per second sits under the balance; a tap shows where it comes from. */}
      <button
        type="button"
        className="balance"
        onClick={onOpenProduction}
        title={L('See where your ingots come from', 'Voir d’où viennent vos lingots')}
        data-testid="open-production"
      >
        <span className="balance__icon">
          <Icon id="iron" size={46} />
        </span>
        <span className="balance__figures">
          <RollingNumber as="span" className="balance__value" testId="ingots" value={state.ingots} format={big} />
          <span className={`balance__rate${boosted ? ' balance__rate--boosted' : ''}`}>
            +<RollingNumber as="span" testId="per-second" value={effectiveProduction} format={formatSteadyRate} />
            {/* "/s" on a phone, the words on wider screens */}
            <span className="balance__short">/s</span>
            <span className="balance__label">{L(' ingots per second', ' lingots par seconde')}</span>
            <RateFloats perSecond={state.productionPerSecond} />
            {/* v0.12: the quality of the iron from grandfather's mine */}
            {state.mine.open && snapshot.mine.flow.ironEffect > 1.0005 && (
              <span
                className="balance__iron"
                data-testid="header-iron"
                title={L(
                  `Iron from grandfather’s mine: artisans ${formatTimes(snapshot.mine.flow.iron.raw.multiplier)}, machines ${formatTimes(snapshot.mine.flow.iron.quality.multiplier)}`,
                  `Fer de la mine de grand-père : artisans ${formatTimes(snapshot.mine.flow.iron.raw.multiplier)}, machines ${formatTimes(snapshot.mine.flow.iron.quality.multiplier)}`,
                )}
              >
                {L('Iron', 'Fer')} {formatTimes(snapshot.mine.flow.ironEffect)}
              </span>
            )}
          </span>
        </span>
      </button>

      <div className="purses">
        {(isSectionOpen(state, 'armory') || isSectionOpen(state, 'tools') || state.goldCoins > 0) && (
          <div
            className="coins"
            title={L('Gold Coins: earned at the armory, spent on tools', 'Pièces d’or : gagnées à l’armurerie, dépensées en outils')}
          >
            <Icon id="goldCoin" size={34} />
            <div>
              <RollingNumber as="div" className="coins__value" testId="gold-coins" value={state.goldCoins} format={formatSteadyNumber} />
              <div className="coins__label">{L('gold coins', 'pièces d’or')}</div>
            </div>
          </div>
        )}

        {state.legacy.totalEmbers > 0 && (
          <div
            className="coins coins--embers"
            title={L(
              `Legendary Embers to spend. Each one your line has earned adds ${formatPercent(snapshot.legacy.boosts.perEmber)} to production and to your blow, spent or not`,
              `Braises légendaires à dépenser. Chaque Braise gagnée par votre lignée ajoute ${formatPercent(snapshot.legacy.boosts.perEmber)} à la production et à votre frappe, dépensée ou non`,
            )}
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
              <div className="coins__label">{L('embers', 'braises')}</div>
            </div>
          </div>
        )}
      </div>

      <dl className="stats">
        <div className="stat stat--total">
          <dt>{L('Total produced', 'Total produit')}</dt>
          <RollingNumber as="dd" testId="total-produced" value={state.totalProduced} format={big} />
        </div>
        <div className="stat stat--click">
          <dt>{L('Click power', 'Par coup')}</dt>
          <dd data-testid="click-power">{formatRate(strikeValue)}</dd>
        </div>
      </dl>

      <div className="header__actions">
        <SaveIndicator snapshot={snapshot} />
        {compact ? (
          // v0.10.1: on a phone, the switches sit behind one button, so the balance keeps its room.
          <div className="header__settings" ref={settingsRef}>
            <button
              type="button"
              className="icon-button"
              onClick={() => setSettingsOpen((open) => !open)}
              aria-expanded={settingsOpen}
              aria-controls="header-settings-menu"
              aria-label={L('Settings: sound, music, vibration, language', 'Réglages : son, musique, vibrations, langue')}
              title={L('Settings', 'Réglages')}
              data-testid="open-settings"
            >
              <UiGlyph name="settings" />
            </button>
            {settingsOpen && (
              <div className="header__settings-menu" id="header-settings-menu" role="group" aria-label={L('Settings', 'Réglages')}>
                {switches}
              </div>
            )}
          </div>
        ) : (
          switches
        )}
        <button
          type="button"
          className="icon-button"
          onClick={onOpenJournal}
          aria-label={L('Journal: guide, stats and lineage', 'Journal : guide, statistiques et lignée')}
          title={L(
            'Journal: how the forge works, your stats, your lineage',
            'Journal : comment marche la forge, vos statistiques, votre lignée',
          )}
          data-testid="open-journal"
        >
          <UiGlyph name="journal" />
        </button>
        <button
          type="button"
          className="button button--quiet header__saves"
          onClick={onOpenSaves}
          aria-label={L('Save and load', 'Sauvegarde')}
          data-testid="open-saves"
        >
          <span className="header__saves-glyph">
            <UiGlyph name="save" />
          </span>
          <span className="header__saves-label">{L('Save & load', 'Sauvegarde')}</span>
        </button>
      </div>
    </header>
  )
}

/** Each switch's name and state, written out in the phone's settings menu (hidden on a wide screen). */
function SwitchLabel({ name, state }: { name: string; state: string }) {
  return (
    <span className="header__switch-text">
      <span>{name}</span>
      <span className="header__switch-state">{state}</span>
    </span>
  )
}

/** v0.8.5: English or French. Shows the language in use; a tap switches to the other one. */
function LanguageButton() {
  const fr = getLang() === 'fr'
  return (
    <button
      type="button"
      className="icon-button icon-button--lang"
      onClick={() => setLang(fr ? 'en' : 'fr')}
      aria-label={fr ? 'Langue : français. Passer en anglais' : 'Language: English. Switch to French'}
      title={fr ? 'Langue : français. Passer en anglais (English)' : 'Language: English. Switch to French (Français)'}
      data-testid="toggle-language"
      data-lang={fr ? 'fr' : 'en'}
    >
      <span className="header__lang-code">{fr ? 'FR' : 'EN'}</span>
      <SwitchLabel name={fr ? 'Langue' : 'Language'} state={fr ? 'français' : 'English'} />
    </button>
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
            ? L('Also saved to your Claude account', 'Aussi enregistré sur votre compte Claude')
            : cloud.state === 'connecting'
              ? L('Connecting to your Claude account', 'Connexion à votre compte Claude')
              : (cloud.message ?? L('Cloud save unavailable', 'Sauvegarde en ligne indisponible'))
        }
      >
        <UiGlyph name={cloudOn || cloud.state === 'connecting' ? 'cloud' : 'cloudOff'} size={18} />
      </span>
    )
  if (!saveStatus.persistent && !cloudOn) {
    return (
      <span className="save-indicator save-indicator--warn">
        {cloudMark}
        {L('Not saved in this browser', 'Non enregistré dans ce navigateur')}
      </span>
    )
  }
  if (!saveStatus.ok && !cloudOn) {
    return (
      <span className="save-indicator save-indicator--warn" title={saveStatus.error}>
        {cloudMark}
        {L('Last save failed', 'Échec de la dernière sauvegarde')}
      </span>
    )
  }
  const at = saveStatus.persistent ? saveStatus.lastSavedAt : cloud.lastSyncedAt
  return (
    <span className="save-indicator" data-testid="save-indicator">
      {cloudMark}
      {at === null ? L('Not saved yet', 'Pas encore enregistré') : L(`Saved ${formatAgo(now - at)}`, `Enregistré ${formatAgo(now - at)}`)}
    </span>
  )
}

/**
 * v0.9: "+9%" rises from the production after a purchase makes the forge faster, so you see what
 * you just bought do its work. Production only goes up by buying (or a merchant's blessing).
 */
function RateFloats({ perSecond }: { perSecond: number }) {
  const before = useRef(perSecond)
  const next = useRef(0)
  const [floats, setFloats] = useState<{ id: number; text: string }[]>([])

  useEffect(() => {
    const was = before.current
    before.current = perSecond
    if (perSecond <= was * 1.0005 + 1e-9) return
    const text = was > 1e-9 ? `+${formatPercent(perSecond / was - 1, perSecond / was - 1 < 0.0995 ? 1 : 0)}` : `+${formatRate(perSecond)}/s`
    const id = ++next.current
    setFloats((list) => [...list.slice(-2), { id, text }])
    const timer = window.setTimeout(() => setFloats((list) => list.filter((f) => f.id !== id)), 1400)
    return () => window.clearTimeout(timer)
  }, [perSecond])

  return (
    <span className="rate-floats" aria-hidden="true">
      {floats.map((f) => (
        <span key={f.id} className="rate-float" data-testid="rate-float">
          {f.text}
        </span>
      ))}
    </span>
  )
}
