import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import { ANVIL, ANVIL_FORMS, ANVIL_MAX_LEVEL } from '../data/anvil'
import { MILESTONES } from '../data/milestones'
import {
  describeAnvilPerk,
  getAnvilBlocker,
  getAnvilForm,
  getAnvilIronCost,
  getAnvilLevelCost,
  type AnvilBlocker,
} from '../systems/anvil'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import { getMaterialStock, isMaterialDiscovered } from '../systems/materials'
import { formatCompact, formatNumber, formatRate } from '../utils/format'
import { Icon } from './Icon'
import { afterPaint, bounce, byTestId, dip, flash, shake } from './juice'

const MATERIAL = Object.fromEntries(MILESTONES.map((m) => [m.id, m]))
const pct = (v: number) => `${Math.round(v * 100)}%`

/** Icon of the material a form is made of (iron for the first one). */
function formIcon(material: string | null): string {
  return material ? (MATERIAL[material]?.icon ?? 'iron') : 'iron'
}

const BLOCKER_TEXT: Record<Exclude<AnvilBlocker, 'max' | 'undiscovered'>, string> = {
  iron: 'Not enough iron yet.',
  material: 'Not enough material yet.',
  coins: 'Not enough Gold Coins yet.',
}

/** Anvil tab: the anvil you strike, reforged level by level with every resource of the forge. */
export function AnvilPanel({ snapshot, engine }: { snapshot: GameSnapshot; engine: GameEngine }) {
  const { state, anvil } = snapshot
  const level = state.anvil
  const form = getAnvilForm(level)
  const formIndex = ANVIL_FORMS.indexOf(form)
  const next = getAnvilLevelCost(level + 1)
  const ironCost = getAnvilIronCost(state)
  const blocker = getAnvilBlocker(state)

  const reforge = () => {
    const reshaping = next?.newForm ?? false
    if (!engine.upgradeAnvil()) return
    sound.strike(1.6, 1)
    sound.chime()
    haptics.play('tier')
    afterPaint(() => {
      const art = document.querySelector('.anvil-button')
      flash(art, reshaping ? 'rgba(255, 214, 140, 0.9)' : 'rgba(255, 180, 90, 0.6)')
      bounce(byTestId('anvil-current-icon'))
      flash(byTestId('anvil-current'))
      dip(byTestId('ingots'))
      if (reshaping) shake(document.querySelector('.forge__stage'), 5)
    })
  }

  const stats: { label: string; value: string }[] = [
    { label: 'All production', value: `×${formatRate(anvil.productionMultiplier)}` },
    { label: 'Your blow', value: `×${formatRate(anvil.strikeMultiplier)}` },
  ]
  if (anvil.share > 0) stats.push({ label: 'Each strike adds', value: `${pct(anvil.share)} of production` })
  if (anvil.critChance > 0)
    stats.push({ label: 'Critical strikes', value: `${pct(anvil.critChance)} chance, ×${anvil.critMultiplier}` })
  if (anvil.orderCoins > 0) stats.push({ label: 'Armory orders', value: `+${pct(anvil.orderCoins)} Gold Coins` })
  if (anvil.autoPerSecond > 0)
    stats.push({
      label: 'Strikes on its own',
      value: `${anvil.autoPerSecond}/s, +${formatRate(anvil.autoIncome)} ingots/s`,
    })

  const material = next?.material ? MATERIAL[next.material] : undefined
  const materialHave = next?.material ? getMaterialStock(state.materials, next.material) : 0

  return (
    <div className="side-panel__content side-panel__body" id="tab-anvil" role="tabpanel" aria-labelledby="tab-button-anvil">
      <p className="side-panel__intro">
        The heart of the forge. Every level adds {pct(ANVIL.productionPerLevel)} to all production and{' '}
        {pct(ANVIL.strikePerLevel)} to your blow; every {ANVIL.levelsPerForm} levels it is reshaped in a new metal
        with a new power.
      </p>

      <div className="anvil-current" data-testid="anvil-current">
        <span className="slot" data-testid="anvil-current-icon">
          <Icon id={formIcon(form.material)} size={44} />
        </span>
        <div className="anvil-current__body">
          <h3 className="anvil-current__name">{level === 0 ? 'Plain Iron Anvil' : form.name}</h3>
          <p className="anvil-current__level" data-testid="anvil-level">
            Level {level} of {ANVIL_MAX_LEVEL}
          </p>
          <dl className="anvil-stats">
            {stats.map((s) => (
              <div key={s.label} className="anvil-stats__row">
                <dt>{s.label}</dt>
                <dd>{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {next ? (
        <div className={`anvil-next${next.newForm ? ' anvil-next--form' : ''}${blocker === null ? ' anvil-next--ready' : ''}`}>
          <h3 className="anvil-next__title">
            {next.newForm ? `Reshape into the ${next.form.name}` : `Level ${next.level}`}
          </h3>
          <p className="anvil-next__effect">
            +{pct(ANVIL.productionPerLevel)} production, +{pct(ANVIL.strikePerLevel)} to your blow
            {next.newForm && (
              <>
                , and <strong>{describeAnvilPerk(next.form.perk).replace(/^./, (c) => c.toLowerCase())}</strong>
              </>
            )}
            .
          </p>
          {next.newForm && <p className="anvil-next__desc">{next.form.description}</p>}
          <div className="anvil-cost">
            <span
              className={`price${state.ingots + 1e-9 >= ironCost ? '' : ' price--short'}`}
              title={`${formatNumber(ironCost)} iron ingots`}
              data-testid="anvil-cost-iron"
            >
              <Icon id="iron" size={18} />
              {formatCompact(ironCost)}
              {ironCost < next.iron && <span className="anvil-cost__deal"> Light Hammer</span>}
            </span>
            {material && (
              <span
                className={`price price--material${materialHave >= next.materialAmount ? '' : ' price--short'}`}
                title={`${formatNumber(next.materialAmount)} ${material.resource.toLowerCase()} (you have ${formatNumber(materialHave)})`}
                data-testid="anvil-cost-material"
              >
                <Icon id={material.icon} size={18} />
                {formatCompact(materialHave)} / {formatCompact(next.materialAmount)}
              </span>
            )}
            {next.coins > 0 && (
              <span className={`price price--coins${state.goldCoins >= next.coins ? '' : ' price--short'}`}>
                <Icon id="goldCoin" size={18} />
                {next.coins}
              </span>
            )}
            <button
              type="button"
              className="button button--buy"
              disabled={blocker !== null}
              onClick={reforge}
              data-testid="anvil-upgrade"
            >
              {next.newForm ? 'Reshape' : 'Reforge'}
            </button>
          </div>
          {blocker === 'undiscovered' && material ? (
            <p className="anvil-next__hint">
              Discover {material.resource} first: it appears at {formatNumber(material.threshold)} ingots produced.
            </p>
          ) : blocker && blocker !== 'max' && blocker !== 'undiscovered' ? (
            <p className="anvil-next__hint">{BLOCKER_TEXT[blocker]}</p>
          ) : null}
        </div>
      ) : (
        <p className="anvil-next anvil-next--done">Your anvil is complete. Nothing in the world strikes harder.</p>
      )}

      <ol className="anvil-forms" aria-label="Anvil forms">
        {ANVIL_FORMS.map((f, i) => {
          const first = i * ANVIL.levelsPerForm + 1
          const reachedForms = level === 0 ? 0 : formIndex + 1
          const status = level >= first ? 'reached' : i === reachedForms ? 'next' : 'locked'
          const discovered = !f.material || isMaterialDiscovered(f.material, state.totalProduced)
          return (
            <li
              key={f.id}
              className={`anvil-form anvil-form--${status}${i === formIndex && level > 0 ? ' anvil-form--current' : ''}`}
              title={`${f.name} (levels ${first} to ${first + ANVIL.levelsPerForm - 1}): ${describeAnvilPerk(f.perk)}`}
              data-testid={`anvil-form-${f.id}`}
            >
              <span className="anvil-form__icon">
                {discovered ? <Icon id={formIcon(f.material)} size={30} /> : <Icon id="lock" size={22} />}
              </span>
              <span className="anvil-form__name">{discovered ? f.name.replace(' Anvil', '') : '?'}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
