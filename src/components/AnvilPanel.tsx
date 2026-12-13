import { useState } from 'react'
import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import { ANVIL, ANVIL_FORMS, ANVIL_MAX_LEVEL, type AnvilFormDef } from '../data/anvil'
import { MILESTONES } from '../data/milestones'
import { L } from '../i18n'
import { tAnvilForm, tAnvilFormShort, tMaterial } from '../i18n/data'
import { describeAnvilPerk, getAnvilBlocker, getAnvilForm, getAnvilIronCost, getAnvilLevelCost, type AnvilBlocker } from '../systems/anvil'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import { getMaterialStock, isMaterialDiscovered } from '../systems/materials'
import { MINED_MATERIALS } from '../systems/mine'
import { MINE_LAYER_MAP } from '../data/mine'
import { formatCompact, formatNumber, formatPercent, formatRate } from '../utils/format'
import { AnvilIcon } from './anvilArt'
import { Icon, UiGlyph } from './Icon'
import { GainTag } from './GainTag'
import { Emphasize } from './Emphasize'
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
  const [shown, setShown] = useState<string | null>(null)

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

  // v0.10.3 (player feedback: "which anvil am I at, and how many levels to the next?"): where you are
  // in the current form, the next form and what it brings, the forms as a track you can tap, and
  // every power your anvil gives, the numbers that matter brought forward.
  const perForm = ANVIL.levelsPerForm
  const inForm = level === 0 ? 0 : ((level - 1) % perForm) + 1
  const nextFormIndex = level === 0 ? 0 : formIndex + 1
  const comingEntry = ANVIL_FORMS[nextFormIndex]
  const coming = comingEntry ? tAnvilForm(comingEntry) : null
  const comingAt = nextFormIndex * perForm + 1
  const levelsToComing = comingAt - level
  const comingMaterial = coming?.material ? tMaterial(MATERIAL[coming.material]) : undefined
  const currentShort = tAnvilFormShort(ANVIL_FORMS[formIndex])
  const nextShort = next ? tAnvilFormShort(getAnvilForm(next.level)) : ''
  const nextInForm = next ? ((next.level - 1) % perForm) + 1 : 0

  const reached = level === 0 ? [] : ANVIL_FORMS.slice(0, formIndex + 1)
  const shownEntry = ANVIL_FORMS.find((f) => f.id === shown)

  const materialDef = next?.material ? MATERIAL[next.material] : undefined
  const material = materialDef ? tMaterial(materialDef) : undefined
  const nextForm = next ? tAnvilForm(next.form) : null
  const materialHave = next?.material ? getMaterialStock(state.materials, next.material) : 0

  return (
    <div className="side-panel__content side-panel__body" id="tab-anvil" role="tabpanel" aria-labelledby="tab-button-anvil">
      <p className="side-panel__intro anvil-intro">
        <Emphasize
          text={L(
            `Each level: +${pct(ANVIL.productionPerLevel)} production, +${pct(ANVIL.strikePerLevel)} to your blow. Every ${perForm} levels, a new anvil with a power of its own.`,
            `Chaque niveau : +${pct(ANVIL.productionPerLevel)} de production, +${pct(ANVIL.strikePerLevel)} à votre frappe. Tous les ${perForm} niveaux, une nouvelle enclume avec son propre pouvoir.`,
          )}
        />
      </p>

      {/* Where you are */}
      <div className="anvil-current" data-testid="anvil-current">
        <span className="slot" data-testid="anvil-current-icon">
          <AnvilIcon form={form.id} width={50} />
        </span>
        <div className="anvil-current__body">
          <h3 className="anvil-current__name">{level === 0 ? L('Plain Iron Anvil', 'Enclume de fer brute') : form.name}</h3>
          <p className="anvil-current__level" data-testid="anvil-level">
            {L(`Level ${level} of ${ANVIL_MAX_LEVEL}`, `Niveau ${level} sur ${ANVIL_MAX_LEVEL}`)}
          </p>
          {level > 0 && (
            <p
              className="anvil-progress"
              data-testid="anvil-progress"
              aria-label={L(`${currentShort}: level ${inForm} of ${perForm}`, `${currentShort} : niveau ${inForm} sur ${perForm}`)}
            >
              <span className="anvil-progress__pips" aria-hidden="true">
                {Array.from({ length: perForm }, (_, i) => (
                  <span key={i} className={`anvil-progress__pip${i < inForm ? ' anvil-progress__pip--on' : ''}`} />
                ))}
              </span>
              <span className="anvil-progress__count">
                {inForm}/{perForm}
              </span>
            </p>
          )}
          {coming && (
            <p className="anvil-current__coming" data-testid="anvil-coming-line">
              {coming.name}{' '}
              <strong className="figure">
                {levelsToComing === 1
                  ? L('at the next level', 'au prochain niveau')
                  : L(`in ${levelsToComing} levels`, `dans ${levelsToComing} niveaux`)}
              </strong>
            </p>
          )}
          {level > 0 && (
            <p className="anvil-current__power" data-testid="anvil-power">
              <span className="anvil-current__power-label">{L('Its power: ', 'Son pouvoir : ')}</span>
              <Emphasize text={describeAnvilPerk(form.perk)} />
            </p>
          )}
        </div>
      </div>

      {/* The next level, to buy */}
      {next ? (
        <div className={`anvil-next${next.newForm ? ' anvil-next--form' : ''}${blocker === null ? ' anvil-next--ready' : ''}`}>
          <h3 className="anvil-next__title">
            <span>
              {next.newForm
                ? L(`Reshape into the ${nextForm?.name}`, `Refondre : ${nextForm?.name}`)
                : L(`Level ${next.level}`, `Niveau ${next.level}`)}
            </span>
            <span className="anvil-next__where" data-testid="anvil-next-where">
              {nextShort} {nextInForm}/{perForm}
            </span>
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
              {MINED_MATERIALS[material.id]
                ? L(
                    `Discover ${material.resource} first: it is in grandfather’s mine, at ${MINE_LAYER_MAP[MINED_MATERIALS[material.id].layer].depth} m.`,
                    `Découvrez d’abord le matériau ${material.resource} : il est dans la mine de grand-père, à ${MINE_LAYER_MAP[MINED_MATERIALS[material.id].layer].depth} m.`,
                  )
                : L(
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

      {/* The next form: what it will bring (at the next level, the reshape card above says it). */}
      {coming && levelsToComing > 1 && (
        <div className="anvil-coming" data-testid="anvil-coming">
          <p className="anvil-coming__title">{L(`${coming.name}, at level ${comingAt}`, `${coming.name}, au niveau ${comingAt}`)}</p>
          <p className="anvil-coming__perk">
            <Emphasize text={describeAnvilPerk(coming.perk)} />
          </p>
          {comingMaterial && (
            <p className="anvil-coming__meta">
              {L('Made with: ', 'Faite avec : ')}
              <Icon id={comingMaterial.icon} size={16} />
              {comingMaterial.resource}
            </p>
          )}
        </div>
      )}

      {/* The eight forms: a track to tap */}
      <ol className="anvil-forms" aria-label={L('Anvil forms', 'Formes d’enclume')}>
        {ANVIL_FORMS.map((entry, i) => {
          const f = tAnvilForm(entry)
          const first = i * perForm + 1
          const last = first + perForm - 1
          const isCurrent = i === formIndex && level > 0
          const isNext = i === nextFormIndex
          const done = level >= last
          const status = done || isCurrent ? 'reached' : isNext ? 'next' : 'locked'
          const discovered = isNext || done || isCurrent || !f.material || isMaterialDiscovered(f.material, state)
          const where = isCurrent
            ? `${inForm}/${perForm}`
            : done
              ? L(`${first} to ${last}`, `${first} à ${last}`)
              : isNext
                ? L(`in ${levelsToComing}`, `dans ${levelsToComing}`)
                : L(`${first} to ${last}`, `${first} à ${last}`)
          return (
            <li
              key={f.id}
              className={`anvil-form anvil-form--${status}${isCurrent ? ' anvil-form--current' : ''}${shown === f.id ? ' anvil-form--shown' : ''}`}
              data-testid={`anvil-form-${f.id}`}
            >
              <button
                type="button"
                className="anvil-form__button"
                onClick={() => setShown((s) => (s === f.id ? null : f.id))}
                aria-expanded={shown === f.id}
                aria-controls="anvil-form-detail"
                title={
                  discovered
                    ? L(
                        `${f.name} (levels ${first} to ${last}): ${describeAnvilPerk(f.perk)}`,
                        `${f.name} (niveaux ${first} à ${last}) : ${describeAnvilPerk(f.perk)}`,
                      )
                    : L('An anvil still unknown', 'Une enclume encore inconnue')
                }
              >
                <span className="anvil-form__icon">{discovered ? <AnvilIcon form={f.id} width={54} /> : <Icon id="lock" size={22} />}</span>
                <span className="anvil-form__name">{discovered ? tAnvilFormShort(entry) : '?'}</span>
                <span className="anvil-form__where">
                  {where}
                  {done && !isCurrent && <UiGlyph name="check" size={12} />}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
      {shownEntry && (
        <FormDetail
          entry={shownEntry}
          index={ANVIL_FORMS.indexOf(shownEntry)}
          known={
            ANVIL_FORMS.indexOf(shownEntry) <= nextFormIndex ||
            !shownEntry.material ||
            isMaterialDiscovered(shownEntry.material, state)
          }
        />
      )}

      {/* Everything your anvil gives */}
      <section className="anvil-powers" aria-labelledby="anvil-powers-title" data-testid="anvil-powers">
        <h3 className="anvil-powers__title" id="anvil-powers-title">
          {L('What your anvil gives you', 'Ce que votre enclume vous donne')}
        </h3>
        <dl className="anvil-stats">
          <div className="anvil-stats__row">
            <dt>{L('All production', 'Toute la production')}</dt>
            <dd>×{formatRate(anvil.productionMultiplier)}</dd>
          </div>
          <div className="anvil-stats__row">
            <dt>{L('Your blow', 'Votre frappe')}</dt>
            <dd>×{formatRate(anvil.strikeMultiplier)}</dd>
          </div>
        </dl>
        {reached.length > 0 && (
          <ul className="anvil-powers__list">
            {reached.map((entry) => (
              <li key={entry.id} data-testid={`anvil-power-${entry.id}`}>
                <span className="anvil-powers__form">{tAnvilFormShort(entry)}</span>
                <span>
                  <Emphasize text={describeAnvilPerk(entry.perk)} />
                  {entry.perk.type === 'autoStrike' && anvil.autoIncome > 0 && (
                    <span className="anvil-powers__live">
                      {L(` (+${formatRate(anvil.autoIncome)} ingots/s now)`, ` (+${formatRate(anvil.autoIncome)} lingots/s en ce moment)`)}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

/** What a tapped form is: its levels, its power, its material. */
function FormDetail({ entry, index, known }: { entry: AnvilFormDef; index: number; known: boolean }) {
  const f = tAnvilForm(entry)
  const first = index * ANVIL.levelsPerForm + 1
  const last = first + ANVIL.levelsPerForm - 1
  const material = f.material ? tMaterial(MATERIAL[f.material]) : undefined
  return (
    <p className="anvil-forms__detail" id="anvil-form-detail" data-testid="anvil-form-detail" role="status">
      {known ? (
        <>
          <strong>{f.name}</strong>
          {L(`, levels ${first} to ${last}. `, `, niveaux ${first} à ${last}. `)}
          <Emphasize text={describeAnvilPerk(f.perk)} />.
          {material && (
            <span className="anvil-forms__material">
              {L(' Made with: ', ' Faite avec : ')}
              <Icon id={material.icon} size={15} />
              {material.resource}.
            </span>
          )}
        </>
      ) : (
        L(
          `An anvil still unknown (levels ${first} to ${last}): it takes a material you have not discovered yet.`,
          `Une enclume encore inconnue (niveaux ${first} à ${last}) : elle demande un matériau que vous n’avez pas encore découvert.`,
        )
      )}
    </p>
  )
}
