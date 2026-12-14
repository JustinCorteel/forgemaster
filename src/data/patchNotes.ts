/**
 * What's new in each stable release (v0.7.8), newest first, written for players. A stable release
 * gathers every test version since the previous one: add its entry, with `version` equal to
 * GAME_VERSION, just before passing the test version to stable. The game shows the entries a player
 * has not read yet once, after the update, and all of them on request.
 */
export interface PatchNote {
  version: string
  /** ISO date of the stable release. */
  date: string
  title: string
  changes: string[]
}

export const PATCH_NOTES: PatchNote[] = [
  {
    version: '0.12.1',
    date: '2026-12-14',
    title: 'Every ingot takes iron',
    changes: [
      'Your workers now ask for iron in proportion to what they forge: one iron for every 4 ingots of their own output (their upgrades count; the anvil, the lineage, the guild and the blessings don\'t). As your forge grows, the mine must follow, or the iron runs short and your machines slow down.',
      'Room to keep up: miners double their output at 10, 25, 50, 100, 150, 200, 250, 300, 400 and 500 in a gallery; the pickaxes go up to level 30 and the steel cable to level 25; the lift costs ×2.2 a level instead of ×3.',
      'A forge from an earlier version keeps its production: its mine gets the pickaxes, miners and lift it needs.',
      'The mine is painted like the forge, its miners are dwarves, the scene closes in on the works, and the cage stops at each gallery on its way up to load their ore.',
      'Each worker\'s card says what the mine\'s iron does for it: raw iron for the artisans, quality iron for the machines.',
      'Iron, steel and mithril no longer look alike: iron is a dark, rust-spotted ingot, steel carries its temper colours, and mithril is a faceted bar with a faint glow.',
    ],
  },
  {
    version: '0.12.0',
    date: '2026-12-13',
    title: "Grandfather's mine",
    changes: [
      'Your forge works scrap iron. After your first anvil reforge, a Forge / Mine switch opens grandfather\'s mine: tap the rock face to dig, hire miners, and the iron they bring up makes your workers produce more. Your artisans (Apprentices, Blacksmiths, Improved Furnaces) work the raw iron of the Iron Seam (×1.5); your machines, from the Mechanical Hammer on, need the quality iron of the Deep Iron (×2.5). The header shows what it does for the whole forge, like "Iron ×1.8".',
      'Copper and steel now come from the mine. The Copper Vein, at 40 m, feeds your Improved Furnaces, and the Deep Iron, at 120 m, gives the Industrial Workshops their steel. A material you have not reached yet tells you where to find it.',
      'The lift brings up a set amount of ore per second for all the galleries: when it is full, upgrade it. Forged pickaxes, timber props and a steel cable improve the mine with your ingots, copper and steel.',
      'Two events in the mine: a rich vein that triples a gallery for a minute if you tap it in time, and a cave-in to shore up within 20 seconds, or the gallery stops for 2 minutes. One strike in 400 finds a geode.',
      'The big machines, from the Mechanical Hammer on, make a third as much from scrap: the quality iron from the mine brings them back. A forge from an earlier version finds the mine already open, down to its copper and steel, and keeps about the same production.',
      'The old workers are worth pushing: their tiers 5 and 6 come at 125 and 150 instead of 150 and 200, and cost far less. When nothing is on sale, a worker\'s card shows what comes next and how far away it is.',
      'Tiers that boost the whole forge hit harder: ×1.1 becomes ×1.25, and the others follow, up to ×2 for A Living Legacy.',
      'Mastery: every kind of worker you own 100 of when you pass the forge on gives +1 Ember. The 3 Embers from the king\'s last commission are no longer taken back at the next handover.',
    ],
  },
  {
    version: '0.10.3',
    date: '2026-12-13',
    title: 'A clearer anvil, and no spending by mistake',
    changes: [
      'The Anvil tab now shows which anvil you have and how far along it you are (3/5), then the next anvil and how many levels away it is.',
      'Each anvil shows its power with the numbers that matter in gold. Tap an anvil in the row of forms to read its power and what it is made with.',
      '"What your anvil gives you" now lists the power of every anvil you have reached. The Steel, Crystal, Adamantite and Starmetal powers were missing.',
      'Buying anything outside the Workers tab now asks first: forge upgrades, the hammer and its runes, tools, the Guild Hall, the anvil and the Old Masters. "Don\'t ask again" turns the question off on this device, and Save & load turns it back on.',
    ],
  },
  {
    version: '0.10.1',
    date: '2026-12-09',
    title: "The king's commissions, and a new forge",
    changes: [
      'After the first hour, the king sends ten commissions, one at a time, all the way to your first heir: hire a Master Blacksmith, deliver 25 orders, reforge a Steel Anvil… Each one pays a reward you collect under the combo: Gold Coins, materials, ingots or a visit from the merchant. The last one gives your heir 3 Embers.',
      'Time away pays more: 2 hours at half rate as before, then low fires at 15% for up to 8 hours more. An 8-hour night now brings almost twice as much. The return report shows how long the forge burned at full and low fire, and where it stopped.',
      'From 100 million ingots produced, the Legacy tab tells you what your first heir would receive at 1 billion.',
      "The smith's journal, the book at the top: a guide to every part of the forge you have opened, with your own numbers, your stats for this generation and for the whole lineage, and a line for each generation. Time at the forge, best strike, orders and events are counted from this version.",
      'The forge is redrawn: a raised hearth under a stone arch, bricks and flagstones that show their age, the anvil on a stump, the fire lighting it from the left and a window cooling it from the right. Soot over the arch, scale around the anvil, a wet floor by the quenching tub.',
      "On phones, sound, music, vibration and language sit behind one Settings button, so long numbers fit at the top. The king's commission and the workers' figures take less room.",
    ],
  },
  {
    version: '0.9.3',
    date: '2026-12-09',
    title: 'Stronger runes',
    changes: [
      'Every rune now improves up to level 5, for a lot of rarer materials: copper and steel first, then crystals, mithril and adamantite. Drive gives your workers up to all of your combo, Final Blow is worth up to 25 strikes, Hammering forges up to 3 seconds of materials per strike, and Temper stores up to 3 seconds per strike.',
      'Each rune card shows its level, what the next one does and what it costs. Set and Take out sit next to the socket it is in.',
      'On phones, the game no longer zooms in by itself: a double tap, a pinch or a tap in a save code field leaves the page as it is.',
    ],
  },
  {
    version: '0.9.1',
    date: '2026-12-09',
    title: 'Your hammer, and a gentler start',
    changes: [
      'Your hammer has its own place in Upgrades. Its head opens up to three rune sockets, and its weight, with no last level, adds a share of your production to every strike. The Resonance upgrades became weight: you keep what you bought.',
      'Four runes, bought with materials and swapped freely: Drive (your workers share your combo), Final Blow (reaching White heat cashes in for 12 strikes), Hammering (every strike forges materials) and Temper (every strike stores time your workers spend at full rate while you are away).',
      'A gentler first hour: parts of the forge appear when they become useful. The armory now opens at 20,000 ingots produced, the tools with your first Gold Coin, the anvil with your first tool.',
      'Short notes point at what to do next, one at a time, and a goal line under the combo walks you through the first hour. "I know the game" turns the notes off, and Save & load shows them again.',
      'Every price says what it adds right now, like "+0.4/s (+9%)". Your production per second sits under your ingots: tap it to see where it comes from.',
      'English or French: the EN / FR button next to the sound switches the whole game, numbers included.',
      'On phones, the bottom bar has five buttons at most. Upgrades gathers the forge, your hammer, the tools and the anvil, picked at the top of the section.',
    ],
  },
  {
    version: '0.8.4',
    date: '2026-12-08',
    title: 'Every Ember counts',
    changes: [
      'Embers work differently: every Ember your line has earned adds 3% to production and to your blow, for good, whether you spend it or not. Learning from the Old Masters never weakens your forge any more.',
      'Embers you keep in hand add nothing more than spent ones, so spend them on the Old Masters. The Legacy tab shows the Embers you have earned and how many are left to spend.',
      'Each anvil form has its own look: copper bands, brushed steel, gilded scrolls, glowing crystal veins, elven engraving on mithril, adamantite seams that never cool, and starmetal full of stars.',
      'Your hammer changes with each level of the Hammer tool, from iron bands to a dragonbone handle. The Tools tab shows the hammer you have, and the Anvil tab shows each form as a small anvil.',
      'Legendary orders are named pieces with a story, like The Tower Unbowed or Curfew. Their name shows on the order, when the customer arrives, and when the piece leaves your forge.',
    ],
  },
  {
    version: '0.8.1',
    date: '2026-12-08',
    title: 'A forge that comes alive',
    changes: [
      'Your workshop fills up as you hire: the first Striker leaves his sledge by the hearth, Apprentices bring the bellows, Blacksmiths a quenching tub, Improved Furnaces a hood over a bigger fire, and Mechanical Hammers set gears turning on the wall.',
      'Strike bonuses show on your hammer: runes and flames for Hammer of Destiny and Rune Chalk, a green glint for Lucky Horseshoe, a steel-blue glow for Steady Rhythm, and a trail of light on every blow.',
      'Production bonuses make the fire roar, brighter and full of embers. It burns crystal blue while the crystal sings.',
      'On phones, bonus labels stay on the left so your hammer stays in view.',
    ],
  },
  {
    version: '0.7.9',
    date: '2026-12-08',
    title: "What's new",
    changes: [
      'This window: after each update it shows what changed, once. Read it again any time from the version under the game title, or from Save & load on a phone.',
    ],
  },
  {
    version: '0.7.7',
    date: '2026-12-08',
    title: 'The crystal sings',
    changes: [
      'The Crystal-Veined Anvil has a new power: 40 strikes fill the crystal, then it sings for 10 seconds and your workers produce twice as much. A small crystal next to your strike value fills up, then glows while it sings.',
      'Guild Workers, the rare scroll, now sends enough of your newest workers to raise your production by about 8%, and its card shows which workers and how much they add.',
      'Mother Lode, the epic scroll, now pays 20 minutes of production instead of 15.',
      'Material Cart shows the material it brings.',
      'Play on another device: in Save & load, Send to another device shares your save, and Paste loads it on the other one.',
      'The Materials column no longer jumps around as your stocks grow.',
    ],
  },
  {
    version: '0.7.2',
    date: '2026-12-08',
    title: 'Better on phones',
    changes: [
      'Strike texts stay inside the forge, and big messages no longer cover each other.',
      'The whole forge strikes: a tap beside the anvil counts.',
      'On phones the forge is bigger and the ×1 / ×10 / Max bar slimmer.',
      'The combo meter shows the bonuses you really get, Bellows included.',
    ],
  },
  {
    version: '0.7.1',
    date: '2026-12-08',
    title: 'FORGEMASTER on your phone',
    changes: [
      'Install the game as an app: it opens instantly, works offline and updates itself.',
      'Vibrations work in the app.',
      'Also in this first release: the Guild Hall, twelve relics to find, a power for each anvil form, and customer orders from Common to Legendary.',
    ],
  },
]
