// v0.8.5: the game's data in French, keyed by id (the English stays in src/data).
// tests/i18n.test.ts checks that every worker, upgrade, tool, relic… has its French here.
// Write plain spaces before : ; ! ? % and inside « »: the no-break spaces are added when shown.

type Text = { name: string; description: string }

export const FR_PRODUCERS: Record<string, Text & { plural: string }> = {
  striker: {
    name: 'Frappeur',
    plural: 'Frappeurs',
    description: 'Manie la grosse masse pendant que vous tenez le fer. Chaque coup frappe plus fort.',
  },
  apprentice: { name: 'Apprenti', plural: 'Apprentis', description: 'Tire le soufflet et balaie la calamine. Apprend à coups de marteau.' },
  blacksmith: { name: 'Forgeron', plural: 'Forgerons', description: 'Un forgeron aguerri, au bras sûr et aux bonnes tenailles.' },
  improved_furnace: {
    name: 'Fourneau amélioré',
    plural: 'Fourneaux améliorés',
    description: 'Des murs plus épais, des braises plus chaudes, une fonte plus rapide.',
  },
  mechanical_hammer: {
    name: 'Marteau mécanique',
    plural: 'Marteaux mécaniques',
    description: 'Un martinet mû par l’eau, qui ne se lasse jamais.',
  },
  industrial_workshop: {
    name: 'Atelier industriel',
    plural: 'Ateliers industriels',
    description: 'Toute une halle d’enclumes qui sonnent en rythme.',
  },
  master_blacksmith: {
    name: 'Maître forgeron',
    plural: 'Maîtres forgerons',
    description: 'Une légende du métier, qui apprend aux autres à frapper juste.',
  },
  forge_golem: { name: 'Golem de forge', plural: 'Golems de forge', description: 'De la pierre vivante, avec un fourneau pour cœur.' },
  enchanted_forge: {
    name: 'Forge enchantée',
    plural: 'Forges enchantées',
    description: 'Des runes gravées dans les briques font couler le fer toutes seules.',
  },
  dwarven_foundry: {
    name: 'Fonderie naine',
    plural: 'Fonderies naines',
    description: 'Des salles profondes où la montagne elle-même sert de fourneau.',
  },
  volcanic_forge: {
    name: 'Forge volcanique',
    plural: 'Forges volcaniques',
    description: 'Bâtie au bord d’un volcan. La lave se charge de la fonte.',
  },
  titan_anvil: {
    name: 'Enclume du Titan',
    plural: 'Enclumes du Titan',
    description: 'Une enclume grande comme une colline, frappée par un titan enchaîné.',
  },
  dragonfire_crucible: {
    name: 'Creuset du dragon',
    plural: 'Creusets du dragon',
    description: 'Un dragon souffle sur le creuset en échange d’une part de l’or.',
  },
  celestial_foundry: {
    name: 'Fonderie céleste',
    plural: 'Fonderies célestes',
    description: 'On y attrape les étoiles filantes, on les refroidit, on les aplatit au marteau.',
  },
  phoenix_hearth: {
    name: 'Foyer du phénix',
    plural: 'Foyers du phénix',
    description: 'Un feu qui est mort et a ressuscité, comme votre forge. Seul un héritier peut l’allumer.',
  },
}

/** Upgrades, global and per worker: name, description. */
export const FR_UPGRADES: Record<string, [name: string, description: string]> = {
  steel_hammer: ['Marteau d’acier', 'Une vraie tête d’acier à la place du vieux fer.'],
  blacksmith_technique: ['Technique du forgeron', 'Frapper de l’épaule, pas du poignet.'],
  double_strike: ['Double frappe', 'Laisser rebondir le marteau pour placer un second coup.'],
  powerful_bellows: ['Soufflets puissants', 'Des poumons plus grands pour chaque fourneau de l’atelier.'],
  master_artisan: ['Maître artisan', 'Vos ouvriers apprennent enfin les vieux secrets du métier.'],
  runic_anvil: ['Runes de frappe', 'Gravées sur la table du marteau, elles font sonner chaque coup d’un pouvoir ancien.'],
  guild_charter: ['Charte de la guilde', 'Les forgerons du royaume répondent désormais à votre forge.'],
  royal_warrant: ['Brevet royal', 'Par ordre de la couronne, votre fer passe en premier.'],
  dwarven_grip: ['Prise naine', 'Un manche gainé comme le font les gens de la montagne.'],
  imperial_contract: ['Contrat impérial', 'Toutes les armées de l’empire marchent sur votre fer.'],
  merchant_guild: ['Guilde marchande', 'Les caravanes portent votre fer aux quatre coins de la carte.'],
  dragon_pact: ['Pacte des dragons', 'Les dragons cessent de piller vos caravanes et se mettent à les garder.'],
  titans_oath: ['Serment des Titans', 'Les titans jurent de frapper pour vous jusqu’à ce que les montagnes s’usent.'],
  starmetal_hammer: ['Marteau de métal stellaire', 'Forgé dans la première étoile que vous ayez attrapée.'],
  celestial_mandate: ['Mandat céleste', 'Même les cieux vous commandent leur fer.'],
  // Striker
  striker_sledges: ['Masses plus lourdes', 'Deux fois plus de fer dans chaque volée.'],
  striker_rhythm: ['Appel et réponse', 'Vous tapez, le frappeur abat. À chaque fois.'],
  striker_shoulders: ['Épaules de fer', 'Des années à la masse forgent des bras comme des câbles.'],
  striker_thunder: ['Équipe du tonnerre', 'Cent masses qui tombent d’un seul coup font trembler toute la forge.'],
  striker_masters: ['Maîtres de la masse', 'Ils pourraient fendre l’enclume s’ils le voulaient.'],
  striker_legion: ['Légion de la masse', 'Le sol tremble quand vous levez votre marteau.'],
  // Apprentice
  eager_apprentices: ['Apprentis zélés', 'Du pain frais à midi fait des merveilles.'],
  apprentice_aprons: ['Bons tabliers', 'Moins de brûlures, moins de pauses.'],
  apprentice_papers: ['Brevets de compagnon', 'Promettez-leur un titre et ils travaillent deux fois plus.'],
  apprentice_school: ['École de la guilde', 'Ils transmettent ce que vous leur avez appris à tous les ouvriers de la forge.'],
  apprentice_masters: ['Plus des apprentis', 'Vos premiers apprentis tiennent leur propre forge, et vous envoient leurs meilleurs.'],
  apprentice_legacy: ['Un héritage vivant', 'Chaque forgeron du royaume a appris de quelqu’un que vous avez formé.'],
  // Blacksmith
  quality_tools: ['Outils de qualité', 'Des tenailles qui tiennent et des marteaux qui ne branlent pas.'],
  blacksmith_anvils: ['Enclumes partagées', 'Deux forgerons, une enclume, aucune attente.'],
  blacksmith_marks: ['Poinçons de forgeron', 'Chaque forgeron signe son ouvrage et en tire fierté.'],
  blacksmith_lineage: ['Nés à la forge', 'Des forgerons enfants de forgerons, et ainsi de suite.'],
  blacksmith_guild: ['Maison des forgerons', 'Chaque forgeron partage ses astuces avec le reste de la forge.'],
  blacksmith_rhythm: ['Chant du marteau', 'Toute la rue frappe en mesure avec vous.'],
  // Improved Furnace
  optimized_combustion: ['Combustion optimisée', 'Un meilleur tirage, un feu plus chaud, moins de charbon perdu.'],
  furnace_firebrick: ['Briques réfractaires', 'Elles gardent la chaleur toute la nuit.'],
  furnace_chimneys: ['Fondant pour cuivre', 'Une pincée de fondant et le cuivre coule tout seul.'],
  furnace_blast: ['Hauts fourneaux', 'Des soufflets mus par l’eau qui ne cessent jamais de respirer.'],
  furnace_heat: ['Chaleur sans fin', 'Vos fourneaux chauffent toute la forge.'],
  furnace_veins: ['Veines de cuivre', 'Les fourneaux tirent du cuivre de pierres qui n’en contenaient pas.'],
  // Mechanical Hammer
  twin_pistons: ['Pistons jumeaux', 'Deux marteaux sur une seule roue à aubes.'],
  hammer_cams: ['Cames huilées', 'Des roues plus souples, des coups plus rapides.'],
  hammer_wheels: ['Grandes roues à aubes', 'Des pales plus larges, des têtes plus lourdes.'],
  hammer_governors: ['Régulateurs d’horlogerie', 'Chaque marteau garde parfaitement la mesure, et vous aussi.'],
  hammer_steam: ['Marteaux-pilons à vapeur', 'L’eau n’a jamais été aussi forte.'],
  hammer_perpetual: ['Mouvement perpétuel', 'Ils ne s’arrêtent jamais, et la forge non plus.'],
  // Industrial Workshop
  production_line: ['Chaîne de production', 'Chaque enclume passe l’ouvrage à la suivante.'],
  workshop_shifts: ['Équipes de nuit', 'Les enclumes ne refroidissent jamais.'],
  workshop_cranes: ['Acier au creuset', 'Des creusets scellés changent le fer en acier deux fois plus vite.'],
  workshop_district: ['Quartier des fonderies', 'Des ateliers si serrés qu’ils partagent le même toit.'],
  workshop_standards: ['Normes communes', 'Chaque pièce s’adapte à chaque forge.'],
  workshop_empire: ['Empire industriel', 'Des cheminées à perte de vue.'],
  // Master Blacksmith
  renowned_masters: ['Maîtres renommés', 'On vient de loin pour apprendre auprès d’eux.'],
  master_quench: ['Trempes secrètes', 'De l’huile, de la saumure et quelque chose qu’ils refusent de nommer.'],
  master_patterns: ['Secrets des doreurs', 'De la feuille d’or fine comme un souffle, et deux fois plus.'],
  master_council: ['Conseil des grands maîtres', 'Ils vous regardent frapper et corrigent votre prise.'],
  master_legends: ['Légendes vivantes', 'On écrit des chansons sur leurs lames.'],
  master_hall: ['Salle des maîtres', 'Les meilleurs forgerons du royaume, sous un même toit.'],
  // Forge Golem
  incandescent_core: ['Cœur incandescent', 'Un cœur plus chaud pour chaque golem.'],
  golem_joints: ['Articulations de granit', 'Moins de fissures, des journées plus longues.'],
  golem_runes: ['Cœurs de cristal', 'Leurs cœurs font pousser des cristaux en refroidissant.'],
  golem_foundry: ['Fonderie de golems', 'Des golems qui construisent des golems.'],
  golem_legion: ['Légion de golems', 'La pierre ne dort pas.'],
  golem_colossi: ['Colosses', 'Des golems hauts comme des tours donnent un coup de main partout.'],
  // Enchanted Forge
  ancient_magic: ['Magie ancienne', 'Des runes plus vieilles, un feu plus fort.'],
  enchanted_moon: ['Fonte au clair de lune', 'Certaines runes ne s’éveillent que la nuit.'],
  enchanted_salamanders: ['Salamandres liées', 'Des esprits du feu gardent le foyer à la chaleur parfaite.'],
  enchanted_ward: ['Égide de l’archimage', 'Toute la forge brille de ses runes.'],
  enchanted_runes: ['Runes vivantes', 'Les runes se réécrivent pour brûler plus fort.'],
  enchanted_overflow: ['Débordement arcanique', 'Plus de magie qu’une forge n’a jamais été censée en contenir.'],
  // Dwarven Foundry
  dwarven_veins: ['Veines profondes', 'Le minerai monte tout droit des racines de la montagne.'],
  dwarven_hammers: ['Marteaux des ancêtres', 'Chaque marteau se souvient de son premier maître.'],
  dwarven_runes: ['Filons de mithril', 'Les nains savent où dort l’argent-acier.'],
  dwarven_king: ['Faveur du Roi de la Montagne', 'Toute la forteresse travaille désormais pour vous.'],
  dwarven_alliance: ['Alliance des forteresses', 'Sept montagnes, une seule forge.'],
  dwarven_deep: ['La forge la plus profonde', 'Là où la montagne elle-même est en fusion.'],
  // Volcanic Forge
  volcanic_channels: ['Canaux de lave', 'La roche en fusion coule tout droit dans les moules.'],
  volcanic_obsidian: ['Moules d’obsidienne', 'Ils ne se fendent jamais, si chaude que soit la coulée.'],
  volcanic_pumps: ['Pompes à magma', 'Pour tirer le feu d’encore plus bas.'],
  volcanic_heart: ['Cœur de la montagne', 'Vous avez percé le cœur du volcan.'],
  volcanic_eruption: ['Éruptions domptées', 'Chaque éruption remplit mille moules.'],
  volcanic_ring: ['Ceinture de feu', 'Chaque volcan de la carte vous obéit.'],
  // Titan's Anvil
  titan_chains: ['Chaînes plus longues', 'Un titan qui a la place d’élancer son bras frappe plus fort.'],
  titan_hammers: ['Marteaux de titan', 'Chaque tête pèse autant qu’une maison.'],
  titan_quake: ['Coups d’adamant', 'Seul un titan peut bosseler l’adamantite. Désormais, il la façonne.'],
  titan_lineage: ['Lignée des Titans', 'Leurs enfants ont pris le marteau à leur tour.'],
  titan_unchained: ['Déchaînés', 'Des titans libres travaillent plus dur que des titans enchaînés.'],
  titan_pantheon: ['Panthéon des forgerons', 'Les anciens dieux de la forge reprennent le travail.'],
  // Dragonfire Crucible
  dragon_treaty: ['Traité des dragons', 'Une plus grosse part de l’or, un souffle plus chaud.'],
  dragon_scales: ['Creusets garnis d’écailles', 'Seules des écailles de dragon contiennent le feu d’un dragon.'],
  dragon_brood: ['Mères de couvée', 'Plus de dragons, plus de feu.'],
  dragon_elder: ['Wyrm ancien', 'Le plus vieux dragon du monde travaille désormais à votre forge.'],
  dragon_hoard: ['Trésor partagé', 'Les dragons gardent vos réserves, et les grossissent.'],
  dragon_flight: ['Ciel d’ailes', 'Chaque dragon du monde souffle pour vous.'],
  // Celestial Foundry
  celestial_nets: ['Filets à étoiles', 'Attrapez deux fois plus d’étoiles filantes.'],
  celestial_comets: ['Crochets à comètes', 'Pourquoi attendre que les étoiles tombent ?'],
  celestial_moon: ['Récolte au clair de lune', 'Le métal stellaire refroidit mieux sous la pleine lune.'],
  celestial_constellation: ['Forge des constellations', 'Le ciel lui-même est votre atelier.'],
  celestial_sun: ['Forge solaire', 'Pourquoi s’arrêter aux étoiles ?'],
  celestial_heavens: ['Atelier des cieux', 'Les dieux vous commandent désormais leurs armes.'],
  // Phoenix Hearth
  phoenix_kindling: ['Petit bois de cendres', 'Les cendres d’hier allument le feu d’aujourd’hui.'],
  phoenix_plumage: ['Plumage ardent', 'Chaque plume est une flamme.'],
  phoenix_rebirth: ['Renaissance sans fin', 'Il ne s’éteint jamais longtemps.'],
  phoenix_song: ['Chant du phénix', 'Vous frappez en mesure avec son chant.'],
  phoenix_lineage: ['Lignée de flammes', 'Chaque génération brûle plus fort que la précédente.'],
  phoenix_eternal: ['Foyer éternel', 'Un feu plus vieux que la forge, et plus jeune chaque jour.'],
}

/** Tools: name, role, and each level's name and description. */
export const FR_TOOLS: Record<string, { name: string; role: string; levels: [string, string][] }> = {
  hammer: {
    name: 'Marteau',
    role: 'Chaque coup frappe plus fort',
    levels: [
      ['Marteau renforcé', 'Des bandes de fer autour de la tête l’empêchent de se fendre.'],
      ['Marteau trempé', 'Trempé dans l’huile, dur comme une montagne.'],
      ['Marteau de maître', 'Parfaitement équilibré. Il frappe presque tout seul.'],
      ['Marteau enchanté', 'Chaque coup tombe avec le poids de trois.'],
      ['Marteau gravé de runes', 'Les runes brillent un peu plus à chaque coup.'],
      ['Marteau en os de dragon', 'Léger comme une plume, dur comme une promesse.'],
    ],
  },
  bellows: {
    name: 'Soufflet',
    role: 'Des combos plus longs et plus forts',
    levels: [
      ['Soufflet perfectionné', 'Un air régulier, une chaleur régulière : le fer reste chaud plus longtemps.'],
      ['Soufflets jumeaux', 'Deux soufflets, un seul rythme.'],
      ['Soufflet Souffle-de-Dragon', 'On dit que le cuir vient d’un vrai dragon.'],
      ['Soufflet de la tempête', 'Une bourrasque assez forte pour tenir le fer chauffé à blanc à elle seule.'],
      ['Soufflet du phénix', 'Le feu repart chaque fois qu’il devrait mourir.'],
    ],
  },
  tongs: {
    name: 'Tenailles',
    role: 'De meilleurs événements',
    levels: [
      ['Tenailles de précision', 'Attraper un Lingot béni sans en faire tomber la moitié.'],
      ['Tenailles de maître', 'Les trouvailles heureuses semblent venir à elles.'],
      ['Tenailles de métal stellaire', 'Les bénédictions s’attardent quand on les tient.'],
      ['Tenailles d’argent lunaire', 'Elles ne laissent jamais filer une bénédiction.'],
      ['Tenailles du destin', 'La chance semble suivre qui les tient.'],
    ],
  },
  shop_sign: {
    name: 'Enseigne',
    role: 'Les clients viennent plus souvent',
    levels: [
      ['Planche peinte', 'Un marteau et une enclume, peints à la va-vite. Les gens la remarquent.'],
      ['Enseigne en fer forgé', 'Elle grince au vent et attire tous les regards de la rue.'],
      ['Enseigne dorée', 'La feuille d’or accroche le soleil depuis l’autre bout du marché.'],
      ['Bannière du héraut', 'Un héraut crie votre nom à chaque carrefour.'],
      ['Armoiries royales', 'Fournisseur de la couronne. Tout le monde veut ce que le roi possède.'],
    ],
  },
  display_rack: {
    name: 'Présentoir',
    role: 'Plus de commandes peuvent attendre',
    levels: [
      ['Râtelier d’armes', 'Vos plus belles lames près de la porte. Un client de plus peut attendre à l’intérieur.'],
      ['Salle d’exposition', 'Tout un mur d’acier, et des bancs pour les patients.'],
    ],
  },
  coin_mold: {
    name: 'Moule à pièces',
    role: 'Les coups font parfois tomber des pièces d’or',
    levels: [
      ['Moule en argile', 'De temps en temps, une goutte d’or tombe juste au bon endroit.'],
      ['Moule en bronze', 'Douze empreintes, et l’or semble les trouver.'],
      ['Moule du maître de la Monnaie', 'Volé à la Monnaie royale, à ce qu’on raconte.'],
    ],
  },
}

export const FR_ACHIEVEMENTS: Record<string, [name: string, description: string]> = {
  first_strike: ['Premier coup', 'Frapper l’enclume une fois.'],
  apprentice: ['Apprenti', 'Produire 100 lingots.'],
  hard_worker: ['Travailleur acharné', 'Frapper l’enclume 1 000 fois.'],
  small_business: ['Petite entreprise', 'Posséder 10 ouvriers.'],
  industrialist: ['Industriel', 'Produire 100 000 lingots.'],
  master_blacksmith: ['Maître forgeron', 'Produire 1 million de lingots.'],
  striking_rhythm: ['Le rythme de la frappe', 'Frapper l’enclume 10 000 fois.'],
  guild_master: ['Maître de guilde', 'Posséder 100 ouvriers.'],
  mountain_mover: ['Déplaceur de montagnes', 'Produire 1 milliard de lingots.'],
  army_of_smiths: ['Armée de forgerons', 'Posséder 500 ouvriers.'],
  legend_of_the_forge: ['Légende de la forge', 'Produire 1 000 milliards de lingots.'],
  passing_the_hammer: ['Passer le marteau', 'Transmettre la forge à un héritier.'],
  line_of_smiths: ['Une lignée de forgerons', 'Atteindre la cinquième génération de votre forge.'],
  golden_touch: ['Toucher d’or', 'Frapper une Étincelle dorée.'],
  wish_upon_a_star: ['Faire un vœu', 'Attraper une Étoile filante sur votre enclume.'],
  good_customer: ['Bon client', 'Prendre dix parchemins au marchand ambulant.'],
  legend_of_the_realm: ['Légende du royaume', 'Livrer une commande légendaire à l’armurerie.'],
  curiosity: ['Curiosité', 'Trouver votre première relique.'],
  collector: ['Collectionneur', 'Trouver six reliques.'],
  keeper_of_wonders: ['Gardien des merveilles', 'Trouver les douze reliques.'],
}

export const FR_EVENTS: Record<string, [name: string, description: string]> = {
  blessedIngot: ['Lingot béni', 'Ramassez-le pour une pluie de lingots.'],
  hammerOfDestiny: ['Marteau du destin', 'Coups ×10 pendant 15 secondes.'],
  overheatedFurnace: ['Fourneau surchauffé', 'Production passive ×2 pendant 30 secondes.'],
}

export const FR_JACKPOTS: Record<'spark' | 'starfall', string> = {
  spark: 'Étincelle dorée',
  starfall: 'Étoile filante',
}

/** Combo tiers, by their English name. */
export const FR_COMBO_TIERS: Record<string, string> = {
  'Hot iron': 'Fer chaud',
  'White heat': 'Chauffé à blanc',
}

/** Materials: name, description, and the notice when found (the participle agrees with the name). */
export const FR_MATERIALS: Record<string, { resource: string; description: string; found: string }> = {
  iron: { resource: 'Fer', description: 'Le pain quotidien de toute forge.', found: 'Fer découvert' },
  copper: { resource: 'Cuivre', description: 'Doux, brillant et facile à travailler.', found: 'Cuivre découvert' },
  steel: { resource: 'Acier', description: 'Du fer qui a appris la discipline.', found: 'Acier découvert' },
  gold: { resource: 'Or', description: 'Inutile pour les outils. Inestimable pour les rois.', found: 'Or découvert' },
  magical_crystals: {
    resource: 'Cristaux magiques',
    description: 'Ils bourdonnent quand la forge est chaude.',
    found: 'Cristaux magiques découverts',
  },
  mithril: { resource: 'Mithril', description: 'Léger comme la soie, plus dur que n’importe quel acier.', found: 'Mithril découvert' },
  adamantite: { resource: 'Adamantite', description: 'Aucun marteau de fer ne l’a jamais bosselée.', found: 'Adamantite découverte' },
  starmetal: {
    resource: 'Métal stellaire',
    description: 'Il est tombé du ciel, et il est encore chaud.',
    found: 'Métal stellaire découvert',
  },
}

export const FR_CLIENTS: Record<string, string> = {
  guard: 'Garde de la ville',
  soldier: 'Soldat',
  knight: 'Chevalier',
  noble: 'Noble',
  royal_steward: 'Intendant royal',
  dragon_slayer: 'Tueur de dragons',
}

/** Items customers order, by their English name (the name orders keep in saves). */
export const FR_ITEMS: Record<string, string> = {
  "Guard's Sword": 'Épée de garde',
  'Belt Dagger': 'Dague de ceinture',
  'Round Shield': 'Bouclier rond',
  'Battle Axe': 'Hache de bataille',
  'Iron Helmet': 'Casque de fer',
  'Plate Armor': 'Armure de plates',
  Longsword: 'Épée longue',
  'Kite Shield': 'Bouclier normand',
  'Signet Ring': 'Chevalière',
  'Ceremonial Relic': 'Relique de cérémonie',
  'Engraved Armor': 'Armure gravée',
  "King's Guard Armor": 'Armure de la garde royale',
  'Royal Seal Ring': 'Anneau du sceau royal',
  'Banner Shield': 'Bouclier armorié',
  'Dragonbane Sword': 'Épée tue-dragon',
  'Scale-Proof Armor': 'Armure pare-flammes',
  'Wyrm Ward Relic': 'Relique contre les wyrms',
}

/** Order rarities: the badge (feminine, une commande) and the adjective after an item's name. */
export const FR_RARITIES: Record<string, { badge: string; adjective: string }> = {
  common: { badge: 'Commune', adjective: 'commun' },
  uncommon: { badge: 'Peu commune', adjective: 'peu commun' },
  rare: { badge: 'Rare', adjective: 'rare' },
  epic: { badge: 'Épique', adjective: 'épique' },
  legendary: { badge: 'Légendaire', adjective: 'légendaire' },
}

export const FR_LEGENDS: Record<string, { name: string; lore: string }> = {
  curfew: { name: 'Couvre-Feu', lore: 'Toute bagarre de la ville basse s’arrête quand elle quitte son fourreau.' },
  old_gatekeeper: { name: 'Le Vieux Portier', lore: 'Quarante ans à la porte nord, jamais ouverte au mauvais homme.' },
  lanternbright: { name: 'Lueur-de-Lanterne', lore: 'Elle capte la lumière des lampes et la porte au fond des ruelles.' },
  pickpockets_regret: { name: 'Le Regret du Tire-Laine', lore: 'Plus d’un voleur a cherché la bourse et trouvé ceci à la place.' },
  last_word: { name: 'Le Dernier Mot', lore: 'Elle a réglé plus de disputes que le magistrat.' },
  little_sister: { name: 'Petite Sœur', lore: 'La seconde lame de la capitaine, celle en qui elle a le plus confiance.' },
  millstone: { name: 'La Meule', lore: 'Il a détourné plus de lames qu’une meule ne moud de grain.' },
  greenhollow: { name: 'Le Bouclier de Valvert', lore: 'Peint du blason d’un village encore debout grâce à lui.' },
  old_dent: { name: 'Vieille Bosse', lore: 'Chaque bosse a un nom, et toute la compagnie les connaît par cœur.' },
  oakfeller: { name: 'Abat-Chêne', lore: 'A ouvert une route à travers le Boisgris en un seul été.' },
  grudge: { name: 'Rancune', lore: 'Portée dans onze guerres par un homme qui n’a jamais pardonné.' },
  ferrymans_toll: { name: 'Le Péage du Passeur', lore: 'Nul ne traverse le pont qu’elle garde sans payer.' },
  thickskull: { name: 'Crâne-Dur', lore: 'Frappé par une masse, une poutre et une mule. Pas une marque.' },
  iron_brow: { name: 'Le Front de Fer', lore: 'Celui qui le porte n’a jamais baissé les yeux sur un champ de bataille.' },
  morning_bell: { name: 'La Cloche du Matin', lore: 'Frappé si souvent pendant un siège que tout le camp s’éveillait à son son.' },
  unyielding_dawn: { name: 'L’Aube Inflexible', lore: 'Portée pendant la plus longue nuit du siège, et debout au lever du jour.' },
  stillwater: { name: 'Eau-Dormante', lore: 'Si bien polie qu’un ennemi qui charge se voit venir.' },
  vow_of_iron: { name: 'Serment de Fer', lore: 'Jamais débouclée pendant une retraite.' },
  mercys_edge: { name: 'Le Fil de la Clémence', lore: 'Tirée seulement pour finir un combat, jamais pour en commencer un.' },
  long_argument: { name: 'Le Long Argument', lore: 'Pour celle qui la porte, chaque duel est un débat. Elle n’en a perdu aucun.' },
  hollowsong: { name: 'Chant-Creux', lore: 'Elle chante dans le vent, une note que seul son chevalier entend.' },
  arrowbane: { name: 'Fléau-des-Flèches', lore: 'Depuis trente ans, aucune flèche n’a atteint le chevalier qu’il abrite.' },
  tower_unbowed: { name: 'La Tour Insoumise', lore: 'Il porte une tour qui n’est jamais tombée, tenu par un chevalier non plus.' },
  shelter_of_ashford: {
    name: 'L’Abri de Gué-aux-Cendres',
    lore: 'Tout un village s’est caché derrière lui, un jour. C’est ce qu’on raconte.',
  },
  quiet_seal: { name: 'Le Sceau Silencieux', lore: 'Une pression dans la cire ouvre des portes que l’or seul n’ouvre pas.' },
  heirs_promise: { name: 'La Promesse de l’Héritier', lore: 'Neuf générations d’héritiers ont juré sur elle devant la cour.' },
  duskgold: { name: 'Or-du-Crépuscule', lore: 'Elle luit au couchant, l’heure où le vieux duc a signé la paix.' },
  lantern_of_saint_orrin: { name: 'La Lanterne de saint Orrin', lore: 'En tête de chaque procession des moissons depuis trois siècles.' },
  founders_chalice: { name: 'Le Calice du Fondateur', lore: 'Le premier seigneur de la vallée y a bu la nuit où il jura de la défendre.' },
  long_winter_candle: { name: 'La Chandelle du Long Hiver', lore: 'Sa flamme a brûlé toute l’année qui n’eut pas d’été.' },
  gilded_chronicle: { name: 'La Chronique Dorée', lore: 'Chaque bataille de la maison y est gravée, avec de la place pour la vôtre.' },
  peacocks_pride: { name: 'L’Orgueil du Paon', lore: 'Trop belle pour la guerre, disent les jaloux. Elle en a fait neuf.' },
  thousand_names: { name: 'La Feuille aux Mille Noms', lore: 'Une forêt gravée où chaque feuille porte un nom de la maison.' },
  thrones_shadow: { name: 'L’Ombre du Trône', lore: 'Partout où se tient le roi, celui qui la porte se tient un pas derrière.' },
  oath_of_the_hundred: { name: 'Le Serment des Cent', lore: 'La centième armure de la garde royale, la seule jamais remplacée.' },
  crownward: { name: 'Garde-Couronne', lore: 'Faite pour le garde qui se tient à la droite du roi.' },
  kings_word: { name: 'La Parole du Roi', lore: 'Une lettre scellée de cet anneau fait loi avant d’être ouverte.' },
  seven_rivers: { name: 'Le Sceau des Sept Rivières', lore: 'Chaque rivière du royaume est gravée dans l’anneau.' },
  coronation_stone: { name: 'La Pierre du Sacre', lore: 'Porté une fois par règne, le jour où la couronne change de tête.' },
  last_charge: { name: 'L’Étendard de la Dernière Charge', lore: 'Sa bannière a été de chaque bataille que le royaume a gagnée.' },
  rallying_sun: { name: 'Le Soleil du Ralliement', lore: 'Quand on le lève, toute l’armée sait où se tenir.' },
  unfurled: { name: 'Le Déployé', lore: 'Jamais abaissé, pas même aux funérailles du vieux roi.' },
  wyrmsorrow: { name: 'Chagrin-des-Wyrms', lore: 'La dernière chose qu’aient vue trois dragons.' },
  cinderwake: { name: 'Sillage-de-Cendres', lore: 'Trempée dans le souffle du dragon qu’elle devait tuer.' },
  answer_to_fire: { name: 'La Réponse au Feu', lore: 'Chaque dragon pose la même question. Voici la réponse.' },
  ashmantle: { name: 'Manteau-de-Cendre', lore: 'Le feu des dragons l’a balayée six fois. Elle est à peine tiède.' },
  fireproof_vow: { name: 'Le Vœu Ignifuge', lore: 'Son porteur a juré d’entrer dans les flammes et d’en ressortir. Il l’a fait.' },
  emberhide: { name: 'Peau-de-Braise', lore: 'Doublée des écailles d’un dragon, retournées contre les siens.' },
  heart_of_vharos: { name: 'Le Cœur de Vharos', lore: 'La braise du cœur d’un dragon mort, encore chaude après un siècle.' },
  eye_of_the_old_wyrm: { name: 'L’Œil du Vieux Wyrm', lore: 'Il ne se ferme jamais, et aucun dragon n’ose l’approcher.' },
  dragons_lullaby: { name: 'La Berceuse du Dragon', lore: 'Suspendue à la porte, elle garde endormis les wyrms de la montagne.' },
}

export const FR_RELICS: Record<string, { name: string; lore: string }> = {
  fallen_crown: { name: 'Couronne du Roi déchu', lore: 'Mise en gage par un roi qui a perdu sa guerre, jamais rachetée.' },
  first_hammer: { name: 'Marteau du Premier Forgeron', lore: 'Sa tête est usée en courbe par mille ans de mains.' },
  wyrm_scale: { name: 'Écaille de wyrm', lore: 'Encore chaude. Les étincelles semblent la chercher.' },
  star_nail: { name: 'Clou de fer stellaire', lore: 'Arraché au cœur d’une étoile tombée.' },
  oath_ring: { name: 'Anneau du serment', lore: 'Qui le porte paie ses dettes, et un peu plus.' },
  princes_seal: { name: 'Sceau des Princes marchands', lore: 'Une lettre portant ce sceau ouvre toutes les riches portes du royaume.' },
  alchemist_phial: { name: 'Fiole de l’alchimiste', lore: 'Une goutte sur le minerai et il rend deux fois plus de métal.' },
  runestone: { name: 'Pierre runique naine', lore: 'Ses runes disent « juste prix ». Les ouvriers y croient.' },
  everburning_coal: { name: 'Charbon éternel', lore: 'Il ne s’est pas éteint depuis trois cents ans.' },
  founders_charter: { name: 'Charte des Fondateurs', lore: 'La première page du livre de la guilde, signée par ses sept fondateurs.' },
  meteor_shard: { name: 'Éclat de météore', lore: 'Posé sur l’enclume, il fait couler le fer comme de l’eau.' },
  first_ember: { name: 'Braise de la Première Forge', lore: 'Portée de forge en forge depuis que le premier forgeron en a allumé une.' },
}

export const FR_MASTERS: Record<string, { name: string; title: string }> = {
  foreman: { name: 'Aldric l’Infatigable', title: 'A tenu cent forges sans jamais s’asseoir.' },
  iron_fist: { name: 'Brann Poing-de-Fer', title: 'A façonné sa première enclume à mains nues, dit-on.' },
  haggler: { name: 'Hesta la Marchandeuse', title: 'Aucune guilde n’a jamais obtenu d’elle un prix honnête.' },
  purse: { name: 'La Veuve Marrow', title: 'Tenait la bourse de la famille, et la gardait pleine.' },
  watchman: { name: 'Vieux Tom', title: 'Le veilleur de nuit. Il gardait les feux allumés pendant que la forge dormait.' },
  alchemist: { name: 'Ysolde l’Alchimiste', title: 'Savait tirer du cuivre d’un caillou de rivière.' },
  guildmaster: { name: 'Maître de guilde Corwin', title: 'Tous les chevaliers du royaume lui devaient une faveur.' },
  keeper: { name: 'Le Gardien des Braises', title: 'Veille sur les braises de tous les forgerons qui vous ont précédé.' },
}

/** Anvil forms: name, short name (the forms grid), description. */
export const FR_ANVIL_FORMS: Record<string, { name: string; short: string; description: string }> = {
  iron: {
    name: 'Enclume de fer',
    short: 'Fer',
    description: 'Là où tout forgeron commence. Une bonne table fait résonner chaque coup dans toute la forge.',
  },
  copper: {
    name: 'Enclume cerclée de cuivre',
    short: 'Cuivre',
    description: 'Les cerclages de cuivre la font chanter. De temps en temps, un coup tombe parfaitement.',
  },
  steel: {
    name: 'Enclume d’acier',
    short: 'Acier',
    description: 'Une table d’acier trempé qui sonne comme une cloche. Gardez un rythme régulier et chaque dixième coup sonne juste.',
  },
  gilded: { name: 'Enclume dorée', short: 'Dorée', description: 'Les clients paient plus quand ils voient où leur épée a été forgée.' },
  crystal: {
    name: 'Enclume veinée de cristal',
    short: 'Cristal',
    description:
      'Des cristaux parcourent le fer et se remplissent à chaque coup. Pleins, ils chantent, et tout l’atelier travaille au rythme du chant.',
  },
  mithril: {
    name: 'Enclume de mithril',
    short: 'Mithril',
    description: 'Si légère qu’elle sonne toute seule : un coup à demi-force chaque seconde.',
  },
  adamantite: {
    name: 'Enclume d’adamantite',
    short: 'Adamantite',
    description: 'L’adamantite ne refroidit jamais. Une fois le fer chaud, il reste chaud.',
  },
  starmetal: {
    name: 'Enclume de métal stellaire',
    short: 'Stellaire',
    description: 'Forgée dans une étoile tombée. Votre frappe est trois fois plus forte.',
  },
}

export const FR_GUILD: Record<string, { name: string; title: string }> = {
  charter: { name: 'Charte des forgerons', title: 'La guilde se porte garante de votre forge, et chaque main y travaille plus dur.' },
  masters_seal: { name: 'Sceau des maîtres', title: 'Frappé seulement par les forgerons que la guilde appelle maîtres.' },
  town_crier: { name: 'Crieur public', title: 'Votre nom crié sur chaque place : les clients viennent plus tôt.' },
  trade_routes: { name: 'Routes commerciales', title: 'Les caravanes amènent de loin des clients plus riches.' },
  assay_office: { name: 'Bureau d’essai', title: 'Les essayeurs de la guilde trient chaque débris de métal que trouvent vos ouvriers.' },
}

export const FR_SCROLLS: Record<string, string> = {
  forge_frenzy: 'Frénésie de la forge',
  bountiful_ore: 'Minerai abondant',
  royal_commission: 'Commande royale',
  material_cart: 'Charrette de matériaux',
  rune_chalk: 'Craie runique',
  guild_workers: 'Ouvriers de la guilde',
  steady_rhythm: 'Rythme régulier',
  lucky_horseshoe: 'Fer à cheval porte-bonheur',
  smiths_wager: 'Le Pari du forgeron',
  light_hammer: 'Marteau léger',
  forge_blessing: 'Bénédiction de la forge',
  mother_lode: 'Filon-mère',
}

export const FR_PATCH_NOTES: Record<string, { title: string; changes: string[] }> = {
  '0.12.1': {
    title: 'Chaque lingot consomme du fer',
    changes: [
      'Vos ouvriers demandent maintenant du fer à la mesure de ce qu’ils forgent : un fer pour 4 lingots de leur propre production (leurs améliorations comptent ; l’enclume, l’héritage, la guilde et les bénédictions non). Quand votre forge grandit, la mine doit suivre, sinon le fer manque et vos machines ralentissent.',
      'De quoi suivre : les mineurs doublent leur extraction à 10, 25, 50, 100, 150, 200, 250, 300, 400 et 500 dans une galerie ; les pioches montent jusqu’au niveau 30 et le câble d’acier jusqu’au niveau 25 ; le monte-charge coûte ×2,2 par niveau au lieu de ×3.',
      'Une forge d’une version précédente garde sa production : sa mine reçoit les pioches, les mineurs et le monte-charge qu’il lui faut.',
      'La mine est peinte comme la forge, ses mineurs sont des nains, la scène se resserre sur les travaux, et la cage s’arrête à chaque galerie en remontant pour charger leur minerai.',
      'La carte de chaque ouvrier dit ce que le fer de la mine lui apporte : le fer brut pour les artisans, le fer de qualité pour les machines.',
      'Le fer, l’acier et le mithril ne se confondent plus : le fer est un lingot sombre taché de rouille, l’acier porte ses couleurs de trempe, et le mithril est une barre facettée qui luit doucement.',
    ],
  },
  '0.12.0': {
    title: 'La mine de grand-père',
    changes: [
      'Votre forge travaille de la ferraille. Après votre première refonte de l’enclume, un sélecteur Forge / Mine ouvre la mine de grand-père : touchez la paroi pour creuser, embauchez des mineurs, et le fer qu’ils remontent fait produire davantage vos ouvriers. Vos artisans (Apprentis, Forgerons, Fourneaux améliorés) travaillent le fer brut du Filon de fer (×1,5) ; vos machines, à partir du Marteau mécanique, ont besoin du fer de qualité du Fer profond (×2,5). L’en-tête affiche ce que cela donne pour toute la forge, par exemple « Fer ×1,8 ».',
      'Le cuivre et l’acier viennent maintenant de la mine. La Veine de cuivre, à 40 m, alimente vos Fourneaux améliorés, et le Fer profond, à 120 m, donne leur acier aux Ateliers industriels. Un matériau que vous n’avez pas encore atteint dit où le trouver.',
      'Le monte-charge remonte une quantité fixe de minerai par seconde pour toutes les galeries : quand il est plein, améliorez-le. Pioches forgées, étais de bois et câble d’acier améliorent la mine avec vos lingots, votre cuivre et votre acier.',
      'Deux événements dans la mine : un filon riche qui triple une galerie pendant une minute si vous le touchez à temps, et un éboulement à étayer en 20 secondes, sinon la galerie s’arrête 2 minutes. Un coup de pioche sur 400 trouve une géode.',
      'Les grosses machines, à partir du Marteau mécanique, produisent trois fois moins avec de la ferraille : le fer de qualité de la mine les remet à niveau. Une forge d’une version précédente trouve la mine déjà ouverte jusqu’à son cuivre et son acier, et garde à peu près la même production.',
      'Les anciens ouvriers valent la peine d’être poussés : leurs paliers 5 et 6 tombent à 125 et 150 au lieu de 150 et 200, et coûtent bien moins cher. Quand rien n’est en vente, la carte d’un ouvrier dit ce qui vient et à quelle distance.',
      'Les paliers qui profitent à toute la forge frappent plus fort : ×1,1 devient ×1,25, et les autres suivent, jusqu’à ×2 pour Un héritage vivant.',
      'Maîtrise : chaque type d’ouvrier possédé à 100 exemplaires quand vous transmettez la forge rapporte +1 Braise. Les 3 Braises de la dernière commande du roi ne sont plus reprises à la transmission suivante.',
    ],
  },
  '0.10.3': {
    title: 'Une enclume plus claire, et plus d’achat par erreur',
    changes: [
      'L’onglet Enclume montre maintenant quelle enclume vous avez et où vous en êtes sur elle (3/5), puis la prochaine enclume et dans combien de niveaux elle arrive.',
      'Chaque enclume affiche son pouvoir, avec les chiffres importants en or. Touchez une enclume dans la frise des formes pour lire son pouvoir et ce qu’il faut pour la forger.',
      '« Ce que votre enclume vous donne » liste maintenant le pouvoir de chaque enclume atteinte. Ceux de l’acier, du cristal, de l’adamantite et du métal stellaire manquaient.',
      'Tout achat hors de l’onglet Ouvriers demande maintenant confirmation : améliorations de la forge, marteau et runes, outils, Maison de la guilde, enclume et Anciens Maîtres. « Ne plus demander » coupe la question sur cet appareil, et Sauvegarde la remet.',
    ],
  },
  '0.10.1': {
    title: 'Les commandes du roi, et une forge neuve',
    changes: [
      'Après la première heure, le roi envoie dix commandes, une à la fois, jusqu’à votre premier héritier : embaucher un Maître forgeron, livrer 25 commandes, reforger une Enclume d’acier… Chacune paie une récompense à recevoir sous le combo : pièces d’or, matériaux, lingots ou une visite du marchand. La dernière donne 3 Braises à votre héritier.',
      'L’absence rapporte plus : 2 heures à moitié de la production comme avant, puis des feux couvés à 15 % pendant 8 heures de plus au maximum. Une nuit de 8 heures rapporte maintenant presque le double. Le rapport de retour montre combien de temps la forge a brûlé à plein feu et en feux couvés, et où elle s’est arrêtée.',
      'Dès 100 millions de lingots produits, l’onglet Héritage dit ce que recevrait votre premier héritier à 1 milliard.',
      'Le journal du forgeron, le livre en haut de l’écran : un guide de chaque partie de la forge déjà ouverte, avec vos propres chiffres, vos statistiques pour cette génération et pour toute la lignée, et une ligne par génération. Le temps à la forge, le meilleur coup, les commandes et les événements sont comptés à partir de cette version.',
      'La forge est redessinée : un foyer surélevé sous une arche de pierre, des briques et des dalles qui ont vécu, l’enclume sur une souche, le feu qui l’éclaire par la gauche et une fenêtre qui la refroidit par la droite. De la suie sur l’arche, de la calamine autour de l’enclume, le sol mouillé près du baquet de trempe.',
      'Sur téléphone, le son, la musique, les vibrations et la langue passent derrière un seul bouton Réglages, pour que les grands nombres tiennent en haut. La commande du roi et les chiffres des ouvriers prennent moins de place.',
    ],
  },
  '0.9.3': {
    title: 'Des runes plus fortes',
    changes: [
      'Chaque rune s’améliore maintenant jusqu’au niveau 5, contre beaucoup de matériaux de plus en plus rares : cuivre et acier d’abord, puis cristaux, mithril et adamantite. L’Élan donne à vos ouvriers jusqu’à tout votre combo, le Coup final vaut jusqu’à 25 coups, le Martelage forge jusqu’à 3 secondes de matériaux par coup, et la Trempe met jusqu’à 3 secondes en réserve par coup.',
      'La carte de chaque rune montre son niveau, ce que fait le suivant et ce qu’il coûte. Sertir et Retirer se trouvent à côté de l’emplacement qu’elle occupe.',
      'Sur téléphone, le jeu ne zoome plus tout seul : un double tap, un pincement ou un tap dans un champ de code de sauvegarde laissent la page comme elle est.',
    ],
  },
  '0.9.1': {
    title: 'Votre marteau, et des débuts plus doux',
    changes: [
      'Votre marteau a sa propre place dans Améliorations. Sa tête ouvre jusqu’à trois emplacements de runes, et son poids, sans dernier niveau, ajoute une part de votre production à chaque coup. Les améliorations de Résonance sont devenues du poids : vous gardez ce que vous aviez acheté.',
      'Quatre runes, achetées avec des matériaux et échangées librement : Élan (vos ouvriers partagent votre combo), Coup final (atteindre « Chauffé à blanc » rapporte 12 coups d’un coup), Martelage (chaque coup forge des matériaux) et Trempe (chaque coup met en réserve du temps que vos ouvriers dépensent à plein régime en votre absence).',
      'Une première heure plus douce : les parties de la forge apparaissent quand elles deviennent utiles. L’armurerie ouvre maintenant à 20 000 lingots produits, les outils avec votre première pièce d’or, l’enclume avec votre premier outil.',
      'De courtes notes montrent quoi faire ensuite, une à la fois, et une ligne d’objectif sous le combo vous guide pendant la première heure. « Je connais le jeu » coupe les notes, et Sauvegarde permet de les revoir.',
      'Chaque prix dit ce qu’il rapporte tout de suite, par exemple « +0,4/s (+9 %) ». Votre production par seconde s’affiche sous vos lingots : touchez-la pour voir d’où elle vient.',
      'Anglais ou français : le bouton EN / FR à côté du son change tout le jeu, nombres compris.',
      'Sur téléphone, la barre du bas a cinq boutons au plus. Améliorations regroupe la forge, votre marteau, les outils et l’enclume, au choix en haut de la section.',
    ],
  },
  '0.8.4': {
    title: 'Chaque Braise compte',
    changes: [
      'Les Braises fonctionnent autrement : chaque Braise gagnée par votre lignée ajoute 3 % à la production et à votre frappe, pour de bon, qu’elle soit dépensée ou non. Apprendre des Anciens Maîtres n’affaiblit plus jamais votre forge.',
      'Garder des Braises en main ne rapporte rien de plus que de les dépenser : dépensez-les auprès des Anciens Maîtres. L’onglet Héritage montre les Braises gagnées et celles qui restent à dépenser.',
      'Chaque forme d’enclume a son propre aspect : cerclages de cuivre, acier brossé, rinceaux dorés, veines de cristal lumineuses, gravure elfique sur le mithril, joints d’adamantite qui ne refroidissent jamais, et métal stellaire plein d’étoiles.',
      'Votre marteau change à chaque niveau de l’outil Marteau, des bandes de fer jusqu’au manche en os de dragon. L’onglet Outils montre le marteau que vous avez, et l’onglet Enclume montre chaque forme en petite enclume.',
      'Les commandes légendaires sont des pièces nommées, avec une histoire, comme La Tour Insoumise ou Couvre-Feu. Leur nom apparaît sur la commande, à l’arrivée du client et quand la pièce quitte votre forge.',
    ],
  },
  '0.8.1': {
    title: 'Une forge qui prend vie',
    changes: [
      'Votre atelier se remplit à mesure que vous embauchez : le premier Frappeur laisse sa masse près du foyer, les Apprentis apportent le soufflet, les Forgerons un bac de trempe, les Fourneaux améliorés une hotte au-dessus d’un plus grand feu, et les Marteaux mécaniques font tourner des engrenages au mur.',
      'Les bonus de frappe se voient sur votre marteau : runes et flammes pour le Marteau du destin et la Craie runique, éclat vert pour le Fer à cheval porte-bonheur, lueur bleu acier pour le Rythme régulier, et une traînée de lumière à chaque coup.',
      'Les bonus de production font rugir le feu, plus vif et plein de braises. Il brûle bleu cristal quand le cristal chante.',
      'Sur téléphone, les étiquettes de bonus restent à gauche pour laisser voir votre marteau.',
    ],
  },
  '0.7.9': {
    title: 'Nouveautés',
    changes: [
      'Cette fenêtre : après chaque mise à jour, elle montre ce qui a changé, une fois. Relisez-la quand vous voulez depuis la version sous le titre du jeu, ou depuis Sauvegarde sur téléphone.',
    ],
  },
  '0.7.7': {
    title: 'Le cristal chante',
    changes: [
      'L’Enclume veinée de cristal a un nouveau pouvoir : 40 coups remplissent le cristal, puis il chante pendant 10 secondes et vos ouvriers produisent deux fois plus. Un petit cristal à côté de la valeur de votre coup se remplit, puis brille pendant le chant.',
      'Ouvriers de la guilde, le parchemin rare, envoie maintenant assez de vos ouvriers les plus récents pour augmenter votre production d’environ 8 %, et sa carte montre lesquels et ce qu’ils ajoutent.',
      'Filon-mère, le parchemin épique, rapporte maintenant 20 minutes de production au lieu de 15.',
      'La Charrette de matériaux montre le matériau qu’elle apporte.',
      'Jouer sur un autre appareil : dans Sauvegarde, Envoyer vers un autre appareil partage votre partie, et Coller la charge sur l’autre.',
      'La colonne des matériaux ne bouge plus quand vos stocks grandissent.',
    ],
  },
  '0.7.2': {
    title: 'Mieux sur téléphone',
    changes: [
      'Les textes de frappe restent dans la forge, et les grands messages ne se couvrent plus.',
      'Toute la forge frappe : un tap à côté de l’enclume compte.',
      'Sur téléphone, la forge est plus grande et la barre ×1 / ×10 / Max plus fine.',
      'La jauge de combo montre les bonus que vous obtenez vraiment, Soufflet compris.',
    ],
  },
  '0.7.1': {
    title: 'FORGEMASTER sur votre téléphone',
    changes: [
      'Installez le jeu comme une application : il s’ouvre instantanément, marche hors ligne et se met à jour tout seul.',
      'Les vibrations marchent dans l’application.',
      'Aussi dans cette première version : la Maison de la guilde, douze reliques à trouver, un pouvoir pour chaque forme d’enclume, et des commandes de Commune à Légendaire.',
    ],
  },
}

/** v0.9.1: the hammer's runes (what they do: systems/hammer.ts describeRune). */
export const FR_RUNES: Record<string, { name: string }> = {
  elan: { name: 'Rune d’Élan' },
  finisher: { name: 'Rune du Coup final' },
  hammering: { name: 'Rune de Martelage' },
  temper: { name: 'Rune de Trempe' },
}
