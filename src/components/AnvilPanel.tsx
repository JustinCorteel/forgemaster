import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import { ANVIL, ANVIL_FORMS, ANVIL_MAX_LEVEL } from '../data/anvil'
import { MILESTONES } from '../data/milestones'
import { L } from '../i18n'
import { tAnvilForm, tAnvilFormShort, tMaterial } from '../i18n/data'
import { describeAnvilPerk, getAnvilBlocker, getAnvilForm, getAnvilIronCost, getAnvilLevelCost, type AnvilBlocker } from '../systems/anvil'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import { getMaterialStock, isMaterialDiscovered } from '../systems/materials'
import { formatCompact, formatNumber, formatPercent, formatRate } from '../utils/format'
import { AnvilIcon } from './anvilArt'
import { Icon } from './Icon'
import { GainTag } from './GainTag'
import { gainOfAnvil } from '../systems/preview'
import { afterPaint, bounce, byTestId, dip, flash, shake } from './juice'
import { confirmPurchase } from '../hooks/purchaseConfirm'
import { costCoins, costIngots, costMaterial, PURCHASE_VERBS } from '../i18n/purchase'

const MATERIAL = Object.fromEntries(MILESTONES.map((m) => [m.id, m]))
const pct = (v: number) => formatPercent(v)

const BLOCKER_TEXT: Record<Exclude<AnvilBlocker, 'max' | 'undiscovered'>, () => string> = {
  locked: () => L('Buy a first tool to open the anvil.', 'Achetez un premier outil pour ouvrir l’enclume.'),
  iron: () => L('Not enough iron yet.', 'Pas encore assez de fer.'),
  material: () => L('Not enough material yet.', 'Pas encore assez de matériau.'),
  coins: () => L('Not enough Gold Coins yet.', 'Pas encore assez de pièces d’or.'),
}

/** Anvil tab: the anvil you strike, reforged level by level with every resource of the forge. */
export function AnvilPanel({ snapshot, engine }: { snapshot: GameSnapshot; engine: GameEngine }) {
  const { state, anvil } = snapshot
  const level = state.anvil
  const form = tAnvilForm(getAnvilForm(level))
  const formIndex = ANVIL_FORMS.findIndex((f) => f.id === form.id)
  const next = getAnvilLevelCost(level + 1)
  const ironCost = getAnvilIronCost(state)
  const blocker = getAnvilBlocker(state)

  const reforge = () => {
    if (!next) return
    // v0.10.2: asks first, with every resource the level takes.
    const perk = next.newForm ? describeAnvilPerk(next.form.perk).replace(/^./, (c) => c.toLowerCase()) : null
    confirmPurchase(
      {
        name: next.newForm
          ? L(`Reshape into the ${nextForm?.name}`, `Refondre : ${nextForm?.name}`)
          : L(`Anvil, level ${next.level}`, `Enclume, niveau ${next.level}`),
        detail:
          L(
            `+${pct(ANVIL.productionPerLevel)} production, +${pct(ANVIL.strikePerLevel)} to your blow`,
            `+${pct(ANVIL.productionPerLevel)} de production, +${pct(ANVIL.strikePerLevel)} à votre frappe`,
          ) + (perk ? L(`, and ${perk}.`, `, et ${perk}.`) : '.'),
        gain: gainOfAnvil(state),
        costs: [
          costIngots(ironCost),
          ...(next.material && next.materialAmount > 0 ? [costMaterial(next.material, next.materialAmount)] : []),
          ...(next.coins > 0 ? [costCoins(next.coins)] : []),
        ],
        verb: next.newForm ? L('Reshape', 'Refondre') : PURCHASE_VERBS.reforge(),
      },
      reforgeNow,
    )
  }
  const reforgeNow = () => {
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
    { label: L('All production', 'Toute la production'), value: `×${formatRate(anvil.productionMultiplier)}` },
    { label: L('Your blow', 'Votre frappe'), value: `×${formatRate(anvil.strikeMultiplier)}` },
  ]
  if (anvil.share > 0)
    stats.push({
      label: L('Each strike adds', 'Chaque coup ajoute'),
      value: L(`${pct(anvil.share)} of production`, `${pct(anvil.share)} de la production`),
    })
  if (anvil.critChance > 0)
    stats.push({
      label: L('Critical strikes', 'Coups critiques'),
      value: L(
        `${pct(anvil.critChance)} chance, ×${anvil.critMultiplier}`,
        `${pct(anvil.critChance)} de chances, ×${anvil.critMultiplier}`,
      ),
    })
  if (anvil.orderCoins > 0)
    stats.push({
      label: L('Armory orders', 'Commandes de l’armurerie'),
      value: L(`+${pct(anvil.orderCoins)} Gold Coins`, `+${pct(anvil.orderCoins)} de pièces d’or`),
    })
  if (anvil.autoPerSecond > 0)
    stats.push({
      label: L('Strikes on its own', 'Frappe toute seule'),
      value: L(
        `${anvil.autoPerSecond}/s, +${formatRate(anvil.autoIncome)} ingots/s`,
        `${anvil.autoPerSecond}/s, +${formatRate(anvil.autoIncome)} lingots/s`,
      ),
    })

  const materialDef = next?.material ? MATERIAL[next.material] : undefined
  const material = materialDef ? tMaterial(materialDef) : undefined
  const nextForm = next ? tAnvilForm(next.form) : null
  const materialHave = next?.material ? getMaterialStock(state.materials, next.material) : 0

  return (
    <div className="side-panel__content side-panel__body" id="tab-anvil" role="tabpanel" aria-labelledby="tab-button-anvil">
      <p className="side-panel__intro">
        {L(
          `The heart of the forge. Every level adds ${pct(ANVIL.productionPerLevel)} to all production and ${pct(ANVIL.strikePerLevel)} to your blow; every ${ANVIL.levelsPerForm} levels it is reshaped in a new metal with a new power.`,
          `Le cœur de la forge. Chaque niveau ajoute ${pct(ANVIL.productionPerLevel)} à toute la production et ${pct(ANVIL.strikePerLevel)} à votre frappe ; tous les ${ANVIL.levelsPerForm} niveaux, elle est refondue dans un nouveau métal avec un nouveau pouvoir.`,
        )}
      </p>

      <div className="anvil-current" data-testid="anvil-current">
        <span className="slot" data-testid="anvil-current-icon">
          <AnvilIcon form={form.id} width={50} />
        </span>
        <div className="anvil-current__body">
          <h3 className="anvil-current__name">{level === 0 ? L('Plain Iron Anvil', 'Enclume de fer brute') : form.name}</h3>
          <p className="anvil-current__level" data-testid="anvil-level">
            {L(`Level ${level} of ${ANVIL_MAX_LEVEL}`, `Niveau ${level} sur ${ANVIL_MAX_LEVEL}`)}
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
            {next.newForm
              ? L(`Reshape into the ${nextForm?.name}`, `Refondre : ${nextForm?.name}`)
              : L(`Level ${next.level}`, `Niveau ${next.level}`)}
          </h3>
          <p className="anvil-next__effect">
            {L(
              `+${pct(ANVIL.productionPerLevel)} production, +${pct(ANVIL.strikePerLevel)} to your blow`,
              `+${pct(ANVIL.productionPerLevel)} de production, +${pct(ANVIL.strikePerLevel)} à votre frappe`,
            )}
            {next.newForm && (
              <>
                {L(', and ', ', et ')}
                <strong>{describeAnvilPerk(next.form.perk).replace(/^./, (c) => c.toLowerCase())}</strong>
              </>
            )}
            .
          </p>
          {next.newForm && <p className="anvil-next__desc">{nextForm?.description}</p>}
          <GainTag gain={gainOfAnvil(state)} testId="gain-anvil" />
          <div className="anvil-cost">
            <span
              className={`price${state.ingots + 1e-9 >= ironCost ? '' : ' price--short'}`}
              title={L(`${formatNumber(ironCost)} iron ingots`, `${formatNumber(ironCost)} lingots de fer`)}
              data-testid="anvil-cost-iron"
            >
              <Icon id="iron" size={18} />
              {formatCompact(ironCost)}
              {ironCost < next.iron && <span className="anvil-cost__deal"> {L('Light Hammer', 'Marteau léger')}</span>}
            </span>
            {material && (
              <span
                className={`price price--material${materialHave >= next.materialAmount ? '' : ' price--short'}`}
                title={L(
                  `${formatNumber(next.materialAmount)} ${material.resource.toLowerCase()} (you have ${formatNumber(materialHave)})`,
                  `${formatNumber(next.materialAmount)} ${material.resource.toLowerCase()} (vous en avez ${formatNumber(materialHave)})`,
                )}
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
            <button type="button" className="button button--buy" disabled={blocker !== null} onClick={reforge} data-testid="anvil-upgrade">
              {next.newForm ? L('Reshape', 'Refondre') : L('Reforge', 'Reforger')}
            </button>
          </div>
          {blocker === 'undiscovered' && material ? (
            <p className="anvil-next__hint">
              {L(
                `Discover ${material.resource} first: it appears at ${formatNumber(material.threshold)} ingots produced.`,
                `Découvrez d’abord le matériau ${material.resource} : il apparaît à ${formatNumber(material.threshold)} lingots produits.`,
              )}
            </p>
          ) : blocker && blocker !== 'max' && blocker !== 'undiscovered' ? (
            <p className="anvil-next__hint">{BLOCKER_TEXT[blocker]()}</p>
          ) : null}
        </div>
      ) : (
        <p className="anvil-next anvil-next--done">
          {L(
            'Your anvil is complete. Nothing in the world strikes harder.',
            'Votre enclume est achevée. Rien au monde ne frappe plus fort.',
          )}
        </p>
      )}

      <ol className="anvil-forms" aria-label={L('Anvil forms', 'Formes d’enclume')}>
        {ANVIL_FORMS.map((entry, i) => {
          const f = tAnvilForm(entry)
          const first = i * ANVIL.levelsPerForm + 1
          const reachedForms = level === 0 ? 0 : formIndex + 1
          const status = level >= first ? 'reached' : i === reachedForms ? 'next' : 'locked'
          const discovered = !f.material || isMaterialDiscovered(f.material, state.totalProduced)
          return (
            <li
              key={f.id}
              className={`anvil-form anvil-form--${status}${i === formIndex && level > 0 ? ' anvil-form--current' : ''}`}
              title={L(
                `${f.name} (levels ${first} to ${first + ANVIL.levelsPerForm - 1}): ${describeAnvilPerk(f.perk)}`,
                `${f.name} (niveaux ${first} à ${first + ANVIL.levelsPerForm - 1}) : ${describeAnvilPerk(f.perk)}`,
              )}
              data-testid={`anvil-form-${f.id}`}
            >
              <span className="anvil-form__icon">{discovered ? <AnvilIcon form={f.id} width={54} /> : <Icon id="lock" size={22} />}</span>
              <span className="anvil-form__name">{discovered ? tAnvilFormShort(entry) : '?'}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
