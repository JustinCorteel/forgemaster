import type { CSSProperties } from 'react'
import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import { HAMMER, RUNE_MAX_LEVEL, RUNES, type RuneCost, type RuneDef, type RuneId } from '../data/hammer'
import { MILESTONES } from '../data/milestones'
import { TOOL_MAP } from '../data/tools'
import { L } from '../i18n'
import { tMaterial, tRune, tTool } from '../i18n/data'
import { canAfford } from '../systems/economy'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import {
  describeRune,
  describeRuneStep,
  freeSocket,
  getHeadLevel,
  getRuneBlocker,
  getRuneLevel,
  getRuneUpgradeBlocker,
  getRuneUpgradeCost,
  getRuneValue,
  getSocketCount,
  getWeightCost,
  getWeightShare,
} from '../systems/hammer'
import { gainOfHead, gainOfWeight } from '../systems/preview'
import { canUpgradeTool, describeToolEffect, describeToolTotal, getNextToolLevel } from '../systems/tools'
import { formatCompact, formatDuration, formatNumber, formatPercent } from '../utils/format'
import { HammerIcon } from './anvilArt'
import { GainTag } from './GainTag'
import { Icon } from './Icon'
import { afterPaint, bounce, byTestId, dip, flash, stamp } from './juice'
import { confirmPurchase } from '../hooks/purchaseConfirm'
import { costCoins, costIngots, costMaterial, PURCHASE_VERBS } from '../i18n/purchase'

// v0.9.1: the hammer, in Upgrades. Its head (the old Hammer tool, Gold Coins) opens up to three
// sockets; its weight (ingots, endless) adds a share of production to every strike; runes
// (materials, bought once, swapped freely) change how you play.

const MATERIAL = Object.fromEntries(MILESTONES.map((m) => [m.id, m]))
const pct = (share: number) => formatPercent(share, 1)

export function HammerPanel({ snapshot, engine }: { snapshot: GameSnapshot; engine: GameEngine }) {
  const { state } = snapshot
  const head = getHeadLevel(state)
  const hammerDef = tTool(TOOL_MAP.hammer)
  const current = head > 0 ? hammerDef.levels[head - 1] : null
  const next = getNextToolLevel(hammerDef, head)
  const headReady = canUpgradeTool(TOOL_MAP.hammer, state)
  const sockets = getSocketCount(head)
  const nextSocketAt = HAMMER.socketsAt.find((level) => level > head) ?? null

  const weight = state.hammer.weight
  const weightCost = getWeightCost(weight + 1)
  const weightReady = canAfford(state.ingots, weightCost)

  // v0.10.2: every purchase here asks first.
  const upgradeHead = () => {
    if (!next) return
    confirmPurchase(
      {
        name: next.name,
        detail: `${describeToolEffect(next.effect)}.`,
        gain: gainOfHead(state),
        costs: [costCoins(next.cost)],
        verb: head === 0 ? PURCHASE_VERBS.buy() : PURCHASE_VERBS.upgrade(),
      },
      () => {
        if (!engine.upgradeTool('hammer')) return
        sound.chime(true)
        haptics.play('buy')
        afterPaint(() => {
          const tile = byTestId('hammer-head')
          flash(tile)
          bounce(tile?.querySelector('.slot'))
          dip(byTestId('gold-coins'))
        })
      },
    )
  }
  const addWeight = () => {
    confirmPurchase(
      {
        name: L(`Hammer weight, level ${weight + 1}`, `Poids du marteau, niveau ${weight + 1}`),
        detail: L(
          `Every strike will add ${pct(getWeightShare(weight + 1))} of your production.`,
          `Chaque coup ajoutera ${pct(getWeightShare(weight + 1))} de votre production.`,
        ),
        gain: gainOfWeight(state),
        costs: [costIngots(weightCost)],
        verb: PURCHASE_VERBS.weight(),
      },
      () => {
        if (!engine.buyWeight()) return
        sound.purchase()
        haptics.play('buy')
        afterPaint(() => {
          stamp(byTestId('hammer-weight'))
          dip(byTestId('ingots'))
        })
      },
    )
  }

  return (
    <ul className="upgrade-row hammer-row" id="hammer-panel" data-testid="hammer-panel">
      <li className={`upgrade hammer-tile${headReady ? ' upgrade--affordable' : ' upgrade--available'}`} data-testid="hammer-head">
        <span className="slot">
          <HammerIcon level={head} size={46} />
        </span>
        <div className="upgrade__body">
          <h3 className="upgrade__name">
            {current?.name ?? L('Your first hammer', 'Votre premier marteau')}
            <span className="hammer-tile__level" data-testid="tool-level-hammer">
              {head}/{hammerDef.levels.length}
            </span>
          </h3>
          <p className="upgrade__effect">
            {describeToolTotal(hammerDef, head) ?? L('The head of your hammer', 'La tête de votre marteau')}
          </p>
          {next ? (
            <p className="upgrade__desc">
              {L('Next: ', 'Ensuite : ')}
              <strong>{next.name}</strong>. {describeToolEffect(next.effect)}.
            </p>
          ) : (
            <p className="upgrade__desc">{L('Fully forged.', 'Entièrement forgée.')}</p>
          )}
          <Sockets state={state} count={sockets} />
          <p className="hammer-tile__hint">
            {nextSocketAt !== null
              ? L(`A socket for a rune opens at level ${nextSocketAt}.`, `Un emplacement de rune s’ouvre au niveau ${nextSocketAt}.`)
              : L('Three sockets for runes.', 'Trois emplacements de runes.')}
          </p>
          {next && <GainTag gain={gainOfHead(state)} testId="gain-hammer-head" />}
          {next && (
            <div className="upgrade__buy">
              <span className={`price price--coins${headReady ? '' : ' price--short'}`}>
                <Icon id="goldCoin" size={18} />
                {next.cost}
              </span>
              <button
                type="button"
                className="button button--buy button--small"
                disabled={!headReady}
                onClick={upgradeHead}
                data-testid="upgrade-tool-hammer"
              >
                {head === 0 ? L('Buy', 'Acheter') : L('Upgrade', 'Améliorer')}
              </button>
            </div>
          )}
        </div>
      </li>

      <li className={`upgrade hammer-tile${weightReady ? ' upgrade--affordable' : ' upgrade--available'}`} data-testid="hammer-weight">
        <span className="slot">
          <Icon id="resonanceMolten" size={40} />
        </span>
        <div className="upgrade__body">
          <h3 className="upgrade__name">
            {L('Weight', 'Poids')}
            <span className="hammer-tile__level" data-testid="weight-level">
              {L(`level ${weight}`, `niveau ${weight}`)}
            </span>
          </h3>
          <p className="upgrade__effect">
            {weight > 0
              ? L(
                  `Strikes add ${pct(getWeightShare(weight))} of production`,
                  `Les coups ajoutent ${pct(getWeightShare(weight))} de la production`,
                )
              : L('Not weighted yet', 'Pas encore lesté')}
          </p>
          <p className="upgrade__desc">
            {L(
              `Each level adds ${pct(HAMMER.weight.perLevel)} of your production per second to every strike. No last level.`,
              `Chaque niveau ajoute ${pct(HAMMER.weight.perLevel)} de votre production par seconde à chaque coup. Pas de dernier niveau.`,
            )}
          </p>
          <GainTag gain={gainOfWeight(state)} testId="gain-weight" />
          <div className="upgrade__buy">
            <span
              className={`price${weightReady ? '' : ' price--short'}`}
              title={L(`${formatNumber(weightCost)} ingots`, `${formatNumber(weightCost)} lingots`)}
            >
              <Icon id="iron" size={18} />
              {formatCompact(weightCost)}
            </span>
            <button
              type="button"
              className="button button--buy button--small"
              disabled={!weightReady}
              onClick={addWeight}
              data-testid="buy-weight"
            >
              {L('Add weight', 'Alourdir')}
            </button>
          </div>
        </div>
      </li>

      {RUNES.map((rune) => (
        <RuneTile key={rune.id} rune={rune} snapshot={snapshot} engine={engine} sockets={sockets} />
      ))}
    </ul>
  )
}

/** The three sockets of the head: a rune's colour, empty, or not open yet. */
function Sockets({ state, count }: { state: GameSnapshot['state']; count: number }) {
  return (
    <span className="sockets" aria-label={L(`${count} of 3 sockets open`, `${count} emplacements ouverts sur 3`)}>
      {[0, 1, 2].map((i) => {
        const id = i < count ? state.hammer.slots[i] : null
        const rune = id ? RUNES.find((r) => r.id === id) : undefined
        return (
          <span
            key={i}
            className={`socket${i >= count ? ' socket--closed' : rune ? ' socket--set' : ''}`}
            style={rune ? { background: rune.color, color: rune.color } : undefined}
            data-testid={`socket-${i}`}
          />
        )
      })}
    </span>
  )
}

/** A rune's mark, drawn in its colour. */
export function RuneGlyph({ id, color, size = 40 }: { id: RuneId; color: string; size?: number }) {
  const paths: Record<RuneId, string> = {
    // Drive: an arrow rising out of a flame
    elan: 'M20 6 L20 30 M12 14 L20 6 L28 14 M10 34 C14 26 18 30 20 24 C22 30 26 26 30 34',
    // Final Blow: a burst on a striking face
    finisher: 'M20 4 L23 15 L34 12 L26 20 L34 28 L23 25 L20 36 L17 25 L6 28 L14 20 L6 12 L17 15 Z',
    // Hammering: two hammers crossed over an ingot
    hammering: 'M8 8 L28 28 M32 8 L12 28 M5 11 L11 5 M35 11 L29 5 M10 32 L30 32 L27 36 L13 36 Z',
    // Temper: a drop over the waves of a quench
    temper: 'M20 4 C26 12 29 17 29 21 A9 9 0 0 1 11 21 C11 17 14 12 20 4 Z M6 33 Q11 29 16 33 T26 33 T36 33',
  }
  return (
    <svg className="rune-glyph" viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" focusable="false">
      <path d={paths[id]} fill="none" stroke={color} strokeOpacity="0.35" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d={paths[id]} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function RuneTile({
  rune: entry,
  snapshot,
  engine,
  sockets,
}: {
  rune: RuneDef
  snapshot: GameSnapshot
  engine: GameEngine
  sockets: number
}) {
  const { state } = snapshot
  const rune = tRune(entry)
  const owned = state.hammer.runes.includes(rune.id)
  const level = getRuneLevel(state.hammer, rune.id)
  const socket = state.hammer.slots.indexOf(rune.id)
  const set = socket >= 0 && socket < sockets
  const canSet = owned && !set && freeSocket(state) >= 0
  // Not bought: its price. Bought: the next level's (v0.9.3), until level 5.
  const cost: RuneCost | null = owned ? getRuneUpgradeCost(state.hammer, rune.id) : rune.cost
  const blocker = owned ? getRuneUpgradeBlocker(state, rune.id) : getRuneBlocker(state, entry)
  const ready = blocker === null
  const material = cost ? MATERIAL[cost.material] : undefined
  const materialName = cost ? (material ? tMaterial(material).resource : cost.material) : ''
  const have = cost ? (state.materials[cost.material] ?? 0) : 0
  const nextValue = owned && level < RUNE_MAX_LEVEL ? rune.values[level] : null

  const after = (sfx: () => void) => {
    sfx()
    haptics.play('buy')
    afterPaint(() => {
      const tile = byTestId(`rune-${rune.id}`)
      flash(tile, `${rune.color}cc`)
      bounce(tile?.querySelector('.slot'))
      bounce(byTestId('hammer-head')?.querySelector('.sockets'))
    })
  }

  let status: string
  if (set) status = L(`In socket ${socket + 1}`, `Dans l’emplacement ${socket + 1}`)
  else if (owned)
    status = sockets === 0 ? L('Waiting for a socket', 'En attente d’un emplacement') : L('Yours, not set', 'À vous, pas sertie')
  else status = ''

  return (
    <li
      className={`upgrade hammer-tile rune-tile${set ? ' rune-tile--set' : ''}${ready ? ' upgrade--affordable' : ' upgrade--available'}`}
      style={{ '--rune': rune.color } as CSSProperties}
      data-testid={`rune-${rune.id}`}
    >
      <span className="slot">
        <RuneGlyph id={rune.id} color={rune.color} />
        {owned && (
          <span className="rune-tile__pips" aria-hidden="true">
            {rune.values.map((_, i) => (
              <span key={i} className={`rune-tile__pip${i < level ? ' rune-tile__pip--on' : ''}`} />
            ))}
          </span>
        )}
      </span>
      <div className="upgrade__body">
        <h3 className="upgrade__name">
          {rune.name}
          {owned && (
            <span className="hammer-tile__level" data-testid={`rune-level-${rune.id}`}>
              {level}/{RUNE_MAX_LEVEL}
            </span>
          )}
        </h3>
        <p className="rune-tile__text">{describeRune(rune.id, getRuneValue(state.hammer, rune.id))}</p>
        {status && (
          <p className="rune-tile__status">
            {status}
            {set ? (
              <button
                type="button"
                className="rune-tile__swap"
                onClick={() => engine.removeRune(rune.id) && after(() => sound.purchase())}
                data-testid={`remove-rune-${rune.id}`}
              >
                {L('Take out', 'Retirer')}
              </button>
            ) : (
              owned && (
                <button
                  type="button"
                  className="rune-tile__swap"
                  disabled={!canSet}
                  title={canSet ? undefined : L('Free a socket first', 'Libérez d’abord un emplacement')}
                  onClick={() => engine.equipRune(rune.id) && after(() => sound.chime(true))}
                  data-testid={`set-rune-${rune.id}`}
                >
                  {L('Set', 'Sertir')}
                </button>
              )
            )}
          </p>
        )}
        {set && rune.id === 'elan' && snapshot.hammer.elan > 1.0001 && (
          <p className="rune-tile__live">
            {L(
              `Now: workers +${formatPercent(snapshot.hammer.elan - 1)}`,
              `En ce moment : ouvriers +${formatPercent(snapshot.hammer.elan - 1)}`,
            )}
          </p>
        )}
        {owned && rune.id === 'temper' && (
          <p className="rune-tile__live" data-testid="temper-stored">
            {L(
              `Stored: ${formatDuration(snapshot.hammer.temper)} of ${formatDuration(snapshot.hammer.temperMax)}`,
              `En réserve : ${formatDuration(snapshot.hammer.temper)} sur ${formatDuration(snapshot.hammer.temperMax)}`,
            )}
          </p>
        )}
        {nextValue !== null && (
          <p className="rune-tile__next">
            {L(`Level ${level + 1}: `, `Niveau ${level + 1} : `)}
            {describeRuneStep(rune.id, nextValue)}
          </p>
        )}
        {blocker === 'undiscovered' && cost && (
          <p className="rune-tile__next">
            {L(`Needs ${materialName}, not found yet.`, `Demande : ${materialName}, pas encore découvert.`)}
          </p>
        )}
        {cost ? (
          <div className="upgrade__buy">
            <span
              className={`price price--material${ready ? '' : ' price--short'}`}
              title={L(
                `${formatNumber(cost.amount)} ${materialName} (you have ${formatNumber(have)})`,
                `${formatNumber(cost.amount)} ${materialName} (vous en avez ${formatNumber(have)})`,
              )}
            >
              {material && <Icon id={material.icon} size={18} />}
              {formatCompact(cost.amount)}
            </span>
            {owned ? (
              <button
                type="button"
                className="button button--buy button--small"
                disabled={!ready}
                onClick={() =>
                  confirmPurchase(
                    {
                      name: L(`${rune.name}, level ${level + 1}`, `${rune.name}, niveau ${level + 1}`),
                      detail: nextValue !== null ? describeRuneStep(rune.id, nextValue) : undefined,
                      costs: [costMaterial(cost.material, cost.amount)],
                      verb: PURCHASE_VERBS.improve(),
                    },
                    () => engine.upgradeRune(rune.id) && after(() => sound.chime(true)),
                  )
                }
                data-testid={`upgrade-rune-${rune.id}`}
              >
                {L('Improve', 'Améliorer')}
              </button>
            ) : (
              <button
                type="button"
                className="button button--buy button--small"
                disabled={!ready}
                onClick={() =>
                  confirmPurchase(
                    {
                      name: rune.name,
                      detail: describeRune(rune.id, rune.values[0]),
                      costs: [costMaterial(cost.material, cost.amount)],
                      verb: PURCHASE_VERBS.buy(),
                    },
                    () => engine.buyRune(rune.id) && after(() => sound.chime(true)),
                  )
                }
                data-testid={`buy-rune-${rune.id}`}
              >
                {L('Buy', 'Acheter')}
              </button>
            )}
          </div>
        ) : (
          <p className="rune-tile__max">{L('Fully forged.', 'Entièrement forgée.')}</p>
        )}
      </div>
    </li>
  )
}
