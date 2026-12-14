import { ANVIL_FORMS } from '../data/anvil'
import { BALANCE } from '../data/balance'
import { RUNE_MAP } from '../data/hammer'
import { LEGACY } from '../data/legacy'
import { PRODUCERS } from '../data/producers'
import { MERCHANT } from '../data/merchant'
import { MINE } from '../data/mine'
import { RELICS } from '../data/relics'
import { GLOBAL_UPGRADES } from '../data/upgrades'
import { getAnvilEffects, getAnvilForm } from '../systems/anvil'
import type { GameSnapshot } from '../systems/engine'
import { isSectionOpen } from '../systems/guide'
import { describeRune, getActiveRunes, getHeadLevel, getRuneLevel, getRuneValue, getSocketCount, getWeightShare } from '../systems/hammer'
import { getLifetimeProduced, getMasteredWorkers } from '../systems/legacy'
import { getBreakdown } from '../systems/preview'
import { getToolEffects } from '../systems/tools'
import type { EventKind, RunRecord } from '../types/game'
import { formatDecimal, formatDuration, formatInteger, formatNumber, formatPercent, formatRate, formatTimes } from '../utils/format'
import { tAnvilForm, tComboTier, tEvent, tJackpot, tRune } from './data'
import { EVENTS } from '../data/events'
import { L, plural } from '.'

// v0.10: the smith's journal. The guide has one topic per part of the game, only the parts already
// open, each with the player's own numbers ("how much, for me, now"); then the stats and the lineage.

export interface GuideTopic {
  id: string
  title: string
  lines: string[]
}

const pct = (x: number) => formatPercent(x, x < 0.1 ? 1 : 0)
const eventName = (kind: EventKind) => tEvent(EVENTS[kind]).name
const minutes = (ms: number) => formatDecimal(ms / 60_000, 1)

export function getGuideTopics(snapshot: GameSnapshot): GuideTopic[] {
  const { state } = snapshot
  const b = getBreakdown(state)
  const tools = getToolEffects(state.tools)
  const topics: GuideTopic[] = []
  const add = (id: string, title: string, ...lines: (string | false | null | undefined)[]) =>
    topics.push({ id, title, lines: lines.filter((l): l is string => typeof l === 'string' && l.length > 0) })

  // ---------------------------------------------------------------- strikes
  const [hot, white] = BALANCE.combo.tiers
  const grace = (BALANCE.combo.graceMs + tools.combo.graceMs) / 1000
  const hotName = tComboTier(hot.name)
  const whiteName = tComboTier(white.name)
  add(
    'strike',
    L('Strikes and the combo', 'Les coups et le combo'),
    L(
      `Every strike gives ${formatRate(b.strike.total)} ingots now: your blow (${formatRate(b.strike.blow)})${b.strike.strikers > 0 ? `, your Strikers (+${formatRate(b.strike.strikers)})` : ''}${b.strike.share > 0 ? ` and ${pct(b.strike.share)} of your production per second` : ''}.`,
      `Chaque coup rapporte ${formatRate(b.strike.total)} lingots en ce moment : votre frappe (${formatRate(b.strike.blow)})${b.strike.strikers > 0 ? `, vos Frappeurs (+${formatRate(b.strike.strikers)})` : ''}${b.strike.share > 0 ? ` et ${pct(b.strike.share)} de votre production par seconde` : ''}.`,
    ),
    L(
      `Strike without stopping: at ${hot.threshold} strikes the combo turns ${hotName} (+${pct(hot.bonus + tools.combo.bonus)}), at ${white.threshold} ${whiteName} (+${pct(white.bonus + tools.combo.bonus)}). Stop for ${formatDuration(grace)} and it starts to fall.`,
      `Frappez sans vous arrêter : à ${hot.threshold} coups le combo passe à « ${hotName} » (+${pct(hot.bonus + tools.combo.bonus)}), à ${white.threshold} à « ${whiteName} » (+${pct(white.bonus + tools.combo.bonus)}). Arrêtez-vous ${formatDuration(grace)} et il commence à retomber.`,
    ),
    L(
      `Every ${minutes(BALANCE.events.delayMs[0])} to ${minutes(BALANCE.events.delayMs[1])} minutes, something shines over the anvil (${eventName('blessedIngot')}, ${eventName('hammerOfDestiny')}, ${eventName('overheatedFurnace')}): tap it before it fades.`,
      `Toutes les ${minutes(BALANCE.events.delayMs[0])} à ${minutes(BALANCE.events.delayMs[1])} minutes, quelque chose brille au-dessus de l’enclume (${eventName('blessedIngot')}, ${eventName('hammerOfDestiny')}, ${eventName('overheatedFurnace')}) : touchez-le avant qu’il ne disparaisse.`,
    ),
    state.records.sparks > 0 &&
      L(
        `Very rarely, a strike is a ${tJackpot('spark', 'Golden Spark')}, or even a ${tJackpot('starfall', 'Starfall')}: a large sum at once.`,
        `Très rarement, un coup devient une ${tJackpot('spark', 'Golden Spark')}, voire une ${tJackpot('starfall', 'Starfall')} : une grosse somme d’un coup.`,
      ),
  )

  // ---------------------------------------------------------------- workers
  add(
    'workers',
    L('Workers', 'Les ouvriers'),
    L(
      `Your workers make ${formatRate(b.perSecond)} ingots per second, even while you are away. Each card says what one more adds before you buy it.`,
      `Vos ouvriers produisent ${formatRate(b.perSecond)} lingots par seconde, même en votre absence. Chaque carte dit ce qu’un de plus rapporte avant l’achat.`,
    ),
    L(
      'Every worker has its own upgrades, shown under its card at 5, 25, 50, 100, 125 and 150 owned. The card names the next one and what the workers missing for it cost, in time of production. Tap your balance to see who makes what.',
      'Chaque ouvrier a ses propres améliorations, sous sa carte, à 5, 25, 50, 100, 125 et 150 exemplaires. La carte annonce la prochaine et ce que coûtent les ouvriers qui manquent, en temps de production. Touchez votre solde pour voir qui produit quoi.',
    ),
    L(
      'Each worker has at least one upgrade from 100 on that boosts the whole forge (in gold under its card): the old workers are worth taking further.',
      'Chaque ouvrier a au moins une amélioration à partir de 100 qui profite à toute la forge (en doré sous sa carte) : les anciens ouvriers valent la peine d’être poussés.',
    ),
  )

  // ---------------------------------------------------------------- forge upgrades
  if (isSectionOpen(state, 'upgrades')) {
    const owned = state.purchasedUpgrades.filter((id) => GLOBAL_UPGRADES.some((u) => u.id === id)).length
    add(
      'upgrades',
      L('Forge upgrades', 'Les améliorations de la forge'),
      L(
        `They multiply your strikes or all your production, for the whole run. You own ${owned} of ${GLOBAL_UPGRADES.length}.`,
        `Elles multiplient vos coups ou toute votre production, pour toute la partie. Vous en avez ${owned} sur ${GLOBAL_UPGRADES.length}.`,
      ),
    )
  }

  // ---------------------------------------------------------------- materials
  if (isSectionOpen(state, 'stock')) {
    add(
      'materials',
      L('Materials', 'Les matériaux'),
      L(
        'Copper and steel come from the mine’s ore, smelted by your furnaces and workshops; other workers make gold, crystals and rarer metals. They reforge the anvil, fill some orders and buy and improve the hammer’s runes. Spare gold is minted into Gold Coins.',
        'Le cuivre et l’acier viennent du minerai de la mine, fondu par vos fourneaux et vos ateliers ; d’autres ouvriers produisent l’or, les cristaux et des métaux plus rares. Ils servent à reforger l’enclume, à remplir certaines commandes, à acheter et améliorer les runes du marteau. L’or en trop est frappé en pièces d’or.',
      ),
    )
  }

  // ---------------------------------------------------------------- mine (v0.12)
  if (isSectionOpen(state, 'mine')) {
    const flow = snapshot.mine.flow
    add(
      'mine',
      L('Grandfather’s mine', 'La mine de grand-père'),
      L(
        `The forge’s own iron is scrap. The mine sends better, and each kind of worker has its own: the artisans (Apprentices, Blacksmiths, Improved Furnaces) work raw iron from the Iron Seam (×1.5), the machines, from the Mechanical Hammer on, quality iron from the Deep Iron (×2.5). On scrap the machines make only a third of their output. Every ingot takes iron: each worker asks one iron for every ${formatDecimal(MINE.ingotsPerIron, 0)} ingots it forges (its own upgrades count; the anvil, the lineage, the guild and the blessings don’t). As the forge grows, the mine must follow: your artisans ask ${formatRate(flow.iron.raw.demand)} per second, your machines ${formatRate(flow.iron.quality.demand)}. Right now: artisans ×${formatDecimal(flow.iron.raw.multiplier, 2)}, machines ×${formatDecimal(flow.iron.quality.multiplier, 2)}, the whole forge ×${formatDecimal(flow.ironEffect, 2)}.`,
        `Le fer de la forge est de la ferraille. La mine envoie mieux, et chaque type d’ouvrier a le sien : les artisans (Apprentis, Forgerons, Fourneaux améliorés) travaillent le fer brut du Filon de fer (×1,5), les machines, à partir du Marteau mécanique, le fer de qualité du Fer profond (×2,5). Sur de la ferraille, les machines ne font qu’un tiers de leur production. Chaque lingot consomme du fer : un ouvrier demande un fer pour ${formatDecimal(MINE.ingotsPerIron, 0)} lingots qu’il forge (ses propres améliorations comptent ; l’enclume, l’héritage, la guilde et les bénédictions non). Quand la forge grandit, la mine doit suivre : vos artisans demandent ${formatRate(flow.iron.raw.demand)} par seconde, vos machines ${formatRate(flow.iron.quality.demand)}. En ce moment : artisans ×${formatDecimal(flow.iron.raw.multiplier, 2)}, machines ×${formatDecimal(flow.iron.quality.multiplier, 2)}, toute la forge ×${formatDecimal(flow.ironEffect, 2)}.`,
      ),
      L(
        'Each layer dug opens a gallery. Miners extract its ore and one lift carries everything up: when it is full, the ore piles up below. The deepest miners dig further down, even while you are away.',
        'Chaque couche atteinte ouvre une galerie. Les mineurs en extraient le minerai et un seul monte-charge remonte tout : plein, il laisse le minerai s’entasser en bas. Les mineurs du fond creusent plus bas, même en votre absence.',
      ),
      L(
        'A rich vein (tap it) makes its gallery extract three times as much for a minute. A cracking gallery must be shored up within 20 seconds, or it stops for 2 minutes.',
        'Un filon riche (touchez-le) fait extraire trois fois plus à sa galerie pendant une minute. Une galerie qui craque doit être étayée en 20 secondes, sinon elle s’arrête 2 minutes.',
      ),
    )
  }

  // ---------------------------------------------------------------- armory
  if (isSectionOpen(state, 'armory')) {
    add(
      'armory',
      L('The armory', 'L’armurerie'),
      L(
        `Customers come as the forge produces, faster when you strike. Deliver their orders (ingots, sometimes materials) for Gold Coins: ${formatInteger(state.armory.delivered)} delivered this run.`,
        `Les clients viennent à mesure que la forge produit, plus vite quand vous frappez. Livrez leurs commandes (des lingots, parfois des matériaux) contre des pièces d’or : ${formatInteger(state.armory.delivered)} livrées dans cette partie.`,
      ),
      L(
        'A legendary order is rare and has a name: it pays more, and may bring a relic.',
        'Une commande légendaire est rare et porte un nom : elle paie davantage, et peut rapporter une relique.',
      ),
    )
  }

  // ---------------------------------------------------------------- hammer
  if (isSectionOpen(state, 'hammer')) {
    const head = getHeadLevel(state)
    const runes = getActiveRunes(state)
    add(
      'hammer',
      L('The hammer', 'Le marteau'),
      L(
        `Its head (level ${head} of 6, paid in Gold Coins) multiplies your blow and opens a rune socket at levels 2, 4 and 6: ${getSocketCount(head)} open.`,
        `Sa tête (niveau ${head} sur 6, en pièces d’or) multiplie votre frappe et ouvre un emplacement de rune aux niveaux 2, 4 et 6 : ${getSocketCount(head)} ${plural(getSocketCount(head), 'ouvert', 'ouverts')}.`,
      ),
      L(
        `Its weight (paid in ingots, no last level) adds ${pct(getWeightShare(state.hammer.weight))} of your production to every strike.`,
        `Son poids (payé en lingots, sans dernier niveau) ajoute ${pct(getWeightShare(state.hammer.weight))} de votre production à chaque coup.`,
      ),
      L(
        'Runes are bought with materials, swapped freely between sockets, and improved up to level 5.',
        'Les runes s’achètent avec des matériaux, s’échangent librement entre les emplacements et s’améliorent jusqu’au niveau 5.',
      ),
      ...runes.map((id) => {
        const name = tRune(RUNE_MAP[id]).name
        const level = getRuneLevel(state.hammer, id)
        return L(`${name}, level ${level}. `, `${name}, niveau ${level}. `) + describeRune(id, getRuneValue(state.hammer, id))
      }),
    )
  }

  // ---------------------------------------------------------------- tools, merchant
  if (isSectionOpen(state, 'tools')) {
    add(
      'tools',
      L('Tools and the Guild Hall', 'Les outils et la Maison de la guilde'),
      L(
        'Tools, paid in Gold Coins, make the combo last longer, the events richer, the customers more numerous, and your strikes find gold. Once every tool is at its last level, the Guild Hall opens, with levels that never end.',
        'Les outils, payés en pièces d’or, font durer le combo, enrichissent les événements, amènent plus de clients, et vos coups trouvent de l’or. Quand tous les outils sont au dernier niveau, la Maison de la guilde ouvre, avec des niveaux sans fin.',
      ),
    )
    add(
      'merchant',
      L('The wandering merchant', 'Le marchand ambulant'),
      L(
        `He comes each time you discover a material, otherwise after ${formatDuration(MERCHANT.visitEverySeconds)} with the forge open. He lays three scrolls on the workbench: take one, it is free. He waits for you.`,
        `Il vient à chaque nouveau matériau découvert, sinon après ${formatDuration(MERCHANT.visitEverySeconds)} de forge ouverte. Il pose trois parchemins sur l’établi : prenez-en un, c’est offert. Il vous attend.`,
      ),
      state.merchant.blessings > 0 &&
        L(
          `Forge Blessings taken: ${state.merchant.blessings} (each one adds to production for this run).`,
          `Bénédictions de la forge reçues : ${state.merchant.blessings} (chacune ajoute à la production pour cette partie).`,
        ),
    )
  }

  // ---------------------------------------------------------------- anvil
  if (isSectionOpen(state, 'anvil')) {
    const fx = getAnvilEffects(state.anvil)
    add(
      'anvil',
      L('The anvil', 'L’enclume'),
      state.anvil > 0
        ? L(
            `Level ${state.anvil}, ${tAnvilForm(getAnvilForm(state.anvil)).name}: your blow ${formatTimes(fx.strikeMultiplier)}, production ${formatTimes(fx.productionMultiplier)}.`,
            `Niveau ${state.anvil}, ${tAnvilForm(getAnvilForm(state.anvil)).name} : votre frappe ${formatTimes(fx.strikeMultiplier)}, la production ${formatTimes(fx.productionMultiplier)}.`,
          )
        : L(
            'Reforge it with ingots: each level adds to your blow and to production.',
            'Reforgez-la avec des lingots : chaque niveau ajoute à votre frappe et à la production.',
          ),
      L(
        `Every 5 levels it takes a new form, for a material, with a gift of its own. ${ANVIL_FORMS.length} forms in all.`,
        `Tous les 5 niveaux, elle prend une nouvelle forme, contre un matériau, avec un don qui lui est propre. ${ANVIL_FORMS.length} formes en tout.`,
      ),
    )
  }

  // ---------------------------------------------------------------- relics
  if (isSectionOpen(state, 'relics') || state.legacy.relics.length > 0) {
    add(
      'relics',
      L('Relics', 'Les reliques'),
      L(
        `They come from legendary orders and from Starfalls. They belong to your lineage and are never lost: ${state.legacy.relics.length} of ${RELICS.length} found.`,
        `Elles viennent des commandes légendaires et des Étoiles filantes. Elles appartiennent à votre lignée et ne se perdent jamais : ${state.legacy.relics.length} sur ${RELICS.length} ${plural(state.legacy.relics.length, 'trouvée', 'trouvées')}.`,
      ),
    )
  }

  // ---------------------------------------------------------------- legacy
  if (snapshot.legacy.revealed || state.legacy.retirements > 0) {
    const mastered = getMasteredWorkers(state.producers).length
    add(
      'legacy',
      L('Legacy', 'L’héritage'),
      L(
        `From ${formatNumber(LEGACY.unlockAt)} ingots produced in a run, you can pass the forge on to an heir. Everything this run built starts over, but you earn Embers: each one adds ${pct(LEGACY.emberBonus)} to production and to your blow, for good.`,
        `À partir de ${formatNumber(LEGACY.unlockAt)} lingots produits dans une partie, vous pouvez transmettre la forge à un héritier. Tout ce que la partie a bâti repart de zéro, mais vous gagnez des Braises : chacune ajoute ${pct(LEGACY.emberBonus)} à la production et à votre frappe, pour toujours.`,
      ),
      L(
        'Embers in hand also buy the Old Masters, lasting gifts for every heir. Relics, achievements and the sections you have seen stay.',
        'Les Braises en main achètent aussi les Anciens Maîtres, des dons durables pour chaque héritier. Les reliques, les succès et les sections déjà vues restent.',
      ),
      // v0.11: mastery
      L(
        `Each kind of worker you own ${LEGACY.mastery.owned} of when you pass the forge on is mastered and brings +${LEGACY.mastery.embers} Ember on top of those from production. Mastered so far: ${mastered} of ${PRODUCERS.length}.`,
        `Chaque type d’ouvrier dont vous possédez ${LEGACY.mastery.owned} exemplaires au moment de transmettre la forge est maîtrisé et rapporte +${LEGACY.mastery.embers} Braise, en plus de celles de la production. Maîtrisés pour l’instant : ${mastered} sur ${PRODUCERS.length}.`,
      ),
      snapshot.legacy.canRetire &&
        L(
          `Passing the forge on now would give ${formatInteger(snapshot.legacy.pending + snapshot.legacy.mastery)} Embers.`,
          `Transmettre la forge maintenant donnerait ${formatInteger(snapshot.legacy.pending + snapshot.legacy.mastery)} Braises.`,
        ),
    )
  }

  // ---------------------------------------------------------------- away
  const limit = snapshot.legacy.boosts.offlineSeconds
  add(
    'away',
    L('While you are away', 'Pendant votre absence'),
    L(
      `Your workers keep going: ${formatDuration(limit)} at ${pct(BALANCE.offline.efficiency)} of production, then low fires at ${pct(BALANCE.offline.slowEfficiency)} for up to ${formatDuration(BALANCE.offline.slowSeconds)} more. After ${formatDuration(limit + BALANCE.offline.slowSeconds)}, the forge waits for you.`,
      `Vos ouvriers continuent : ${formatDuration(limit)} à ${pct(BALANCE.offline.efficiency)} de la production, puis des feux couvés à ${pct(BALANCE.offline.slowEfficiency)} pendant ${formatDuration(BALANCE.offline.slowSeconds)} de plus au maximum. Après ${formatDuration(limit + BALANCE.offline.slowSeconds)}, la forge vous attend.`,
    ),
    snapshot.hammer.temperMax > 0 &&
      state.hammer.runes.includes('temper') &&
      L(
        `The Rune of Temper holds ${formatDuration(snapshot.hammer.temper)} of heat for your next absence (at most ${formatDuration(snapshot.hammer.temperMax)}).`,
        `La Rune de Trempe garde ${formatDuration(snapshot.hammer.temper)} de chaleur pour votre prochaine absence (${formatDuration(snapshot.hammer.temperMax)} au plus).`,
      ),
    L(
      'Your strikes, the combo, the events and the merchant only count while the game is open.',
      'Vos coups, le combo, les événements et le marchand ne comptent que quand le jeu est ouvert.',
    ),
  )

  return topics
}

// ------------------------------------------------------------------ stats

export interface StatRow {
  id: string
  label: string
  value: string
}

export function getRunStats(snapshot: GameSnapshot): StatRow[] {
  const { state } = snapshot
  return [
    { id: 'generation', label: L('Generation', 'Génération'), value: formatInteger(snapshot.legacy.generation) },
    { id: 'run-played', label: L('Time at the forge', 'Temps à la forge'), value: formatDuration(state.legacy.runPlayed) },
    { id: 'run-produced', label: L('Ingots produced', 'Lingots produits'), value: formatNumber(snapshot.legacy.runProduced) },
    { id: 'run-rate', label: L('Production per second', 'Production par seconde'), value: formatRate(snapshot.effectiveProduction) },
    { id: 'run-orders', label: L('Orders delivered', 'Commandes livrées'), value: formatInteger(state.armory.delivered) },
  ]
}

export function getLineageStats(snapshot: GameSnapshot): StatRow[] {
  const { state } = snapshot
  const r = state.records
  const rows: StatRow[] = [
    { id: 'played', label: L('Time at the forge', 'Temps à la forge'), value: formatDuration(r.playedSeconds) },
    { id: 'produced', label: L('Ingots produced', 'Lingots produits'), value: formatNumber(getLifetimeProduced(state)) },
    { id: 'clicks', label: L('Strikes', 'Coups frappés'), value: formatInteger(state.totalClicks) },
    { id: 'best-strike', label: L('Best strike', 'Meilleur coup'), value: formatRate(r.bestStrike) },
    { id: 'orders', label: L('Orders delivered', 'Commandes livrées'), value: formatInteger(r.ordersDelivered) },
    { id: 'legendary', label: L('Legendary orders', 'Commandes légendaires'), value: formatInteger(r.legendaryOrders) },
    { id: 'events', label: L('Events caught', 'Événements attrapés'), value: formatInteger(r.eventsCaught) },
    { id: 'sparks', label: L('Golden Sparks', 'Étincelles dorées'), value: formatInteger(r.sparks) },
    { id: 'starfalls', label: L('Starfalls', 'Étoiles filantes'), value: formatInteger(r.starfalls) },
    { id: 'scrolls', label: L('Merchant’s scrolls', 'Parchemins du marchand'), value: formatInteger(r.scrolls) },
    { id: 'relics', label: L('Relics', 'Reliques'), value: `${state.legacy.relics.length} / ${RELICS.length}` },
  ]
  if (state.legacy.totalEmbers > 0 || state.legacy.retirements > 0) {
    rows.push(
      { id: 'heirs', label: L('Heirs', 'Héritiers'), value: formatInteger(state.legacy.retirements) },
      { id: 'embers', label: L('Embers earned', 'Braises gagnées'), value: formatInteger(state.legacy.totalEmbers) },
    )
  }
  return rows
}

// ------------------------------------------------------------------ lineage

export interface LineageRow extends RunRecord {
  current: boolean
}

/** Newest first, with the run in progress on top. */
export function getLineage(snapshot: GameSnapshot): LineageRow[] {
  const { state } = snapshot
  const now: LineageRow = {
    generation: snapshot.legacy.generation,
    played: state.legacy.runPlayed,
    produced: snapshot.legacy.runProduced,
    // What passing the forge on now would give (nothing before it is allowed).
    embers: snapshot.legacy.canRetire ? snapshot.legacy.pending : 0,
    endedAt: snapshot.now,
    current: true,
  }
  return [now, ...[...state.legacy.history].reverse().map((r) => ({ ...r, current: false }))]
}

/** Generations passed on before the history was kept (v0.10). */
export function unrecordedGenerations(snapshot: GameSnapshot): number {
  const { legacy } = snapshot.state
  return Math.max(0, legacy.retirements - legacy.history.length)
}
