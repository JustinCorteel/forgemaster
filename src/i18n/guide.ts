import { ANVIL_FORMS } from '../data/anvil'
import { BALANCE } from '../data/balance'
import { PRODUCER_MAP } from '../data/producers'
import { tAnvilForm, tProducer } from './data'
import type { CommissionReward } from '../data/commissions'
import type { Section } from '../types/game'
import { formatInteger } from '../utils/format'
import { L } from '.'

// v0.9: what the first hour says, in both languages. Used by the tutorial bubbles (Coach), the
// goal line (GoalLine) and, when the tutorial is turned off, the notices of new sections.

/** A section that just appeared: its name and what it is for, in one line. */
export const SECTION_TEXT: Record<Section, { title: () => string; text: () => string; icon: string }> = {
  upgrades: {
    title: () => L('Upgrades', 'Améliorations'),
    text: () =>
      L(
        'Upgrades multiply your strikes and your workers. The first doubles your blow.',
        'Les améliorations multiplient vos coups et vos ouvriers. La première double votre frappe.',
      ),
    icon: 'steelHammer',
  },
  stock: {
    title: () => L('Copper', 'Cuivre'),
    text: () =>
      L(
        'Copper ore reaches the forge, and your furnaces smelt it. Customers will ask for copper, and so will the anvil.',
        'Le minerai de cuivre arrive à la forge, et vos fourneaux le fondent. Les clients demanderont du cuivre, l’enclume aussi.',
      ),
    icon: 'copper',
  },
  armory: {
    title: () => L('The armory', 'L’armurerie'),
    text: () =>
      L(
        'Customers order weapons. Deliver them for Gold Coins: iron in, gold out.',
        'Des clients commandent des armes. Livrez-les contre des pièces d’or : du fer contre de l’or.',
      ),
    icon: 'sword',
  },
  hammer: {
    title: () => L('Your hammer', 'Votre marteau'),
    text: () =>
      L(
        'Make it heavier to strike harder, and set runes in it that change how you play.',
        'Alourdissez-le pour frapper plus fort, et sertissez-y des runes qui changent votre façon de jouer.',
      ),
    icon: 'steelHammer',
  },
  tools: {
    title: () => L('Tools', 'Outils'),
    text: () =>
      L(
        'Gold buys tools: longer combos, better events, more customers.',
        'L’or achète des outils : des combos plus longs, de meilleurs événements, plus de clients.',
      ),
    icon: 'coinMold',
  },
  anvil: {
    title: () => L('The anvil', 'L’enclume'),
    text: () =>
      L(
        'Reforge the anvil: every level makes the whole forge stronger, and every 5 it changes metal.',
        'Reforgez l’enclume : chaque niveau renforce toute la forge, et tous les 5 elle change de métal.',
      ),
    icon: 'anvil',
  },
  mine: {
    title: () => L('Grandfather’s mine', 'La mine de grand-père'),
    text: () =>
      L(
        'Your grandfather didn’t forge with scrap iron. His mine sleeps under the forge: reopen it.',
        'Votre grand-père ne forgeait pas avec du fer de récupération. Sa mine dort sous la forge : rouvrez-la.',
      ),
    icon: 'pickaxe',
  },
  relics: {
    title: () => L('Relics', 'Reliques'),
    text: () => L('A relic! Your whole lineage keeps it.', 'Une relique ! Toute votre lignée la garde.'),
    icon: 'medal',
  },
}

/** The first-hour goals, by id (systems/guide.ts GOALS). */
export const GOAL_TEXT: Record<string, () => string> = {
  strike: () => L('Strike the anvil 20 times', 'Frapper l’enclume 20 fois'),
  apprentice: () => L('Hire an Apprentice', 'Embaucher un Apprenti'),
  apprentices: () => L('Have 5 Apprentices', 'Avoir 5 Apprentis'),
  upgrade: () => L('Buy an upgrade', 'Acheter une amélioration'),
  blacksmith: () => L('Hire a Blacksmith', 'Embaucher un Forgeron'),
  rate: () => L('Make 10 ingots per second', 'Produire 10 lingots par seconde'),
  armory: () =>
    L(
      `Produce ${formatInteger(BALANCE.armory.unlockAt)} ingots in all to open the armory`,
      `Produire ${formatInteger(BALANCE.armory.unlockAt)} lingots en tout pour ouvrir l’armurerie`,
    ),
  order: () => L('Deliver an order at the armory', 'Livrer une commande à l’armurerie'),
  tool: () => L('Buy a tool', 'Acheter un outil'),
  anvil: () => L('Reforge the anvil', 'Reforger l’enclume'),
  mine: () => L('Reopen grandfather’s mine', 'Rouvrir la mine de grand-père'),
  copperVein: () => L('Dig down to the copper vein', 'Creuser jusqu’à la veine de cuivre'),
  million: () => L('Produce 1 million ingots', 'Produire 1 million de lingots'),
}

/** The tutorial bubbles that aren't about a section (components/Coach.tsx). */
export const TIP_TEXT: Record<string, { title: () => string; text: () => string }> = {
  strike: {
    title: () => L('Strike the anvil', 'Frappez l’enclume'),
    text: () => L('Tap the anvil: every strike forges iron ingots.', 'Touchez l’enclume : chaque coup forge des lingots de fer.'),
  },
  hire: {
    title: () => L('Hire an Apprentice', 'Embauchez un Apprenti'),
    text: () =>
      L('He forges for you every second, even while you are away.', 'Il forge pour vous chaque seconde, même quand vous êtes absent.'),
  },
  combo: {
    title: () => L('Combo!', 'Combo !'),
    text: () =>
      L(
        'Keep striking: the longer the streak, the more each strike is worth. Stop and it fades.',
        'Continuez à frapper : plus la série dure, plus chaque coup rapporte. Arrêtez-vous et elle retombe.',
      ),
  },
  event: {
    title: () => L('Catch it!', 'Attrapez-le !'),
    text: () => L('Tap it before it fades: a gift from the forge.', 'Touchez-le avant qu’il ne disparaisse : un cadeau de la forge.'),
  },
  // v0.12: the first visit to the mine.
  mineStrike: {
    title: () => L('Grandfather’s mine', 'La mine de grand-père'),
    text: () =>
      L(
        'Tap the rock face to dig. Each layer you reach opens a gallery with a new ore.',
        'Touchez la paroi pour creuser. Chaque couche atteinte ouvre une galerie et un nouveau minerai.',
      ),
  },
  mineHire: {
    title: () => L('Hire miners', 'Embauchez des mineurs'),
    text: () =>
      L(
        'Miners extract ore every second, even while you are away. The deepest ones dig further down.',
        'Les mineurs extraient du minerai chaque seconde, même en votre absence. Ceux du fond creusent plus bas.',
      ),
  },
  mineIron: {
    title: () => L('Better iron', 'Un meilleur fer'),
    text: () =>
      L(
        'The lift carries the ore to the forge. Raw iron makes your artisans (Apprentices, Blacksmiths, Furnaces) produce more: see “Iron ×” at the top. Your machines will want the better iron from deeper down.',
        'Le monte-charge porte le minerai à la forge. Le fer brut fait produire davantage vos artisans (Apprentis, Forgerons, Fourneaux) : voyez « Fer × » en haut. Vos machines voudront le meilleur fer, plus bas.',
      ),
  },
  merchant: {
    title: () => L('A merchant is here', 'Un marchand est là'),
    text: () =>
      L(
        'He lays out three scrolls: take one, it is free. He comes back now and then.',
        'Il étale trois parchemins : prenez-en un, c’est offert. Il repasse de temps en temps.',
      ),
  },
}

/** The bubble's buttons and the goal line's label. */
export const COACH_WORDS = {
  ok: () => L('Got it', 'Compris'),
  skip: () => L('I know the game', 'Je connais le jeu'),
  goal: () => L('Goal', 'Objectif'),
  done: () => L('Done!', 'Fait !'),
}

const worker = (id: string) => tProducer(PRODUCER_MAP[id]).name
const form = (id: string) => tAnvilForm(ANVIL_FORMS.find((f) => f.id === id)!).name

/** v0.10: the king's commissions (data/commissions.ts), in order. */
export const COMMISSION_TEXT: Record<string, () => string> = {
  master: () => L(`Hire a ${worker('master_blacksmith')}`, `Embaucher un ${worker('master_blacksmith')}`),
  orders: () => L('Deliver 25 orders at the armory', 'Livrer 25 commandes à l’armurerie'),
  steelAnvil: () => L(`Reforge the anvil into the ${form('steel')}`, `Reforger l’enclume en ${form('steel')}`),
  golem: () => L(`Hire a ${worker('forge_golem')}`, `Embaucher un ${worker('forge_golem')}`),
  runes: () => L('Set two runes in your hammer', 'Sertir deux runes dans votre marteau'),
  relic: () => L('Find a relic', 'Trouver une relique'),
  gildedAnvil: () => L(`Reforge the anvil into the ${form('gilded')}`, `Reforger l’enclume en ${form('gilded')}`),
  hundredMillion: () => L(`Produce ${formatInteger(1e8)} ingots in all`, `Produire ${formatInteger(1e8)} lingots en tout`),
  billion: () =>
    L(
      `Produce ${formatInteger(1e9)} ingots: then the forge can pass to an heir`,
      `Produire ${formatInteger(1e9)} lingots : la forge pourra alors passer à un héritier`,
    ),
  heir: () =>
    L(
      'Pass the forge on (Legacy tab): your heir starts over, stronger for good',
      'Transmettre la forge (onglet Héritage) : votre héritier recommence, plus fort pour toujours',
    ),
}

/** What a commission gives, in a few words. */
export function describeCommissionReward(reward: CommissionReward): string {
  switch (reward.type) {
    case 'coins':
      return L(`${reward.amount} Gold Coins`, `${reward.amount} pièces d’or`)
    case 'materials':
      return reward.minutes >= 60
        ? L(`an hour of your materials`, `une heure de vos matériaux`)
        : L(`${reward.minutes} min of your materials`, `${reward.minutes} min de vos matériaux`)
    case 'ingots':
      return L(`${reward.minutes} min of production`, `${reward.minutes} min de production`)
    case 'merchant':
      return L('a visit from the merchant', 'une visite du marchand')
    case 'embers':
      return L(`${reward.amount} Embers for your lineage`, `${reward.amount} Braises pour votre lignée`)
  }
}

export const COMMISSION_WORDS = {
  label: () => L('King’s commission', 'Commande du roi'),
  reward: () => L('Reward:', 'Récompense :'),
  collect: () => L('Collect', 'Recevoir'),
  merchantBusy: () => L('Take a scroll from the merchant first', 'Prenez d’abord un parchemin du marchand'),
}
