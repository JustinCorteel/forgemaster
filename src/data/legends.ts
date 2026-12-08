// v0.8.4: legendary armory orders are not just "Legendary Kite Shield": each one is a named piece
// with a line of its story, shown on the order, when the customer arrives and when it leaves the
// forge. Three per item, so the same name rarely comes twice in a row. All names are original.

export interface LegendDef {
  id: string
  name: string
  /** One line of its story, under 80 characters. */
  lore: string
}

/** Legends by item name (item names are unique across the customers in data/orders.ts). */
export const LEGENDS: Readonly<Record<string, readonly LegendDef[]>> = {
  // Town Guard
  "Guard's Sword": [
    { id: 'curfew', name: 'Curfew', lore: 'Every brawl in the lower town ends when it leaves the scabbard.' },
    { id: 'old_gatekeeper', name: 'The Old Gatekeeper', lore: 'Forty years on the north gate, and never opened to the wrong man.' },
    { id: 'lanternbright', name: 'Lanternbright', lore: 'It catches the lamplight and carries it down the darkest alley.' },
  ],
  'Belt Dagger': [
    { id: 'pickpockets_regret', name: "Pickpocket's Regret", lore: 'Many a thief reached for the purse and found this instead.' },
    { id: 'last_word', name: 'The Last Word', lore: 'It has settled more arguments than the magistrate.' },
    { id: 'little_sister', name: 'Little Sister', lore: "The captain's second blade, and the one she trusts most." },
  ],
  // Soldier
  'Round Shield': [
    { id: 'millstone', name: 'The Millstone', lore: 'It has turned aside more blades than a millstone turns grain.' },
    { id: 'greenhollow', name: "Greenhollow's Shield", lore: 'Painted with the sign of a village that still stands because of it.' },
    { id: 'old_dent', name: 'Old Dent', lore: 'Every dent has a name, and the whole company knows them by heart.' },
  ],
  'Battle Axe': [
    { id: 'oakfeller', name: 'Oakfeller', lore: 'Cleared a road through the Greywood in a single summer.' },
    { id: 'grudge', name: 'Grudge', lore: 'Carried through eleven wars by a man who forgave no one.' },
    { id: 'ferrymans_toll', name: "The Ferryman's Toll", lore: 'No one crosses the bridge it guards without paying.' },
  ],
  'Iron Helmet': [
    { id: 'thickskull', name: 'Thickskull', lore: 'Struck by a mace, a falling beam and a mule. Still unmarked.' },
    { id: 'iron_brow', name: 'The Iron Brow', lore: 'Its wearer has never once lowered his eyes on a battlefield.' },
    { id: 'morning_bell', name: 'Morning Bell', lore: 'Struck so often in one siege that the whole camp woke to it.' },
  ],
  // Knight
  'Plate Armor': [
    { id: 'unyielding_dawn', name: 'The Unyielding Dawn', lore: 'Worn through the longest night of the siege, and out at sunrise.' },
    { id: 'stillwater', name: 'Stillwater', lore: 'Polished so true that a charging foe sees himself coming.' },
    { id: 'vow_of_iron', name: 'Vow of Iron', lore: 'Never once unbuckled in retreat.' },
  ],
  Longsword: [
    { id: 'mercys_edge', name: "Mercy's Edge", lore: 'Drawn only to end a fight, never to start one.' },
    { id: 'long_argument', name: 'The Long Argument', lore: 'Its knight calls every duel a debate. She has never lost one.' },
    { id: 'hollowsong', name: 'Hollowsong', lore: 'It hums in the wind, a note only its knight can hear.' },
  ],
  'Kite Shield': [
    { id: 'arrowbane', name: 'Arrowbane', lore: 'No arrow has found the knight behind it in thirty years.' },
    { id: 'tower_unbowed', name: 'The Tower Unbowed', lore: 'It bears a tower that never fell, carried by a knight who never did.' },
    { id: 'shelter_of_ashford', name: 'Shelter of Ashford', lore: 'A whole village hid behind it once. That is the story, anyway.' },
  ],
  // Noble
  'Signet Ring': [
    { id: 'quiet_seal', name: 'The Quiet Seal', lore: 'One press in the wax opens doors that gold alone could not.' },
    { id: 'heirs_promise', name: "Heir's Promise", lore: 'Nine generations of heirs have sworn on it before the court.' },
    { id: 'duskgold', name: 'Duskgold', lore: 'It glows at sunset, the hour the old duke signed his peace.' },
  ],
  'Ceremonial Relic': [
    { id: 'lantern_of_saint_orrin', name: 'The Lantern of Saint Orrin', lore: 'Carried at the head of every harvest procession for three centuries.' },
    { id: 'founders_chalice', name: "The Founder's Chalice", lore: 'The first lord of the valley drank from it the night he swore to keep it.' },
    { id: 'long_winter_candle', name: 'Candle of the Long Winter', lore: 'Its flame burned through the year without a summer.' },
  ],
  'Engraved Armor': [
    { id: 'gilded_chronicle', name: 'The Gilded Chronicle', lore: 'Every battle of the house is engraved on it, with room left for yours.' },
    { id: 'peacocks_pride', name: "Peacock's Pride", lore: 'Too beautiful for war, say the jealous. It has been to nine.' },
    { id: 'thousand_names', name: 'Leaf of a Thousand Names', lore: 'An engraved forest where every leaf bears a name of the house.' },
  ],
  // Royal Steward
  "King's Guard Armor": [
    { id: 'thrones_shadow', name: "The Throne's Shadow", lore: 'Wherever the king stands, its wearer stands one pace behind.' },
    { id: 'oath_of_the_hundred', name: 'Oath of the Hundred', lore: 'The hundredth suit of the King\'s Guard, and the only one never replaced.' },
    { id: 'crownward', name: 'Crownward', lore: "Made for the guard at the king's right hand." },
  ],
  'Royal Seal Ring': [
    { id: 'kings_word', name: "The King's Word", lore: 'A letter sealed with it is law before it is opened.' },
    { id: 'seven_rivers', name: 'Seal of the Seven Rivers', lore: 'Every river of the kingdom is cut into the band.' },
    { id: 'coronation_stone', name: 'The Coronation Stone', lore: 'Worn once a reign, on the day the crown changes heads.' },
  ],
  'Banner Shield': [
    { id: 'last_charge', name: 'Standard of the Last Charge', lore: 'Its banner has been carried into every battle the kingdom won.' },
    { id: 'rallying_sun', name: 'The Rallying Sun', lore: 'When it is raised, the whole army knows where to stand.' },
    { id: 'unfurled', name: 'The Unfurled', lore: "Never lowered, not even for the old king's funeral." },
  ],
  // Dragon Slayer
  'Dragonbane Sword': [
    { id: 'wyrmsorrow', name: 'Wyrmsorrow', lore: 'The last thing three dragons ever saw.' },
    { id: 'cinderwake', name: 'Cinderwake', lore: 'Tempered in the breath of the dragon it was made to kill.' },
    { id: 'answer_to_fire', name: 'The Answer to Fire', lore: 'Every dragon asks the same question. This is the reply.' },
  ],
  'Scale-Proof Armor': [
    { id: 'ashmantle', name: 'Ashmantle', lore: 'Dragonfire has washed over it six times. It is barely warm.' },
    { id: 'fireproof_vow', name: 'The Fireproof Vow', lore: 'Its wearer swore to walk into the flames and out again. He did.' },
    { id: 'emberhide', name: 'Emberhide', lore: "Lined with a dragon's own scales, turned against their kin." },
  ],
  'Wyrm Ward Relic': [
    { id: 'heart_of_vharos', name: 'The Heart of Vharos', lore: "A dead dragon's heart-coal, still warm after a century." },
    { id: 'eye_of_the_old_wyrm', name: 'Eye of the Old Wyrm', lore: 'It never closes, and no dragon will come near it.' },
    { id: 'dragons_lullaby', name: "Dragon's Lullaby", lore: "Hung at the gate, it keeps the mountain's wyrms asleep." },
  ],
}

export const LEGEND_MAP: Readonly<Record<string, LegendDef>> = Object.fromEntries(
  Object.values(LEGENDS).flatMap((list) => list.map((l) => [l.id, l])),
)

/** The legend a legendary order of this item gets: picked by the order's number, so no dice are rolled. */
export function legendFor(itemName: string, orderId: number): LegendDef | undefined {
  const list = LEGENDS[itemName]
  return list && list.length > 0 ? list[Math.abs(Math.floor(orderId)) % list.length] : undefined
}

/** The legend of an order, if it is a legendary one that has a name. */
export function getOrderLegend(order: { rarity?: string; legend?: string }): LegendDef | undefined {
  return order.rarity === 'legendary' && order.legend ? LEGEND_MAP[order.legend] : undefined
}
