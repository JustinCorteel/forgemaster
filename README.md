# FORGEMASTER — Prototype 0.12.1

Jeu incrémental / clicker dans une forge médiévale-fantasy. React + TypeScript + Vite, sans backend.

## 0.12.1 — chaque lingot consomme du fer

Retour : « on ne manque jamais de fer, la mine sert peu ». La demande grandissait au nombre de têtes (0,1 fer/s par ouvrier) alors que l'offre doublait à chaque palier et à chaque niveau de pioche, pour des coûts qui ne suivaient pas l'économie : dans une partie à 2 T, 148 mineurs du Filon sortaient 1 180 fers/s pour 31 demandés.

- **La demande suit la production** : chaque ouvrier demande, par seconde, sa propre production (paliers et améliorations comptés ; pas l'enclume, l'héritage, la guilde ni les bénédictions) ÷ 4 lingots par fer (`MINE.ingotsPerIron`). Une forge ×1 000 demande ×1 000 de fer. Un fer brut par seconde vaut toujours 2 lingots par seconde, un fer de qualité 6.
- **De quoi suivre** : paliers de mineurs (×2) à 10, 25, 50, 100, 150, 200, 250, 300, 400 et 500 ; pioches jusqu'au niveau 30 (20 000 lingots, ×2,5 par niveau ; cuivre ×1,4) ; câble d'acier jusqu'au niveau 25 (500 000 lingots, ×2,5 ; acier ×1,4) ; monte-charge à ×2,2 par niveau au lieu de ×3. C'est la variante « plus chère » choisie pour la tester : la mine pèse 3,5 % des lingots dépensés en actif, 9 % en régulier, 7 % en idle.
- **Les sauvegardes d'avant** gardent leur production : au chargement d'une sauvegarde antérieure à 0.12.1, la mine reçoit sans frais les pioches (le moins de niveaux possible pour rester sous 200 mineurs par galerie), les mineurs et le monte-charge qu'il faut pour couvrir sa demande (`topUpMine`). Rien n'est retiré.
- Le simulateur a un mode `SIM_NO_MINE=1` : un joueur qui ouvre la mine et n'y investit jamais.

Rythme mesuré : 1 T en 6 h 53 pour le joueur actif (6 h 05 en 0.12.0), 21 h 22 pour le joueur régulier (17 h 05), 25 h 42 en idle (20 h 56). Le début ne bouge pas (mine à 8 min, cuivre à 17 min). Sans investir dans la mine, 1 T arrive en 15 h 15 et 30 h 30. Les cibles de la spec (6 h 30 et 16 h) sont dépassées : à recalibrer après les tests en jeu si la mine plus chère convainc.

## 0.12.0 — la mine de grand-père (étape 1)

Retour : allonger la partie autrement qu'avec des ouvriers toujours plus chers. La forge ne travaille plus que de la ferraille ; le vrai fer, le cuivre et le fer de l'acier viennent d'une mine, avec son propre écran. Spec : le doc « FORGEMASTER — Spec de la mine (étape 1) ».

- **La découverte** : après la première refonte de l'enclume, un sélecteur « Forge | Mine » apparaît en haut à gauche de la forge. Le premier passage ouvre la mine de grand-père : le Filon de fer (10 m) et un premier mineur. L'objectif suivant est la Veine de cuivre, à 40 m.
- **Trois couches** : Filon de fer (10 m, fer brut), Veine de cuivre (40 m), Fer profond (120 m, fer de qualité, cinq fois plus dur à creuser). On creuse en touchant la paroi (0,05 m par coup) et avec les mineurs de la galerie la plus profonde (0,01 m/s chacun). Chaque couche atteinte offre un mineur. Un coup sur 400 trouve une géode : 2 min de production.
- **Chaque type d'ouvrier a son fer** : les artisans (Apprentis, Forgerons, Fourneaux améliorés) travaillent le fer brut du Filon de fer (×1,5), les machines, à partir du Marteau mécanique, le fer de qualité du Fer profond (×2,5). Chaque ouvrier demande 0,1 fer par seconde de son type (pas les Frappeurs), la ferraille complète ce qui manque (×1), et aucun fer ne remplace l'autre. Au début, le fer de qualité remplaçait aussi le fer brut : une fois le Fer profond atteint, le Filon ne servait plus à rien et le monte-charge partagé n'était plus un choix. L'en-tête affiche l'effet sur toute la forge (« Fer ×1,6 », avec le détail artisans/machines en infobulle) ; sous la scène, « Fer des artisans : 2,2 / 13 par s ×1,09 · Fer des machines : 3 / 3 par s ×2,5 » ; chaque carte de galerie de fer dit si ses ouvriers en ont assez. Chaque carte d'ouvrier le dit aussi, sous sa production : « ×1,5 fer brut », « ×2,5 fer de qualité », « (il en manque) » en orange, ou « Sur ferraille : un tiers de sa force » pour une machine sans fer de qualité. Le taux « chacun » et la part de la production incluent maintenant ce fer (avant, ils l'oubliaient, et les parts n'atteignaient pas 100 %). Le détail de la production a sa ligne « Fer de la mine de grand-père ».
- **Le cuivre et l'acier sortent de la mine** : les Fourneaux fondent le minerai de cuivre livré, les Ateliers font l'acier avec le fer de qualité (2 pour 1). Le fer de qualité sert aux deux sans se partager. Un matériau miné qu'on n'a pas encore atteint dit où le trouver (« Dans la mine de grand-père, à 40 m »).
- **Le monte-charge** remonte 3 minerais par seconde, ×1,5 par niveau (500 lingots, ×3 par niveau). Plein, il répartit sa place entre les galeries au prorata, et les tas s'accumulent en bas.
- **Les mineurs** coûtent ×1,15 chacun (150 lingots au Filon, 1 500 au cuivre, 1 M au Fer profond) et doublent leur extraction à 10, 25, 50 et 100 dans une galerie.
- **L'équipement** : Pioches forgées (×2 par niveau pour l'extraction et le creusement, 5 niveaux, du cuivre dès le niveau 2), Étais de bois (éboulements deux fois plus rares par niveau et 10 s de plus pour étayer, 3 niveaux), Câble d'acier (monte-charge ×2 par niveau, 5 niveaux, payé en acier).
- **Deux événements** : le filon riche (toutes les 5 à 10 min ; 20 s pour le toucher, puis ×3 pendant 1 min) et l'éboulement (toutes les 10 à 15 min ; 20 s pour étayer, sinon la galerie s'arrête 2 min).
- **Les grosses machines tournent au tiers sur la ferraille** : à partir du Marteau mécanique, la production de base est divisée par 3. Avec le fer de qualité (×2,5), elles retrouvent 83 % de leur ancienne production ; les artisans, eux, gagnent ×1,5 avec le fer brut. Sans cette baisse, la mine faisait tomber 1 T en 3 h 18 pour le joueur actif.
- **Commandes** : un client qui demande un matériau ne vient que si la forge en produit : pas de commande de cuivre avant la Veine de cuivre.
- **Les anciennes sauvegardes** trouvent la mine déjà ouverte si la forge a produit 10 000 lingots : jusqu'au cuivre (40 m), ou jusqu'au Fer profond (120 m) à partir de 100 000. Elle a assez de mineurs pour les artisans, les machines, les fourneaux et les ateliers, et un monte-charge à la hauteur. Les forges avancées perdent environ 10 % : une forge à 35 M lingots passe de 296 à 268 lingots/s, une à 180 M (30 Marteaux mécaniques) de 452 à 402 ; une petite forge à 60 000 gagne ×1,5 (8 → 12/s).
- **Transmettre la forge** : l'héritier retrouve la mine ouverte, au Filon de fer avec un mineur.
- **La mine est peinte comme la forge** (`mineArt.ts`), en trois passes. D'abord les matériaux : des strates à la limite ondulée, avec leurs pierres, leurs litages, leurs failles et leur minerai en lentilles (fer rouille, malachite, magnétite) ; au-dessus, un ciel de nuit avec la lune, des collines et des sapins, la cabane du treuil avec sa fenêtre allumée, le chevalement, le terril et un wagonnet. Dessous, un puits boisé (cadres, garnissage, guides de la cage) et des galeries taillées dans la roche (cadres calés, rails sur traverses, chariot chargé, pelle, lampe à huile, chandelle au front de taille). Ensuite la lumière : lampes et bougie chaudes, une cage qui éclaire le puits en descendant, l'obscurité qui monte avec la profondeur et loin des travaux. Enfin la crasse : eau qui suinte le long du puits, rouille sous le fer, suie au-dessus des lampes. Le décor est une image dessinée une fois ; seuls la cage, la poulie (qui tourne avec elle), les tas, les nains et les flammes sont animés.
- **Une scène qu'on voit** : le cadre se resserre sur le puits et les galeries, jusqu'un peu sous le fond du puits (par paliers, pour que le décor change rarement), avec de la place en haut pour le sélecteur Forge / Mine. Sur téléphone, la mine prend 60 % de la hauteur au lieu de 51 %. Résultat : la scène est deux fois plus grande qu'avant. **Le monte-charge fait sa tournée** : la cage descend vide jusqu'à la galerie la plus profonde, y charge son minerai, remonte en s'arrêtant à chaque galerie pour charger le sien (une rangée de blocs par galerie, à sa couleur), puis vide tout en surface. La poulie tourne avec la corde. **La pioche du puits** se lève puis frappe la paroi en tournant autour de la poignée, avec des éclats de roche ; avant, elle tournait à l'envers, autour du coin du dessin.
- **Les mineurs sont des nains** : casque de fer à nasal et bande de bronze, barbe jusqu'à la ceinture (rousse, brune, grise ou noire, une équipe par galerie), pioche à deux pointes. Une lampe à huile pend dans chaque galerie. L'icône de la pioche a maintenant sa tête entière.
- Sur téléphone, la barre du bas propose Galeries, Monte-charge, Équipement, Héritage et Stock quand on est à la mine. Le guide, les bulles d'aide et le journal expliquent la mine.

Rythme mesuré (`npx tsx scripts/simulate-balance.ts`, le bot gère la mine) : 1 T en 6 h 05 pour le joueur actif (5 h 36 en 0.11.0), 17 h 05 pour le joueur régulier (14 h 32), 20 h 56 en idle (18 h 21). Le joueur actif ouvre la mine à 8 min, atteint le cuivre à 17 min et le Fer profond à 48 min ; l'enclume cerclée de cuivre arrive à 19 min et l'enclume d'acier à 1 h 22 (15 et 48 min en 0.11.0). Les cibles restent celles de la spec (1 T vers 6 h 30 en actif, 16 h en régulier) : on recalibrera sur la durée. Sur plusieurs générations (`npm run simulate:legacy`), les cinq générations prennent 32 h 47 au lieu de 28 h 12.

## 0.11.0 — une raison de pousser les anciens ouvriers

Retour : les hauts paliers des premiers ouvriers n'intéressaient personne, on ne les atteignait jamais.

- **Paliers 5 et 6 rapprochés** : ils tombent à 125 et 150 exemplaires au lieu de 150 et 200 (le 200 coûtait environ mille fois le 150). Leur prix d'amélioration passe de ×30 Md et ×30 000 Md le prix de base de l'ouvrier à ×300 M et ×10 Md.
- **La carte dit ce qui vient** quand aucune amélioration n'est en vente : « À 100 : leur production ×4, puis à 125 : toute la production ×1,1 », avec une barre de progression et ce que coûtent les ouvriers manquants en temps de production (« Encore 27, soit environ 12 min de production », ou « déjà à votre portée »). Les effets qui profitent à toute la forge sont en doré, comme leurs cases.
- **La maîtrise** : chaque type d'ouvrier possédé à 100 exemplaires au moment de transmettre la forge rapporte +1 Braise, en plus de celles de la production. L'Héritage affiche « Maîtrise : N sur 15 » avec les noms, le gain total (« +70 Braises, dont 1 pour vos ouvriers maîtrisés ») ; la carte d'un ouvrier maîtrisé porte la marque « Maîtrisé », et l'objectif à 100 annonce la Braise qui attend. Ces mentions n'apparaissent qu'une fois l'Héritage connu.
- **Correction** : les 3 Braises de la dernière commande du roi étaient reprises à la transmission suivante (elles comptaient comme une avance sur la production). Les Braises offertes (commande, maîtrise) sont maintenant comptées à part (`legacy.bonusEmbers`) ; une sauvegarde 0.10 retrouve ce compte toute seule (ce qui dépasse la valeur de la production de la lignée).
- Le journal explique les six paliers, l'objectif sur la carte et la maîtrise.
- **Les paliers qui profitent à toute la forge frappent plus fort** : ×1,1 devient ×1,25 (huit paliers), et le reste suit pour garder l'ordre : ×1,15 → ×1,3, ×1,2 → ×1,4, ×1,25 et ×1,3 → ×1,5, et l'Héritage vivant de l'Apprenti (150) ×1,5 → ×2. À ×1,1, le palier « toute la production » rapportait souvent moins que le palier ×4 de l'ouvrier juste avant.

Rythme mesuré (`npx tsx scripts/simulate-balance.ts`, le bot regarde maintenant deux paliers devant) : 1 T en 5 h 36 pour le joueur actif (6 h 08 en 0.10.3), 14 h 32 pour le joueur régulier (15 h 24), 18 h 21 en idle (18 h 47 avant les paliers renforcés). Rien ne change avant 1 Md : ces paliers arrivent après. Le bot actif atteint désormais les paliers 125 et 150 de l'Apprenti et le 125 du Forgeron avant 1 T. Sur plusieurs générations (`npm run simulate:legacy`), la première partie finit avec 141 Braises au lieu de 126, et les cinq générations prennent 28 h 12 au lieu de 30 h 43.

## 0.10.3 — l'onglet Enclume, plus clair

Retour d'un joueur : on ne sait pas bien à quelle enclume on est, ni dans combien de niveaux arrive la suivante.

- **En haut, l'enclume actuelle** : son nom et sa progression sur ses 5 niveaux (pastilles et « 3/5 »), le niveau global en plus petit, puis la prochaine enclume et dans combien de niveaux elle arrive (« Enclume dorée dans 3 niveaux »). On y lit aussi le pouvoir de l'enclume actuelle.
- **Juste dessous, le prochain niveau à acheter.** La carte dit où il tombe (« Acier 4/5 »). Le bouton Reforger reste ainsi visible sans défiler sur téléphone, où le paragraphe d'introduction est masqué.
- **Puis la prochaine enclume en détail** : à quel niveau elle arrive, son pouvoir et son matériau. Elle est masquée quand c'est le prochain niveau : la carte « Refondre » le dit déjà.
- **La frise des 8 enclumes** montre pour chaque case :
  - les niveaux qu'elle couvre ;
  - une coche pour une enclume terminée, « 3/5 » pour l'enclume actuelle, « dans 3 » pour la prochaine.
  
  Toucher une case affiche son pouvoir et son matériau sous la frise. Avant, ce n'était qu'une infobulle au survol, invisible sur téléphone. La prochaine enclume est toujours nommée, même si son matériau n'est pas encore découvert.
- **« Ce que votre enclume vous donne »** : les multiplicateurs, puis le pouvoir de chaque enclume atteinte. Il manquait ceux de l'acier (le 10e coup), du cristal, de l'adamantite et du métal stellaire : au niveau 13, on ne voyait pas ce que faisait l'enclume d'acier.
- **Les chiffres qui comptent ressortent en or** (+25 %, ×5, 10e, 3 %…), dans les pouvoirs comme dans l'introduction.

## 0.10.2 — confirmer avant d'acheter

Retour d'un joueur : on dépense parfois sans être sûr.

- **Une fenêtre « Confirmer l'achat ? »** s'ouvre avant chaque achat, sauf dans l'onglet Ouvriers (les ouvriers et leurs améliorations, achetés souvent et pour peu). Elle concerne :
  - les améliorations de la forge ;
  - le marteau : sa tête, son poids, l'achat et l'amélioration des runes ;
  - les outils et la Maison de la guilde ;
  - l'enclume ;
  - les Anciens Maîtres.
- **Son contenu** : le nom de l'achat, ce qu'il fait, ce qu'il rapporte tout de suite (le même gain que sur la carte) et tout ce qu'il coûte (lingots, matériau, pièces d'or ou Braises).
- **Les boutons** :
  - « Annuler » ou Échap ne dépensent rien ;
  - le bouton principal reprend le mot de la carte (Acheter, Améliorer, Alourdir, Reforger, Refondre, Apprendre).
- **« Ne plus demander sur cet appareil »** achète puis coupe la question. On la réactive dans Sauvegarde (« Demander confirmation avant chaque achat »). Le choix est enregistré sur l'appareil, comme le son et la musique.
- **Ce qui ne demande pas** :
  - les livraisons de l'armurerie et l'Hôtel des monnaies : ce sont des échanges, pas des achats ;
  - sertir ou retirer une rune : c'est gratuit ;
  - transmettre la forge, qui avait déjà sa propre confirmation.
- **Divers** :
  - Les cases à cocher d'une fenêtre sont maintenant atteignables au clavier (Tab).
  - Les réglages du son ne remplacent plus les autres choix enregistrés à côté d'eux.

## 0.10.1 — la forge redessinée

Le décor derrière l'enclume, repris en trois passes, toujours en vectoriel.

- **Un matériau sur chaque surface.**
  - **Mur** : les briques varient (teintes, quelques briques brûlées, réparées, ébréchées, fendues ou manquantes), avec une assise de pierre au pied du mur.
  - **Foyer surélevé** : le feu brûle maintenant sur une table de pierre à hauteur de hanche, sous une arche de onze claveaux avec une clé. Un cendrier rougeoie dessous.
  - **Sol** en dalles, plus larges vers l'avant.
  - **Râtelier** : une vraie poutre sur deux équerres de fer.
  - **Billot** : une souche avec ses racines, son écorce, un cerclage de fer et ses cernes.
- **La lumière.**
  - Le feu éclaire l'enclume et le billot par la gauche, avec un liseré chaud.
  - Une fenêtre hors champ, à droite, donne un liseré froid et une tache de lumière au sol.
  - Le mur s'assombrit vers le haut et en s'éloignant du feu, et les ombres partent vers la droite.
  - Le décor a un trait plus fin et moins noir que l'enclume : il reste derrière elle.
- **La crasse dirigée** :
  - de la suie au-dessus de l'arche ;
  - des brûlures de braises tombées devant le foyer ;
  - de la calamine autour du billot ;
  - des coulures de rouille sous les crochets ;
  - le sol mouillé autour du baquet de trempe.
- **Les objets des ouvriers suivent** : le soufflet est dessiné de profil comme le reste de la scène (deux planches articulées, le cuir plissé, le bec en laiton vers le feu ; c'était l'icône du jeu vue de dessus), reculé au pied du foyer, plus petit, le bec vers le cendrier, et la hotte coiffe le foyer surélevé.
- **Performances** : le décor fixe reste une seule image calculée une fois par taille d'écran, et ses briques, dalles et éclats sont placés par un tirage fixe (la même forge à chaque chargement). Rien de plus ne bouge à chaque coup.
- **Sur téléphone** :
  - **Réglages** : le son, la musique, les vibrations et la langue passent derrière un seul bouton qui ouvre un petit menu, avec le nom et l'état de chaque réglage. Un toucher ailleurs ou Échap le referme. Avec le bouton du journal, il y avait six boutons dans l'en-tête, et un solde un peu long (« 2,40 M ») passait sous le bouton du son. Il en reste trois : Réglages, Journal, Sauvegarde. Sur grand écran, rien ne change.
  - **La commande du roi tient en deux lignes** : la tâche et son compteur, puis le numéro de la commande et la récompense. Elle en prenait quatre et rétrécissait l'enclume. Les récompenses disent « 30 min » au lieu de « 30 minutes ».
  - **Cartes d'ouvriers** : « chacun » et « en tout » prennent une ligne sur toute la largeur de la carte, au lieu d'une colonne de quelques lettres sur cinq lignes. Le gain, le prix et le bouton suivent, à droite.

## 0.10.0 — un but après la première heure, et un journal

- **Les commandes du roi.** Quand les objectifs de la première heure sont faits, la ligne sous l'enclume propose dix commandes plus longues, une à la fois, chacune avec sa récompense à recevoir (bouton « Recevoir ») :

  | # | Commande | Récompense |
  |---|---|---|
  | 1 | Embaucher un Maître forgeron | 25 pièces d'or |
  | 2 | Livrer 25 commandes | 30 min de matériaux |
  | 3 | Enclume d'acier (niveau 11) | visite du marchand |
  | 4 | Un Golem de forge | 20 min de production |
  | 5 | Deux runes serties | 60 pièces d'or |
  | 6 | Une relique | 1 h de matériaux |
  | 7 | Enclume dorée (niveau 16) | 150 pièces d'or |
  | 8 | 100 millions de lingots produits | visite du marchand |
  | 9 | 1 milliard produit | 30 min de production |
  | 10 | Transmettre la forge | 3 Braises, reçues par l'héritier |

  Elles vont de la fin de la première heure au premier Héritage (1 milliard vers 3 h 15 en jeu actif, 7 h 30 en casual, d'après le simulateur). Une visite du marchand attend s'il est déjà à l'établi. Une lignée qui a déjà transmis la forge ne les reçoit pas.
- **L'absence rapporte plus.** 2 h à 50 % comme avant, puis des « feux couvés » à 15 % pendant 8 h de plus au maximum. Une nuit de 8 h rapporte environ 1 h 55 de production au lieu de 1 h, toujours moins que jouer. Le rapport de retour montre une frise : la part à plein feu, la part en feux couvés, et l'endroit où la forge s'est arrêtée si l'absence a dépassé 10 h. Le Veilleur de nuit et la Trempe allongent toujours la première partie.
- **L'Héritage se voit plus tôt.** Dès 100 millions, l'onglet Héritage dit ce que le premier héritier recevrait à 1 milliard (20 Braises, ×1,60 production et frappe).
  - Le seuil reste à 1 milliard. À 300 millions, le casual ne gagnerait qu'environ 1 h 30 (6 h au lieu de 7 h 28), et le premier héritier partirait avec 9 Braises au lieu de 20 : un départ plus faible pour un gain de temps modeste.
- **Le journal du forgeron** (le livre dans l'en-tête), en trois onglets :
  - **Guide** : une fiche par partie du jeu déjà ouverte, avec vos chiffres du moment (ce que rapporte un coup, les paliers du combo avec vos soufflets, vos runes et leur niveau, l'enclume, le marchand, l'absence avec votre durée de Veilleur de nuit…). Les nouvelles parties s'ajoutent à mesure qu'elles s'ouvrent.
  - **Statistiques** : la génération en cours (temps à la forge, lingots, production, commandes) et toute la lignée (temps, lingots, coups, meilleur coup, commandes, commandes légendaires, événements, étincelles, étoiles filantes, parchemins, reliques, héritiers, Braises).
  - **Lignée** : une ligne par génération (temps à la forge, lingots, Braises), la partie en cours en tête.
- **Ce qui est compté depuis la 0.10** : temps à la forge, meilleur coup, commandes livrées et événements attrapés sur toute la lignée. Ils partent de 0 dans une ancienne sauvegarde. Les générations transmises avant la 0.10 n'ont pas de ligne dans l'historique (le journal le dit). Une entrée d'historique abîmée est ignorée, la sauvegarde reste valide.
- Pas d'indicateur « forge pleine dans X » pendant l'absence : sans serveur, le jeu ne peut pas prévenir quand il est fermé. L'information est dans le rapport de retour et dans la fiche « Pendant votre absence » du guide.

## 0.9.3 — les runes s'améliorent

- **Chaque rune monte jusqu'au niveau 5.** Le niveau 1, c'est l'achat. Les niveaux 2 à 5 coûtent beaucoup de matériaux de plus en plus rares : à peu près une heure de production de ce matériau au moment où il devient accessible (simulateur). Sur la carte : le niveau (« 2/5 », et cinq pastilles sous la rune), ce que fait le niveau suivant, son prix et « Améliorer ».

  | Rune | Niv. 1 → 5 | Niv. 2 | Niv. 3 | Niv. 4 | Niv. 5 |
  |---|---|---|---|---|---|
  | Élan | 50 % → 100 % du combo | 50 000 cuivre | 30 000 acier | 20 000 cristaux | 25 000 mithril |
  | Coup final | 12 → 25 coups | 20 000 acier | 15 000 cristaux | 15 000 mithril | 5 000 adamantite |
  | Martelage | 1 → 3 s de matériaux | 80 000 cuivre | 50 000 acier | 30 000 cristaux | 30 000 mithril |
  | Trempe | 1 → 3 s en réserve | 20 000 acier | 15 000 cristaux | 15 000 mithril | 5 000 adamantite |

  Valeurs intermédiaires : Élan 60 / 70 / 85 %, Coup final 15 / 18 / 21, Martelage et Trempe 1,5 / 2 / 2,5 s.
- **Pourquoi des matériaux** : en fin de partie, ils s'empilent sans usage (le simulateur montre des millions de cuivre et des centaines de milliers d'acier et de cristaux). Les runes deviennent leur débouché.
- **« Sertir » et « Retirer »** passent sur la ligne d'état de la carte. Le bouton principal sert à acheter ou à améliorer.
- **Équilibrage** (temps pour atteindre 1T) :
  - actif avec trois runes : 6 h 08, contre 6 h 56 en 0.9.2 (les niveaux tombent entre 1 h 20 et 5 h) ;
  - casual avec le Martelage : 15 h 24 contre 16 h 49 ;
  - idle : 18 h 53, sans changement.
- Une sauvegarde de 0.9.1 ou 0.9.2 garde ses runes au niveau 1. Le simulateur sait maintenant acheter les niveaux et peut afficher les stocks de matériaux toutes les 30 min (`onHalfHour`).

## 0.9.2 — plus de zoom sur téléphone

La page se zoomait parfois sur téléphone et le restait. Trois causes, trois corrections :
- **Double tap et pincement** : `touch-action: pan-x pan-y` sur la page. On peut toujours faire défiler, mais un double tap ou un pincement ne zoome plus.
- **Safari sur iPhone**, qui ignore ces réglages pour le pincement : `src/noZoom.ts` annule ses gestes et les déplacements à deux doigts. Le viewport bloque aussi l'échelle (`maximum-scale=1, user-scalable=no`) pour les autres navigateurs.
- **Champs de texte** (code de sauvegarde) : un iPhone zoome sur un champ de moins de 16 px et reste zoomé après. Sur écran tactile, ils passent à 16 px.
- Les e2e vérifient qu'un double tap et un pincement ne zooment pas.

## 0.9.1 — le marteau

Constat (simulateur, joueur actif) : le marteau était fini à mi-partie, et en fin de partie un coup n'était plus que « 6 % de la production ». Ni le marteau ni les améliorations de frappe ne pesaient encore.

- **Le marteau devient une section d'Améliorations** : onglets Forge | Marteau dans le bandeau du bas sur PC, et Forge | Marteau | Outils | Enclume sur téléphone. Il quitte les Outils et apparaît avec la première pièce d'or. Il a trois parties.
  - **La tête** : les 6 niveaux de l'ancien outil Marteau, payés en pièces d'or. Ils ouvrent les emplacements de runes, aux niveaux 2, 4 et 6.
  - **Le poids** : des niveaux sans fin, payés en lingots (40 000, puis ×3). Chacun ajoute 0,5 % de la production à chaque coup. Il remplace les 4 améliorations de Résonance : une sauvegarde qui en avait reçoit 2 niveaux de poids par amélioration.
  - **Les runes** : quatre, achetées une fois avec des matériaux, puis échangées librement entre les emplacements. Elles brillent dans le manche du marteau de la forge.
    - **Élan** (800 cuivre) : tant que le combo est allumé, les ouvriers reçoivent la moitié de son bonus. L'indice du combo le dit (« ouvriers +13 % »), et la production s'affiche en orange.
    - **Coup final** (300 acier) : le coup qui atteint « Chauffé à blanc » vaut 12 coups, puis le combo retombe à « Fer chaud ».
    - **Martelage** (1 500 cuivre) : chaque coup forge aussi une seconde des matériaux des ouvriers.
    - **Trempe** (200 or) : chaque coup met une seconde en réserve, jusqu'à la limite d'absence. Au retour, ce temps est payé à 100 % au lieu de 50 %, et le rapport d'absence le montre.
- **Avec un héritier**, le marteau repart de zéro (tête, poids, runes), comme les outils.
- **Équilibrage** (simulateur, temps pour atteindre 1T) :
  - le poids seul vaut l'ancienne Résonance (actif 8 h 34, contre 8 h 35) ;
  - Élan fait gagner 16 %, Coup final 11 % et Martelage 2 %, avec un net effet en milieu de partie (1B 8 % plus tôt) ;
  - l'actif avec ses trois runes arrive en 6 h 56, le casual en 16 h 49 (contre 17 h 16), l'idle ne bouge pas (18 h 53) ;
  - la Trempe n'est pas simulée, car le bot ne s'absente jamais.
- Code : `src/data/hammer.ts`, `src/systems/hammer.ts`, `src/components/HammerPanel.tsx`. Tests : `tests/hammer.test.ts`.

## 0.9.0 — la première heure, pas à pas

Retour des joueurs : on se perd, on ne comprend pas ce que change un achat, tout est visible trop tôt.

- **Les sections apparaissent quand elles servent** (`src/systems/guide.ts`) :
  - au départ, la forge et les ouvriers seuls ; sur téléphone, pas de barre du bas tant qu’il n’y a qu’une section ;
  - les améliorations quand la première est à moitié payée (200 lingots produits) ;
  - les matériaux avec le cuivre (10 000) ;
  - l’armurerie à **20 000** lingots produits (1 000 avant), les pièces d’or avec elle ;
  - les outils avec la première pièce d’or, l’enclume avec le premier outil, les reliques avec la première trouvée.

  Une section montrée le reste, d’une génération à l’autre. Le marchand attend que les outils soient ouverts (il y a alors de l’or à dépenser) et passe 90 s plus tard.
- **Un tutoriel en bulles** (`Coach.tsx`) : une seule note à la fois, posée à côté de ce qu’il faut faire.
  - Les notes : frapper, embaucher un Apprenti, le combo, attraper un événement, le marchand, puis une note par section qui apparaît.
  - Une note s’en va quand on fait la chose, ou quand on ouvre la section : sur téléphone, elle montre d’abord le bouton de la barre, puis l’onglet en haut d’Améliorations.
  - « Compris » lit une note, « Je connais le jeu » les coupe toutes : les nouvelles sections sont alors annoncées par un avis.
  - « Revoir le tutoriel » dans Sauvegarde. Les sauvegardes déjà avancées (armurerie atteinte, ou forge déjà transmise) et les héritiers n’ont pas le tutoriel.
- **Une ligne d’objectif** sous le combo (`GoalLine.tsx`), avec sa progression. Dix objectifs, de « Frapper l’enclume 20 fois » à « Produire 1 million de lingots ». Un objectif atteint reste coché un instant, puis la ligne passe au suivant et disparaît après le dernier.
- **Ce que change un achat** (`src/systems/preview.ts`, `GainTag.tsx`) :
  - sur chaque ouvrier, à côté du prix : « +0,4/s (+9 %) » pour la quantité choisie (×1, ×10, Max) ;
  - pour un Frappeur, le gain est par coup ;
  - aussi sur les améliorations des ouvriers, les améliorations de la forge, les outils, l’enclume et la Maison de la guilde ;
  - un petit effet secondaire à côté d’un gros gain n’est pas affiché.
- **La production lisible** :
  - « +32,5 lingots par seconde » sous le solde, en vert, ou en orange quand un événement la booste ;
  - « +9 % » monte à côté après un achat qui accélère la forge ;
  - les cartes d’ouvrier disent « En tout : 2,83/s (9 %) ».
- **La fiche de production** : un tap sur le solde l’ouvre.
  - Par seconde : chaque ouvrier avec sa part, puis ce qui les multiplie (améliorations, enclume, héritage, guilde, bénédictions, événements en cours).
  - Par coup : votre frappe et ses multiplicateurs, les Frappeurs, la Résonance, et la valeur avec le combo du moment.
- **Équilibrage** (simulateur, mêmes profils qu’avant) : l’arrivée à 1T ne bouge pratiquement pas (actif 8 h 35, casual 17 h 16, idle 18 h 54). Le début est un peu plus lent : 100K en 15 min au lieu de 13 en actif, 1 h 02 au lieu de 56 min en casual.
- Tests : `tests/guide.test.ts` et `tests/preview.test.ts`. Les e2e passent la première bulle de chaque forge de test (« Je connais le jeu ») et vérifient le tutoriel à part.

## 0.8.6 — moins de boutons sur téléphone

- **La barre du bas** passe de 7 boutons à 5 au maximum (4 avant l’Héritage) : Ouvriers, Améliorations, Armurerie, Héritage, Stock.
- **Améliorations** regroupe ce qui rend la forge plus forte. On choisit en haut de la section entre :
  - **Forge** : les améliorations globales ;
  - **Outils** : les outils et la Maison de la guilde ;
  - **Enclume**.

  Ces onglets restent visibles quand la liste défile. Un point les signale quand quelque chose peut y être acheté, en plus du point sur le bouton Améliorations. Le bouton rouvre la dernière partie consultée.
- **Sur PC**, rien ne change : les onglets du panneau de droite et le bandeau des améliorations tiennent à l’écran.
- Code : `src/components/ImproveTabs.tsx` ; dans `sections.ts`, `getImproveTabs`, `improveShown` et `phoneNavShown`. Les e2e vérifient le nombre de boutons et les trois parties.

## 0.8.5 — anglais ou français

- **Un bouton EN / FR** dans la barre d’outils, à côté du son et de la musique. Il affiche la langue en cours, et un clic passe à l’autre. L’anglais reste la langue par défaut. Le choix est gardé sur l’appareil (`forgemaster.lang`, ou `forgemaster-test.lang` sur le canal test), pas dans la sauvegarde, comme les réglages du son.
- **Tout est traduit** : interface, avis, fenêtres, noms et descriptions des ouvriers (15), améliorations (109), outils (26 niveaux), succès, événements, matériaux, clients et objets, les 51 légendes, reliques, Anciens Maîtres, formes d’enclume, Maison de la guilde, parchemins du marchand et notes de version.
- **Nombres à la française** : virgule décimale, espace fine pour les milliers (1 234), k / M / Md / Bn / Bd… en abrégé, « 4,1 milliards » en long (échelle longue : milliard = 10⁹, billion = 10¹²), espace insécable avant % et les deux-points, « j » pour les jours.
- **Comment c’est construit** (`src/i18n`) :
  - `L('Deliver', 'Livrer')` là où le texte est affiché ;
  - le français des données est dans `src/i18n/fr.ts`, rangé par identifiant, et `src/i18n/data.ts` donne chaque entrée dans la langue en cours ;
  - les espaces insécables de la typographie française sont ajoutées automatiquement ;
  - `tests/i18n.test.ts` échoue si une entrée de données n’a pas son français, par exemple un nouvel ouvrier ajouté sans traduction.
- Au passage, la Maison de la guilde affichait « Rare orders ×1 as likely » au lieu de ×1.08 : `formatCompact` arrondissait sous 10 000. Elle affiche maintenant deux décimales.

## 0.8.4 — les pièces légendaires ont un nom

- Une commande légendaire n'est plus « Legendary Kite Shield ». C'est une pièce nommée avec une ligne de son histoire, par exemple **The Tower Unbowed** : « It bears a tower that never fell, carried by a knight who never did. »
- **Trois légendes par objet**, pour les 17 objets des 6 clients, soit 51 noms, tous inventés (`src/data/legends.ts`). La légende dépend du numéro de la commande : aucun tirage en plus, et deux commandes du même objet à la suite ont des noms différents.
- **Où on les voit** : sur la carte de commande (le nom en titre, « Legendary Kite Shield » en étiquette, l'histoire en italique dessous), dans l'avis d'arrivée du client et dans un nouvel avis à la livraison, « A legend leaves your forge », avec l'histoire. Ce dernier avis fait partie des grands moments qui restent à l'écran quand des succès tombent en même temps.
- Les commandes légendaires déjà en attente dans une sauvegarde reçoivent leur nom au chargement. Une légende inconnue est remplacée, et une commande non légendaire n'en garde jamais.

## 0.8.3 — des enclumes et des marteaux qu'on reconnaît

- **L'enclume redessinée** (`src/components/anvilArt.tsx`) : table d'acier rapportée avec sa soudure, marche entre la bigorne et la table, trou carré et trou rond, dessous de la bigorne et du talon dans l'ombre, dessus des pieds éclairé, usure sur l'arête de la table, et le feu de la forge qui réchauffe les arêtes de gauche. La silhouette et la hauteur de la table ne bougent pas : le marteau tombe toujours sur la barre.
- **Chaque forme a son identité**, plus seulement sa couleur :
  - Iron : fer brut, calamine et coups ;
  - Copper-Banded : corps en fer, cerclages en cuivre rivetés autour de la taille, de la bigorne et du talon, un peu de vert-de-gris ;
  - Steel : acier brossé et poinçon du maître sur la taille ;
  - Gilded : fer noirci, filet d'or sur la soudure et à la base, pointe de bigorne dorée, rinceaux et médaillon avec un rubis ;
  - Crystal-Veined : veines lumineuses qui respirent, cristaux qui sortent du pied et du talon ;
  - Mithril : argent bleuté, gravure elfique en rinceau de feuilles, gemme, reflet qui glisse sur le métal ;
  - Adamantite : plaques à facettes et joints incandescents (« never cools ») ;
  - Starmetal : fer météorique avec le motif de Widmanstätten, nébuleuse et étoiles qui scintillent.
- **Le marteau suit l'outil Hammer** : simple, puis cerclé de fer (Reinforced), couleurs de revenu bleu-violet-paille (Tempered), poli avec virole en laiton et poignée en cuir (Master's), lueur violette (Enchanted), runes qui brûlent (Rune-Etched), et manche en os de dragon avec une tête sombre écaillée (Dragonbone ; la corne de dragon sur la tête a été retirée).
- Le pivot du marteau est maintenant donné en unités du dessin (`transform-box: view-box`, 420 px 49 px). Avant, c'était une part de la boîte du marteau, et elle bougeait dès qu'on ajoutait quelque chose au marteau, comme le halo de la 0.8.1.
- **Onglets** : l'onglet Anvil montre chaque forme en petite enclume, et non plus le lingot de son matériau. Dans Tools, l'icône du marteau est ton marteau actuel.

## 0.8.2 — un Ember dépensé garde son bonus

- **Nouvelle règle** : chaque Ember gagné donne +3 % de production et de frappe pour toujours, qu'il soit dépensé ou non. Avant, seuls les Embers en main comptaient (+10 % chacun). Dépenser faisait donc perdre du bonus, et la plupart des niveaux des Old Masters coûtaient plus qu'ils ne rapportaient : passé les premiers niveaux, le niveau 6 d'Aldric ne devenait rentable qu'avec plus de 30 Embers en main. Maintenant, apprendre d'un maître est toujours un gain, et la seule question est lequel choisir.
- **Pourquoi 3 %** : avec 10 % par Ember gagné, les générations tombaient vers une heure. À 3 %, le rythme simulé (`npm run simulate:legacy`, politique `decade`) est quasi celui d'un joueur qui gardait la bonne part de ses Embers : 19 h 24 → 19 h 00 pour le profil casual sur 6 générations, 10 h 01 → 9 h 07 pour l'actif, 19 h 59 → 19 h 52 pour l'idle.
- Un joueur qui avait tout dépensé gagne beaucoup : avec 21 Embers gagnés, Aldric 5 et Brann 5, la production passe de ×2,48 à ×3,67 et la frappe de ×3,85 à ×5,7. Un joueur qui gardait ses Embers perd du bonus tant qu'il ne les dépense pas.
- L'onglet Legacy affiche « 21 Embers earned, 1 to spend », puis le multiplicateur. Le texte des Old Masters dit maintenant qu'un Ember dépensé garde ses 3 %. L'Ember Keeper (+1 % par Ember et par niveau) et la relique Ember of the First Forge s'appliquent aussi à tous les Embers gagnés.

## 0.8.1 — les bonus se voient

- **Bonus de frappe** : le marteau devient épique, avec un halo, des runes allumées et un bord lumineux sur la tête, et une gerbe d'étincelles deux fois plus fournie.
  - Hammer of Destiny et Rune Chalk : halo doré, flammes qui s'échappent de l'arrière de la tête, et un arc lumineux à chaque coup, comme une image rémanente qui s'allume à l'impact et s'éteint en un dixième de seconde.
  - Lucky Horseshoe : halo vert et éclats qui scintillent autour de la tête.
  - Steady Rhythm : halo bleu acier.
- **Bonus de production** (Overheated Furnace, Forge Frenzy, le pari gagné, le chant du cristal) : le feu du fond rugit. Les flammes sont plus grandes et plus rapides, une lumière plus forte pulse sur les murs et les braises sont beaucoup plus nombreuses. Pendant le chant du cristal, le feu devient bleu-cyan.
- Le cadre du feu monte jusqu'au haut de l'arche, pour que les grandes flammes ne soient plus coupées net. La taille des flammes combine désormais la chaleur du combo, les Improved Furnaces et le bonus, au lieu que l'un écrase l'autre.
- Sur téléphone, les étiquettes de bonus restent dans la moitié gauche de la forge pour laisser voir le marteau levé. Leurs textes sont plus courts : « Golden Sparks ×5 », « Combo held ».
- **Atelier** : la petite enclume du Blacksmith, qui doublait la grande, est remplacée par un bac de trempe (de l'eau, des tenailles dedans, un peu de vapeur). La masse du Striker tient maintenant debout, tête à plat et manche droit : elle ne paraît plus cassée à la jonction.

## 0.8.0 — la forge se remplit (première passe)

La scène derrière l'enclume évolue avec tes ouvriers. Chaque type d'ouvrier apporte un objet avec son premier exemplaire, dans le style de la scène, un ton plus sombre que l'enclume pour rester en arrière-plan (`src/components/workshopProps.ts`) :

| Ouvrier | Ce qui apparaît | Où |
|---|---|---|
| Striker | une grosse masse debout, tête au sol (0.8.1) | à gauche du foyer |
| Apprentice | le soufflet (celui de l'icône), posé au sol, embout vers le feu | au sol, devant le foyer |
| Blacksmith | un bac de trempe, des tenailles dedans, un peu de vapeur (0.8.1 ; d'abord une seconde enclume) | au sol, à droite |
| Improved Furnace | une hotte en tôle au-dessus du foyer, et un feu plus grand | au-dessus de l'arche |
| Mechanical Hammer | deux engrenages qui tournent | en haut du mur, à droite |

- Quand un nouvel objet arrive en cours de partie, une lueur dorée l'accueille pendant un instant.
- Pour garder la fluidité, les objets fixes forment une seule image, refaite seulement quand l'un d'eux arrive. Ce qui bouge (les engrenages) a son propre petit calque.
- Les places ont été choisies sur une grille de la scène, pour rester visibles sur ordinateur (le haut est un peu rogné) comme sur téléphone (l'enclume y couvre le centre).
- Test « the music hears the combo » rendu fiable : il frappe directement l'enclume au lieu d'attendre qu'elle s'immobilise entre deux coups.

## 0.7.9 — passage en stable avec What's new

- Note de version 0.7.9 : la fenêtre What's new elle-même.
- Une forge qui n'a encore lu aucune note voit les notes depuis la version qui a écrit sa sauvegarde, celle-ci comprise, puisque aucune fenêtre ne la lui a montrée. Une partie de 0.7.7 voit donc les notes 0.7.9 et 0.7.7, une partie de 0.7.2 voit en plus la 0.7.2. Le jeu lit pour ça le champ `gameVersion` de la sauvegarde (`loadGame`).
- **L'artifact suit la stable** : il est republié à chaque passage en stable, avec la même version, et plus à chaque version de test.

## 0.7.8 — What's new dans le jeu

- **Une fenêtre « What's new »** liste, en anglais et pour les joueurs, ce qu'apporte chaque version stable. Elle s'ouvre toute seule une fois après une mise à jour (après le rapport d'absence s'il y en a un), avec les versions pas encore lues. On la rouvre en touchant la version dans l'en-tête (« Prototype 0.7.8 ») ou, sur téléphone, avec **What's new** dans Save & load. Une forge toute neuve ne la voit pas au démarrage. Une forge qui jouait avant cette version voit une fois la dernière note.
- **Les notes** sont dans `src/data/patchNotes.ts`. Ce qui a été lu est gardé dans le navigateur, à part de la sauvegarde (`forgemaster.notes`).
- **Pour passer en stable :** ajouter en tête de `PATCH_NOTES` une entrée avec `version` égale à `GAME_VERSION`, la date et ce qui a changé depuis la stable précédente, en mots de joueur. Ensuite seulement, `git push origin main:stable`. Un test vérifie que les notes vont de la plus récente à la plus ancienne et ne dépassent jamais la version du jeu.
- Les vérifications en navigateur marquent les notes comme lues dans leurs parties de test (`raw_context` reste disponible pour tester la fenêtre elle-même).

## 0.7.7 — les parchemins montrent ce qu'ils apportent

- **Guild Workers** montrait des tenailles, qui se lisent comme un outil. La carte montre maintenant l'ouvrier envoyé (par exemple la Dwarven Foundry).
- **Material Cart** montrait toujours du cuivre. Elle montre maintenant le matériau qu'elle apporte vraiment.

## 0.7.6 — le parchemin Guild Workers vaut enfin un rare

- **Guild Workers** donnait des ouvriers pour 6 minutes de production, de ton type d'ouvrier le plus récent, et au moins un. Dès qu'une unité coûtait plus que ces 6 minutes, ça faisait un seul ouvrier : entre 100 M et 1 B produits, environ +2 à +5 % de production. C'était moins que deux des parchemins communs, et très irrégulier.
- **Maintenant**, il donne autant d'ouvriers de ce type qu'il en faut pour augmenter ta production d'environ **8 %**, arrondi à l'ouvrier le plus proche (au moins un). La carte affiche le gain : « +5 Enchanted Forges, free: production +8% ». Au simulateur, entre 50 M et 2 B produits, c'est en moyenne +8 % de production, soit 12 à 14 minutes de production en valeur d'ouvriers.
- **Mother Lode** (épique) passe de 15 à 20 minutes de production, pour rester au-dessus d'un rare.
- Valeur des parchemins entre 50 M et 2 B produits, en minutes de production (moyenne du simulateur ; bot actif / occasionnel / idle) :

  | | |
  |---|---|
  | communs | Forge Frenzy 2, Bountiful Ore 3, Rune Chalk 6 / 0,7 / 0, Material Cart 10 (en matériau) |
  | rares | **Guild Workers 14 / 12 / 12** (avant : 4 / 5 / 5), Light Hammer 5 / 3 / 3, Smith's Wager 2,3, Lucky Horseshoe 2 / 0,5 / 0, Steady Rhythm 0 / 0,4 / 0 |
  | épiques | **Mother Lode 20** (avant : 15), Forge Blessing environ 12 et plus (permanent) |

- **Rythme** : rien ne change pour l'actif et l'occasionnel (1 T en 8 h 51 et 17 h 00, au bruit du simulateur près). Le joueur idle atteint 1 T environ 2 h plus tôt (vers 19 h au lieu de 21 h 30), parce qu'il prend souvent ce parchemin.
- Le simulateur sait maintenant mesurer ce que donne chaque visite du marchand (`onMerchant` dans `scripts/balance-model.ts`).

## 0.7.5 — passer d'un appareil à l'autre

- **Send to another device** (dans Save & load, là où le navigateur sait partager, comme Chrome sur Android) ouvre le menu de partage du téléphone avec la sauvegarde. Tu peux te l'envoyer par mail, par message ou en partage à proximité. Le message explique comment la charger.
- **Paste** lit le presse-papiers et montre aussitôt l'aperçu de la sauvegarde, prête à charger. Coller directement dans la case fait la même chose. Le code est retrouvé même au milieu d'un message entier, avec ses retours à la ligne et du texte autour.
- Là où le partage ou le presse-papiers est bloqué (dans l'artifact sur Claude, par exemple), le jeu copie le code ou explique quoi faire.
- Les messages de confirmation s'affichent sous le bouton qui les a provoqués, et non plus en haut de la fenêtre, hors de l'écran sur un téléphone.

## 0.7.4 — le cristal fait chanter l'atelier

L'enclume d'acier et l'enclume de cristal faisaient la même chose : compter les frappes et verser des lingots. Et le cristal, qui vient plus tard, rapportait moins (environ +12 % sur les frappes, contre +40 % pour l'acier).

- **Le cristal agit maintenant sur les ouvriers.** Il se remplit en 40 frappes. Plein, il chante pendant 10 s et toute la production est multipliée par 2. Pendant le chant, les frappes ne le remplissent pas : le cycle est remplir, chanter, remplir. L'acier récompense tes frappes, le cristal fait travailler tes ouvriers.
- **Affichage.** À côté des points de l'acier, un petit cristal se remplit à chaque frappe. Pendant le chant, il brille, se vide au rythme du chant et affiche son « ×2 ». Le chant figure aussi parmi les effets en cours, et la production de l'en-tête passe en mode « boosté ». Les veines de l'enclume pulsent tant qu'il chante, et un nouveau son accompagne le début du chant.
- **Équilibrage** (`npm run simulate`) :

  | | Part du revenu, acier / cristal, au déblocage du cristal | au niveau 25 | 1 T avant | 1 T après |
  |---|---|---|---|---|
  | actif | 16 % / 13 % | 10 % / 20 % | 9 h 57 | 8 h 47 |
  | occasionnel | 4 % / 14 % | 2 % / 15 % | 18 h 16 | 16 h 36 |
  | idle | 0 % / 2 % | 0 % / 2 % | 22 h 35 | 21 h 29 |

  Le cristal rapporte maintenant autant que l'acier dès qu'il arrive, puis deux fois plus. La fin de partie va environ 10 % plus vite.

## 0.7.3 — la colonne des matériaux ne bouge plus

- Chaque quantité est sur la ligne de son nom. La description en dessous prend toute la largeur et ne repasse plus à la ligne quand le nombre grandit (99.95K → 100.0K, 9,990 → 10.00K) : les panneaux du dessous (reliques, succès) ne sautent plus. La liste est aussi plus courte, avec moins de descriptions sur deux lignes.
- Les quantités gardent leurs zéros (`formatSteadyCompact`), comme les compteurs de l'en-tête.

## 0.7.2 — retours de la première partie sur téléphone

- **Les textes restent dans la forge.** « Rings true! », les paliers de combo, les jackpots et les nombres de chaque frappe se replacent d'eux-mêmes s'ils dépasseraient un bord. Les grandes bannières se décalent l'une sous l'autre au lieu de se superposer, par exemple au 50e coup, où « White heat! » et « Rings true! » tombent ensemble (`src/components/floatPlacement.ts`). Sur téléphone, les bannières sont un cran plus petites.
- **Toute la scène frappe.** Un doigt qui tombe à côté de l'enclume compte quand même. Les boutons posés sur la scène (un événement, le marchand, la relique) gardent leur propre effet.
- **La forge prend plus de place sur téléphone** : la barre ×1 / ×10 / Max est plus compacte (45 px au lieu de 61) et la forge prend 51 % de la hauteur au lieu de 47 %.
- **La jauge de combo affiche les vrais bonus.** Les crans et la phrase d'aide comptent le soufflet (par exemple +65 % et +90 % au lieu de +25 % et +50 %), comme le paie déjà la frappe.

## L'app pour téléphone (0.7.1)

Le jeu est publié comme une **application web installable** sur GitHub Pages, en deux versions :

| Version | Adresse | Mise à jour |
|---|---|---|
| Stable, pour tout le monde | https://justincorteel.github.io/forgemaster/ | quand la branche `stable` avance |
| Test, pour essayer | https://justincorteel.github.io/forgemaster/test/ | à chaque envoi sur `main` |

**Installer :**
- Android : ouvrir l'adresse dans Chrome, puis le menu ⋮ et **Installer l'application** (ou **Ajouter à l'écran d'accueil**).
- iPhone : ouvrir l'adresse dans Safari, puis Partager et **Sur l'écran d'accueil**. Ça marche, mais sans vibrations.
- Ordinateur : l'icône d'installation dans la barre d'adresse de Chrome ou d'Edge.

**Ce que l'app apporte par rapport à l'artifact :**
- les vibrations sur Android, puisque le jeu n'est plus affiché dans une autre page ;
- le jeu en plein écran avec son icône ;
- le jeu hors connexion, puisque tous les fichiers sont gardés sur le téléphone.

**Mises à jour :** à chaque publication, l'app télécharge la nouvelle version en arrière-plan, puis affiche « A new version of the forge is ready » avec un bouton **Update**. Le jeu est sauvegardé avant de recharger. L'app vérifie aussi toutes les 30 minutes, et quand on revient dessus.

**Sauvegardes :**
- La version test garde sa propre sauvegarde (`forgemaster-test.*`) : tester ne touche jamais à la partie stable.
- L'app et l'artifact ont des sauvegardes séparées. Pour passer de l'un à l'autre, utiliser Save & load (exporter puis importer).

**Publier :**
- Envoyer sur `main` publie la version test, après les tests unitaires (`.github/workflows/publish.yml`).
- Pour passer la version test en stable : `git push origin main:stable`. GitHub Pages n'accepte que les publications lancées depuis `main` : l'envoi sur `stable` relance donc la publication depuis `main`, qui construit les deux versions.

**Comment c'est construit :** `npm run build:pages` (avec `VITE_CHANNEL` et `PAGES_BASE`). Le plugin `build/pwa-plugin.ts` ajoute :
- le manifeste ;
- les icônes (`pwa/icons`, et `pwa/icons-test` avec un bandeau TEST) ;
- un service worker qui garde tous les fichiers de la version.

Le build de l'artifact (`build:single`) n'est pas touché.

## Nouveautés de la 0.7 : de quoi dépenser l'or, des reliques, des enclumes qui changent le jeu

### Hall de la Guilde
Ouvre quand tous les outils sont au maximum (avant ça, une ligne en bas de l'onglet Tools dit combien de niveaux il reste). Cinq améliorations sans dernier niveau, payées en pièces d'or. Chaque niveau coûte plus cher que le précédent (×1,28 à ×1,32) :

| Amélioration | Par niveau | Premier niveau |
|---|---|---|
| Smiths' Charter | +2 % de production | 150 pièces |
| Masters' Seal | +3 % de frappe | 150 |
| Town Crier | les clients viennent plus tôt (sans rendre les commandes moins chères) | 200 |
| Trade Routes | commandes rares ×(1 + 8 % par niveau) plus probables | 250 |
| Assay Office | +5 % de matériaux | 150 |

- Le Hall repart à zéro quand on transmet la forge.
- Les pièces ne servent donc plus jamais à rien : dans le simulateur, il reste moins de 3 000 pièces en fin de partie au lieu de dizaines de milliers.

### Reliques
- Douze reliques uniques, chacune avec un nom, une ligne d'histoire et un petit bonus permanent :
  - production, frappe ;
  - chance et gains des gros lots ;
  - pièces des commandes, commandes rares, matériaux ;
  - prix des ouvriers, limite hors-ligne ;
  - prix du Hall, fer de l'enclume ;
  - force des Embers.
- **Elles appartiennent à la lignée** : transmettre la forge les garde.
- Elles tombent d'une commande légendaire livrée (25 %) ou d'un Starfall (40 %), jamais deux fois la même. **La toute première chance de la lignée en donne toujours une**, pour que le joueur découvre le système tôt : 33 min (actif) à 1 h 40 (idle) dans le simulateur.
- Une vitrine sur velours rouge s'ajoute sous les matériaux (dans Stock sur téléphone). Les reliques manquantes y apparaissent en silhouette, et toucher une relique affiche son effet et son histoire.
- Quand une relique tombe, elle monte au-dessus de la forge dans un halo avec son nom, accompagnée d'une notification, d'un son et d'une vibration.
- Trois succès : Curiosity (1 relique), Collector (6), Keeper of Wonders (12).
- Rythme de collection dans le simulateur de lignée : 11/12 après 17 h pour un joueur actif, 5/12 après 29 h pour un joueur occasionnel. Un joueur idle en trouve peu : les Starfalls demandent de frapper.

### Enclumes : un pouvoir qu'on voit
Les trois formes qui faisaient doublon ont maintenant une mécanique visible ; les autres gardent leur bonus.
- **Steel Anvil**, rythme : dix points s'allument à côté de la frappe, et le 10e coup d'une série régulière « sonne juste » (×5, cloche, étincelles, chiffre argenté). Une pause plus longue que le délai de grâce du combo recommence la série.
- **Crystal-Veined Anvil**, résonance : chaque frappe remplit les veines (une jauge cyan et un halo qui monte autour de l'enclume). Tous les 40 coups, elles éclatent pour 1,5 s de production, ou 5 frappes si c'est plus (flash cyan, son de cristal). *Remplacé en 0.7.4 par le chant du cristal, voir plus haut.*
- **Adamantite Anvil**, chaleur tenue : une fois le combo à +25 %, il ne retombe plus en dessous. Le cran est marqué « +25 % held ». La musique, elle, se calme quand on arrête de frapper.
- Les coups critiques ne viennent plus que de l'enclume en cuivre (3 %, ×5).

### Équilibrage (simulateur, partie complète jusqu'à 1T)

| Profil | 0.6.1 | 0.7 |
|---|---|---|
| Actif | 10 h 54 | 9 h 57 |
| Occasionnel | 20 h 22 | 18 h 16 |
| Idle | 21 h 22 | 22 h 35 |

Les joueurs actif et occasionnel vont environ 10 % plus vite, l'idle 6 % plus lentement, parce que la 2e frappe automatique (ancienne adamantite) est partie. La plus longue période sans rien acheter baisse : actif 28 → 26 min, occasionnel 48 → 38 min.

### Divers
- Sur téléphone, l'en-tête affiche les grands nombres en forme courte (« 5.00M ») pour qu'ils tiennent sur une ligne.
- Quand il y a trop de notifications, les grands moments (Starfall, relique, transmission) restent et les plus anciennes des autres partent d'abord.
- Sauvegarde en format 8 : les anciennes sauvegardes reçoivent un Hall vide et aucune relique.

## Nouveautés de la 0.6.1 : jouer au téléphone, et plus de sensations

### Rareté des commandes
Chaque client tire une rareté. Plus elle est haute, plus la commande demande de fer et de matériau, et plus elle paie de pièces d'or, avec un meilleur rapport à chaque cran :

| Rareté | Chance | Coût (fer et matériau) | Pièces d'or | Pièces par lingot |
|---|---|---|---|---|
| Common | 50 % | ×0,7 | ×0,7 | ×1 |
| Uncommon | 28 % | ×1 | ×1,15 | ×1,15 |
| Rare | 14 % | ×1,4 | ×1,75 | ×1,25 |
| Epic | 6 % | ×2,1 | ×2,8 | ×1,33 |
| Legendary | 2 % | ×3,5 | ×5,25 | ×1,5 |

Exemple avec le Town Guard (4 pièces de base) : 3, 5, 7, 11, puis 21 pièces pour un légendaire.
- En moyenne, une commande coûte ce qu'elle coûtait avant (×1,02) et paie un peu plus (×1,19). Le simulateur donne +10 à +22 % de pièces sur une partie, et le rythme global ne bouge que de quelques pourcents.
- Sur la carte : un liseré, le cadre de l'icône et le nom de la rareté à la couleur du rang. L'épique a un halo violet, le légendaire un halo orange et un reflet qui passe.
- Un client épique ou légendaire s'annonce par une notification colorée et un son (une fanfare pour le légendaire). Livrer une commande épique ou légendaire donne une plus grosse récompense à l'écran et au son.
- Nouveau succès : **Legend of the Realm**, livrer une commande légendaire.
- Les commandes déjà en attente dans une ancienne sauvegarde comptent comme communes.

### Téléphone tenu droit
La forge ne quitte plus l'écran.
- **Écran en quatre bandes** : l'en-tête compact (lingots, pièces, production), la forge sur à peu près la moitié de la hauteur, une section qui défile toute seule, puis une **barre en bas** : Workers, Upgrades, Armory, Tools, Anvil, Legacy (dès qu'elle existe) et Stock (matériaux et succès). La page elle-même ne défile plus : on frappe et on achète sans jamais remonter.
- Un point orange sur une entrée signale qu'il y a quelque chose à acheter ou à livrer. La barre de réputation de l'armurerie suit sous son entrée. Toucher la section où l'on est déjà remonte en haut de la liste.
- **×1 / ×10 / Max** reste collé en haut de la liste des ouvriers, en pleine largeur. Les boutons d'achat sont plus grands. Les améliorations passent d'une étagère horizontale à une liste.
- **Petits écrans** (iPhone SE et semblables) : la forge prend 56 % de la place, la puissance de frappe monte dans l'en-tête, l'enclume garde sa taille.
- Les notifications sont plus petites et se posent juste au-dessus de la barre.
- **Téléphone en paysage** (trop bas pour ça) et **tablette en paysage / ordinateur** : rien ne change.

### Son et musique séparés
Le bouton haut-parleur ne coupe plus que les **effets** (frappes, achats, gros lots…). La **musique** a son propre bouton et continue de jouer quand les effets sont coupés. Quand les deux sont coupés, l'audio se met en veille.

### Vibrations
Sur les téléphones qui le permettent (Android ; l'iPhone ne laisse pas une page web vibrer) :
- un tic à chaque frappe (30 ms : en dessous, la plupart des moteurs de téléphone démarrent à peine), un coup plus marqué pour un coup critique et un palier de combo ;
- un motif pour Golden Spark, un plus long pour Starfall, un pour les pièces, les achats, les livraisons, les records et les succès ;
- un tic de frappe ne coupe jamais un motif plus long en cours ;
- un bouton dans l'en-tête les coupe (il n'apparaît que là où le téléphone peut vibrer), et le choix est retenu ;
- **dans un artifact Claude, elles ne marchent pas** : le jeu y est affiché dans un cadre d'un autre site, et Chrome interdit les vibrations dans ce cas. Le jeu le détecte, le bouton apparaît alors en pointillés et l'explique quand on le touche. Ouvert seul (`FORGEMASTER.html` dans Chrome), il vibre ;
- Android ne vibre pas non plus pour une page web en mode silencieux.

### L'interface ne bouge plus
- Les compteurs de l'en-tête gardent quatre chiffres au-delà du million (« 1.200 million » et non « 1.2 million »), avec des chiffres de largeur égale et une place réservée jusqu'à 999 999 : les statistiques à côté ne glissent plus à chaque tick.
- En mode **Max**, le bouton garde la largeur de « Buy max » quelle que soit la quantité, et le prix a une place fixe : le bouton ne se dérobe plus sous le doigt et le texte à côté ne se remet plus en page.

### Compteurs qui défilent
Lingots, pièces d'or, Embers, total produit et production par seconde comptent jusqu'à leur nouvelle valeur au lieu de sauter, quand le changement dépasse 2 % : jusqu'à 0,95 s en montée (gros lot, livraison, retour d'absence), plus vite en descente (achat). Le chiffre luit pendant une grosse montée. Les petits pas (production à chaque tick) arrivent directement. Avec « réduire les animations », tout arrive directement.

### Achats en rafale
Chaque achat fait moins de 1,2 s après le précédent sonne un cran plus haut, en suivant une gamme majeure : l'octave au 8e achat, puis ça plafonne une quinte plus haut. Ouvriers, améliorations, outils et Vieux Maîtres partagent la même montée.

### La musique suit le combo
- À partir de 20 % de la jauge, un tambour arrive sur les temps 1 et 3 ;
- à 45 %, un tambour sur chaque temps et une pulsation grave sur la note de l'accord en cours ;
- à 75 %, des petites frappes de peau à contretemps ;
- le pad s'ouvre avec la chaleur.

Ça monte en 0,2 s et redescend en environ 2 s quand le combo retombe. Sur téléphone, pas de contretemps et moitié moins de pulsations, pour garder l'audio léger (pas de retour du grésillement).

## Nouveautés de la 0.6 : plus de petites victoires

Trois mécaniques pour qu'il se passe quelque chose plus souvent.

### Gros lots rares
Seules tes propres frappes y ont droit, pas celles de l'enclume.
- **Golden Spark** : 1 frappe sur 1 000. Elle paie le meilleur de 30 s de production ou 40 fois la frappe : grand bandeau doré, gerbe d'étincelles, secousse, arpège montant.
- **Starfall** : 1 frappe sur 20 000. Elle paie le meilleur de 5 min de production ou 500 fois la frappe : bandeau encore plus grand, flash blanc, notification.
- Deux succès s'y rattachent : Golden Touch et Wish Upon a Star.

### Records de production
Un tampon **« New record »** s'imprime au-dessus de la forge chaque fois que la production par seconde atteint un nouveau palier : 1, 2,5, 5, 10, 25, 50… Un nouvel ordre de grandeur (1, 10, 100…) a droit au grand tampon doré et à une petite fanfare.

Les records comptent sur toutes les générations : après une transmission, ils reviennent dès que l'héritier dépasse ses ancêtres. Une partie chargée ne tamponne pas ce qu'elle avait déjà.

### Le marchand ambulant
Il passe à chaque nouveau matériau découvert, puis toutes les 30 min de jeu, forge ouverte (jamais hors-ligne). Il attend ton retour : aucune visite n'est perdue. Il pose 3 parchemins, tu en prends un.

| Parchemin | Rareté | Effet |
|---|---|---|
| Forge Frenzy | commun | production ×3 pendant 1 min |
| Bountiful Ore | commun | 3 min de production tout de suite |
| Royal Commission | commun | 3 fois la paie de ton meilleur client, en Gold Coins |
| Material Cart | commun | 10 min de production du matériau dont l'enclume a besoin (sinon le plus récent) |
| Rune Chalk | commun | frappes ×5 pendant 1 min |
| Guild Workers | rare | ton ouvrier le plus récent, autant que 6 min de production en paieraient, gratuits |
| Steady Rhythm | rare | combo bloqué au maximum pendant 2 min |
| Lucky Horseshoe | rare | gros lots 5 fois plus probables pendant 3 min |
| Smith's Wager | rare | pile : production ×10 pendant 30 s ; face : rien |
| Light Hammer | rare | le prochain niveau d'enclume coûte 50 % de fer en moins |
| Forge Blessing | épique | +5 % de production jusqu'à la prochaine transmission (3 au plus par génération) |
| Mother Lode | épique | 15 min de production tout de suite |

Chaque emplacement tire sa rareté (60 % commun, 30 % rare, 10 % épique) parmi les parchemins utiles à ce moment-là. Pas de Royal Commission avant l'armurerie, par exemple. Les cartes affichent les vrais chiffres (« +18K ingots now »). Un succès : Good Customer, pour 10 parchemins pris.

### Rééquilibrage
Gros lots et marchand ensemble accéléraient la partie d'environ 25 %, dont la moitié venait des Forge Blessings empilées sans limite. Les Blessings sont donc limitées à 3, et la production de base de tous les ouvriers passe à ×0,8.

| Joueur | 1 B | 1 T | Plus longue période sans rien acheter (avant → après) | Part des lingots venant des gros lots |
|---|---|---|---|---|
| Actif | 3 h 57 | 10 h 11 | 42 → 26 min | 7,2 % |
| Régulier | 8 h 23 | 19 h 53 | 1 h 25 → 44 min | 2,9 % |
| Idle | 9 h 22 | 21 h 55 | 1 h 13 → 52 min | 0,4 % |

Le bot rencontre le marchand une quarantaine de fois jusqu'à 1 T. Les parties successives avec transmission gardent leur rythme : entre 2 h et 3 h 30 chacune après la première.

Sauvegarde format 7 : les parties 0.5 se chargent avec des records vides (remplis sans tampon au chargement) et le marchand en route.

## Nouveautés de la 0.5.2 : trois outils pour l'armurerie

L'onglet Tools passe de 3 à 6 outils, payés en Gold Coins comme les autres :

| Outil | Niveaux (coût) | Effet |
|---|---|---|
| **Shop Sign** | 5 (8, 30, 90, 250, 600) | par niveau : les clients arrivent 15 % plus tôt **et** leurs commandes coûtent 15 % de moins (fer et matériau). Au max : un client toutes les 2 min 13 s de production au lieu de 5 min, commandes −56 % |
| **Display Rack** | 2 (40, 300) | +1 commande en attente par niveau (3 → 5). Un joueur idle perd moins de clients quand le tableau est plein |
| **Coin Mold** | 3 (15, 80, 300) | +0,2 % de chance par frappe (jusqu'à 1 frappe sur 167) de faire tomber des Gold Coins : un dixième de ce que paie ton meilleur client (1 pièce au début, 10 avec les Dragon Slayers). Seulement tes frappes, pas celles de l'enclume |

Pourquoi le Shop Sign rend aussi les commandes moins chères : dans la première version, il ne faisait qu'accélérer les clients. Le simulateur a montré que c'était un piège : un joueur qui livre tout (le bot, et sans doute la plupart des joueurs) dépensait 2,2 fois plus de fer en commandes, et atteignait 1 T en 30 h au lieu de 21 h 30, pour des pièces dont il n'avait pas l'usage. Avec des commandes moins chères au même rythme, le fer dépensé par heure ne bouge pas : plus de pièces, jamais une taxe.

Rythme mesuré : inchangé pour le joueur régulier (1 B en 8 h 30, 1 T en 21 h 31) et idle (22 h 57). Le joueur actif gagne 20 min sur 1 T (11 h 21) grâce au Coin Mold. Le joueur régulier gagne 52 000 pièces au lieu de 27 500 en 21 h : les pièces ne sont plus le goulot de l'enclume, ce qui laisse de la marge pour les prochains achats en pièces.

## Nouveautés de la 0.5.1 : son qui grésille sur mobile

Le grésillement venait de la charge de calcul audio quand on tape vite, pas d'une saturation : le mix ne dépassait jamais 0,2 de crête. Chaque frappe créait 9 nœuds Web Audio (3 oscillateurs, un filtre, du bruit). Sur un téléphone, le fil audio n'arrivait plus à calculer ses tampons à temps, d'où les craquements.

- **La frappe est pré-calculée** une fois par température (froid, tiède, chaud) en un court échantillon. Chaque coup ne crée plus que 2 nœuds, avec la hauteur variée par la vitesse de lecture. Le son est le même.
- **Nombre de frappes qui résonnent en même temps plafonné** : 4 sur téléphone, 8 sur ordinateur. Au-delà, la plus ancienne s'éteint en quelques millisecondes (sans clic).
- **Sur écran tactile** : le contexte audio demande des tampons plus grands (`latencyHint: 'balanced'`, quelques millisecondes de latence en plus) et la réverbération de la musique est deux fois plus courte (c'est la partie la plus coûteuse du mix).
- **Écrêteur doux** sur tout le mix (effets et musique) : ne change rien sous 0,7, arrondit les crêtes au-dessus. Le volume perçu ne change pas (mesuré : musique −36,3 dB RMS avant comme après).

Mesuré en rendu hors ligne (Chrome, 12 s de musique et de frappes) :

| Situation | Avant | Après |
|---|---|---|
| Musique seule | 1,7 s de calcul | 1,2 à 1,8 s |
| 12 frappes/s | 3,7 à 4,2 s | 1,6 à 1,7 s |
| 20 frappes/s (deux doigts) | 6,4 à 7,3 s | 2,0 à 2,3 s |

Le coût des frappes elles-mêmes est divisé par environ 5. Sur un processeur de téléphone, l'ancien mix à 20 frappes/s dépassait vraisemblablement le temps réel ; le nouveau garde une bonne marge.

## Nouveautés de la 0.5 : transmettre la forge (ascension)

Inspiré de l'ascension de Clicker Heroes. Une fois qu'une partie a produit **1 B de lingots**, l'onglet **Legacy** permet de **transmettre la forge à un héritier** : la partie repart de zéro, et tu gagnes des **Legendary Embers**.

- **Ce qui repart de zéro** : lingots et Gold Coins, ouvriers et leurs paliers, améliorations, outils, enclume, matériaux et armurerie.
- **Ce qui reste** : les Embers, les Vieux Maîtres, les succès et les statistiques (clics, meilleure partie).
- **Embers** : 20 quand tout ce que ta lignée a produit atteint 1 B, puis 20 de plus chaque fois que ce total est multiplié par 10 (`floor(20 × log10(total / 100 M))`). Le total compte toutes les parties : un héritier ne gagne de nouvelles Embers qu'en allant plus loin que ses prédécesseurs, et enchaîner des petites parties ne rapporte rien de plus qu'une longue.
- **Chaque Ember gagné** donne **+3 % à la production et à ta frappe** (pas aux Strikers), même une fois dépensé (0.8.2 ; jusqu'à la 0.8.1 : +10 % par Ember en main seulement). Avec 46 Embers gagnés, tout est ×2,38.
- **Vieux Maîtres** : on y dépense les Embers. Leurs bonus sont permanents et s'ajoutent à celui des Embers. Le dilemme de Clicker Heroes (garder ou investir) a été retiré en 0.8.2 : il rendait la plupart des niveaux perdants.

  | Maître | Effet par niveau | Coût (Embers) |
  |---|---|---|
  | Aldric the Tireless | +25 % de production | 1, puis ×1,25 par niveau |
  | Brann Iron-Fist | +50 % à ta frappe | 1, puis ×1,25 |
  | Hesta the Haggler | ouvriers 8 % moins chers (10 niveaux max) | 3, puis ×1,6 |
  | Widow Marrow | l'héritier suivant démarre avec 1 K lingots, ×10 par niveau (8 niveaux max, 10 B) | 2, puis ×2 |
  | Old Tom, veilleur de nuit | +1 h de limite hors-ligne (6 niveaux max, jusqu'à 8 h) | 5, puis ×2 |
  | Ysolde the Alchemist | +50 % de matériaux | 2, puis ×1,5 |
  | Guildmaster Corwin | +20 % de Gold Coins sur les commandes | 2, puis ×1,5 |
  | The Ember Keeper | chaque Ember en poche donne +1 % de plus (10 niveaux max) | 10, puis ×2 |

- **Phoenix Hearth**, 15e ouvrier réservé aux héritiers (250 B, 6 paliers dont « ta frappe ×2 » à 100 et « toute la production ×1,3 » à 150). Il apparaît en silhouette dans la liste des ouvriers quand tous les autres sont découverts, pour annoncer que l'ascension débloque quelque chose.
- Un carton plein écran « Generation 2 » marque la transmission. L'en-tête affiche les Embers et la génération. L'onglet Legacy apparaît (avec une notification) à 100 M produits, et deux succès s'y rattachent.
- Sauvegarde format 6. Les parties 0.4 se chargent en génération 1, sans Embers.
- Corrections : les cartes de l'onglet Anvil avaient perdu leur bordure (variable CSS manquante) ; dans la liste des ouvriers, le débit affiché par ouvrier n'incluait pas le bonus de l'enclume.

### Rythme mesuré en 0.5 (bot, `npm run simulate:legacy`)

Le bot transmet la forge dès qu'il le peut à la première partie (1 B), puis chaque fois qu'il a produit 10 fois plus que sa meilleure partie. Il dépense ses Embers sur un Vieux Maître seulement quand le niveau vaut plus que les Embers qu'il coûte.

| Partie | Durée (joueur régulier) | Record précédent battu après | Produit | Embers (total) |
|---|---|---|---|---|
| 1 | 8 h 32 | — | 1 B | 20 |
| 2 | 3 h 20 | 2 h 17 | 10 B | 40 |
| 3 | 2 h 34 | 1 h 55 | 100 B | 60 |
| 4 | 2 h 32 | 1 h 57 | 1 T | 80 |
| 5 | 2 h 14 | 1 h 44 | 10 T | 100 |
| 6 | 2 h 16 | 1 h 41 | 100 T | 120 |

Au total, 100 T en 21 h 30 avec cinq transmissions, contre 1 T en 21 h 30 sans en faire aucune. Joueur actif : 1 B en 4 h 39, puis des parties de 2 h 30 à 1 h 40 (100 T en 14 h 37). Joueur idle : 9 h 31, puis 3 h 15 à 2 h 20. Une première version en racine carrée faisait fondre les parties (3 min à la deuxième, quelques secondes à la quatrième) : la formule logarithmique les garde stables.

## Nouveautés de la 0.4.1

- **Limite de production hors-ligne ramenée de 8 h à 2 h** (toujours à 50 %). Après 2 h sans toi, la forge s'arrête et attend : revenir au bout de deux jours rapporte autant que revenir au bout de deux heures. Le fer et les matériaux suivent la même limite. Elle vaut aussi pour un onglet resté caché ou un ordinateur en veille.
- Mesuré au simulateur, un retour après une longue absence fait gagner environ **45 min de jeu**, à n'importe quel moment de la partie. Avec 8 h, c'était environ 2 h de jeu à chaque retour : quelques retours suffisaient à sauter une bonne partie du contenu.

  | Limite (à 50 %) | Jeu sauté par un retour, joueur régulier |
  |---|---|
  | 8 h (avant) | 1 h à 2 h |
  | 4 h | 45 min à 1 h 20 |
  | **2 h (maintenant)** | 30 à 50 min |
  | 1 h | 15 à 25 min |

  Le réglage est `BALANCE.offline.maxSeconds` dans `src/data/balance.ts`.
- La fenêtre de retour dit clairement quand la limite a joué (« Your workers kept the fires going for 2 h, then waited for you », « 2 h (limit) ») et l'annonce aussi quand elle n'a pas joué. Les absences longues s'affichent en jours (« 2 d 4 h »).
- Correction : deux absences d'affilée sans récupérer la récompense (mise en veille, puis fermeture avec la fenêtre ouverte) partagent maintenant une seule limite, matériaux compris. Avant, les matériaux pouvaient dépasser la limite.

## Nouveautés de la 0.4

- **Six paliers par ouvrier, façon Clicker Heroes** : à 5, 25, 50, 100, 150 et 200 exemplaires. Ce n'est plus ×2 à chaque fois :
  - les premiers paliers multiplient l'ouvrier lui-même (×2, ×2, ×3, puis ×4, ×5 et jusqu'à ×10 selon l'ouvrier) ;
  - chaque ouvrier a au moins un palier de 100 à 200 qui profite **à toute la forge** : toute la production (Apprentice 100 / 150 / 200 : ×1,1, ×1,2, ×1,5 ; la plupart des autres à 150 ou 200 : ×1,1 à ×1,25), ta frappe (Striker 200 : ×2, Mechanical Hammer 100 et Blacksmith 200 : ×1,5) ou une part de la production à chaque frappe (Striker 100, Master Blacksmith 100 : +1 %) ;
  - les ouvriers qui fabriquent un matériau ont, au palier 50, un ×3 sur ce matériau au lieu d'un ×3 sur leur fer (Improved Furnace a en plus cuivre ×5 à 200) ;
  - les ouvriers de fin de partie finissent sur un ×10 à 200.
  Les pastilles de ces paliers ont un double liseré doré, et l'effet s'affiche sous la carte (« All ×1.2 », « Strike ×2 », « Copper ×3 »). Pousser un vieil ouvrier à 100 ou 200 devient un vrai choix : 20 Apprentices de plus ne rapportent presque rien en eux-mêmes, mais le palier qu'ils débloquent fait monter toute la forge. 84 améliorations d'ouvrier en tout. Les identifiants des quatre premiers paliers de la 0.3 sont conservés.
- **Onglet Anvil** : l'enclume qu'on frappe se reforge niveau par niveau avec toutes les ressources de la forge : du fer, le matériau de sa forme et des Gold Coins. 40 niveaux, 8 formes de 5 niveaux. Chaque niveau donne +4 % à toute la production et +5 % à ta frappe. Chaque nouvelle forme change la couleur de l'enclume dans la forge et ajoute un pouvoir, qui reste acquis :

  | Forme (niveaux) | Matériau | Pouvoir |
  |---|---|---|
  | Iron (1-5) | aucun | chaque frappe ajoute 1 % de la production |
  | Copper-Banded (6-10) | cuivre | coups critiques : 3 % de chance, ×5 |
  | Steel (11-15) | acier | +2 % de la production par frappe |
  | Gilded (16-20) | or | commandes de l'armurerie +25 % de Gold Coins |
  | Crystal-Veined (21-25) | cristaux magiques | critiques : +3 % de chance, ×10 |
  | Mithril (26-30) | mithril | frappe toute seule 1 fois par seconde, à 50 % (onglet ouvert) |
  | Adamantite (31-35) | adamantite | une frappe automatique de plus par seconde |
  | Starmetal (36-40) | starmetal | ta frappe ×3 |

  Le matériau demandé double à chaque niveau d'une forme, le fer est multiplié par 1,9 à chaque niveau. Les Magical Crystals (Forge Golem) et le Starmetal (Celestial Foundry) sont maintenant fabriqués et servent ici.
- **L'outil Anvil quitte l'atelier des outils** (il faisait doublon avec l'onglet). Les Gold Coins qui y avaient été dépensées sont remboursées au chargement d'une partie 0.3. Restent Hammer, Bellows et Tongs.
- L'amélioration globale « Runic Anvil » s'appelle maintenant **Striking Runes**, pour ne pas la confondre avec l'onglet (même effet, même identifiant).
- **Rééquilibrage** : la production des ouvriers baisse (×0,75 pour les neuf premiers, ×0,4 pour les cinq derniers) pour compenser les paliers forge-wide et le bonus de l'enclume. Les prix minimum des commandes de l'armurerie baissent aussi, pour qu'aucune commande ne coûte plus que ce qu'on gagne au moment où le client arrive.
- Sauvegarde format 5. Les parties 0.3 se chargent avec une enclume de niveau 0.

### Rythme mesuré en 0.4 (bot, `npm run simulate`)

Le bot sait maintenant « pousser » un ouvrier jusqu'au palier suivant (il juge la série d'achats et le palier comme un seul investissement). Il pousse le Striker et l'Apprentice à 100 avant 1 T.

| Palier | Actif (4 clics/s, combo) | Régulier (1 clic/s) | Idle (1 clic / 10 s) | 0.3 régulier |
|---|---|---|---|---|
| Copper (10 K) | 5 min | 26 min | 55 min | 24 min |
| Steel (100 K) | 15 min | 55 min | 1 h 35 | 51 min |
| Gold (1 M) | 40 min | 1 h 33 | 2 h 15 | 1 h 28 |
| Magical Crystals (10 M) | 1 h 20 | 2 h 55 | 3 h 42 | 2 h 56 |
| Mithril (100 M) | 2 h 35 | 5 h 06 | 5 h 59 | — |
| 1 B | 4 h 39 | 8 h 32 | 9 h 31 | — |
| Adamantite (10 B) | 6 h 46 | 12 h 35 | 13 h 42 | — |
| Celestial Foundry (1er) | 9 h 32 | 17 h 38 | 18 h 46 | — |
| Starmetal (1 T) | 11 h 42 | 21 h 30 | 22 h 56 | 20 h |

Formes de l'enclume (joueur régulier) : Copper-Banded vers 56 min, Steel 1 h 47, Gilded 4 h 44, Crystal 9 h 21, Mithril 15 h 51, Adamantite vers 22 h. Starmetal et les paliers 150 / 200 sont pour l'après-1 T : le bot actif les atteint entre 20 et 50 h.

## Nouveautés de la 0.3

- **Juiciness** :
  - le lingot sur l'enclume a une température : chaque frappe le chauffe (gris → rouge → blanc-jaune avec halo), il refroidit en 8 s environ quand on ne frappe plus et lâche un peu de vapeur avec un sifflement en redevenant froid ; une frappe sur du fer froid sonne plus mat et fait moins d'étincelles ;
  - le marteau se balance doucement au repos, se lève en position d'attente quand la souris survole l'enclume, et part de sa position du moment pour frapper ;
  - les nombres flottants grossissent avec la chaleur, le compteur de lingots réagit à chaque frappe, l'atteinte d'un palier de combo affiche « Hot iron! » / « White heat! » avec une petite secousse ;
  - achats : la carte de l'ouvrier s'illumine, son icône rebondit et son nombre saute, les paliers d'amélioration rebondissent, les améliorations globales se « tamponnent », les outils et la Gold Mint ont leur effet, les pièces sautent à la livraison d'une commande ;
  - les boutons d'achat s'allument quand ils deviennent abordables et s'écrasent légèrement au clic ; un palier d'amélioration abordable pulse doucement.
  Tout passe par l'API Web Animations (`src/components/juice.ts`) et respecte « réduire les animations ». La position de l'enclume est mesurée au redimensionnement au lieu de chaque image.

- **Musique d'ambiance générative** (`src/audio/music.ts`) : synthétisée en Web Audio, sans fichier, jamais deux fois la même. Ré dorien, 66 BPM : nappe chaude, arpèges façon luth, flûte à bec par moments, tambour sur cadre dans les passages plus denses, et une enclume lointaine qui sonne de temps en temps. Les sections de 4 mesures montent et redescendent en intensité. Elle démarre au premier clic (règle des navigateurs), se met en pause quand l'onglet est caché, et a son propre bouton (note de musique) dans l'en-tête, mémorisé. Le bouton son coupe tout. Volume : `volume` dans `MusicPlayer` (0,55 par défaut).

- **Les matériaux servent enfin** : une fois découvert, chaque matériau est fabriqué par un ouvrier précis, en plus de son fer. Copper ← Improved Furnace, Steel ← Industrial Workshop, Gold ← Master Blacksmith, Mithril ← Dwarven Foundry, Adamantite ← Titan's Anvil. Seules les améliorations de cet ouvrier multiplient sa production de matériau (pas les améliorations globales). Le panneau Materials affiche le stock et la production par seconde ; la carte de l'ouvrier affiche ce qu'il fabrique. Production hors-ligne aux mêmes règles que le fer (50 %, 8 h), listée dans la fenêtre de retour.
- **Commandes en métal** : à partir du Soldier, chaque client veut des objets faits d'un matériau en plus du fer (Soldier : cuivre, Knight : acier, Noble : or, Royal Steward : mithril, Dragon Slayer : adamantite), environ 2 minutes de la production de ce matériau. Récompenses un peu relevées.
- **Gold Mint** (onglet Tools) : 40 or donnent 1 Gold Coin. L'or sert aussi aux commandes des Nobles, d'où un vrai choix.
- Magical Crystals et Starmetal sont découverts mais n'ont pas encore d'usage (prévu : rituels pour les cristaux, prestige pour le Starmetal).
- Sauvegarde format 4 : les parties 0.2 se chargent avec un stock de matériaux vide.

Mesuré au simulateur (joueur régulier) : rythme quasi identique à la 0.2.2 (10 M à 2 h 56, 1 T à 20 h), les outils sont terminés vers 9 h au lieu de 11 h 30 grâce à l'or monnayé.

## Nouveautés de la 0.2.2

- **Rythme plus lent, partie plus longue** (mesuré avec `npm run simulate`, voir le tableau plus bas). Magical Crystals (10 M) arrive environ 1,6 fois plus tard qu'en 0.2.1, le début de partie environ 2 fois plus tard. Le dernier ouvrier arrive après environ 18 h de jeu régulier (bot), au lieu d'une fin de contenu vers 2 h.
- **Striker**, nouvel ouvrier avant l'Apprentice (10 lingots). Il ne produit rien : chaque Striker ajoute +0,05 lingot à chaque frappe, doublé par chacune de ses quatre améliorations. Combo et événements s'appliquent, mais pas les améliorations de clic ni le Marteau : c'est un coup de pouce de début de partie qui ne prend jamais le dessus sur la suite.
- **Quatre améliorations par ouvrier**, débloquées à 5, 25, 50 et 100 exemplaires, ×2 chacune (56 en tout). Elles s'affichent **sous chaque carte** dans l'onglet *Workers* : pastilles 5 / 25 / 50 / 100 (dorée = achetée, orange = disponible), nom de l'amélioration, prix et bouton. L'onglet *Workers* affiche un point quand l'une d'elles est abordable. La barre *Upgrades* du bas ne garde que les améliorations globales.
- **Cinq ouvriers de fin de partie** : Dwarven Foundry (10 M), Volcanic Forge (75 M), Titan's Anvil (500 M), Dragonfire Crucible (4 B), Celestial Foundry (30 B). Les ouvriers apparaissent au fur et à mesure (quand la production totale atteint la moitié de leur prix) ; le suivant s'annonce par une carte « Undiscovered worker ».
- **Plus de charbon** : Iron mène directement à Copper. Trois matériaux de fin de partie ajoutés : Mithril (100 M), Adamantite (10 B), Starmetal (1 T). Le panneau n'affiche que les matériaux découverts et le prochain.
- **Améliorations globales** : 8 nouvelles pour la fin de partie (Dwarven Grip, Imperial Contract, Merchant Guild, Titan Resonance, Dragon Pact, Titans' Oath, Starmetal Hammer, Celestial Mandate). Améliorations de clic du brief 8× plus chères, autres améliorations 2× plus chères.
- **Armurerie et outils ajustés pour la partie longue** : une commande coûte maintenant 0,5 à 1,1 min de production (avant : 2 à 12 min, ce qui coûtait plus que les revenus en fin de partie). Deux nouveaux clients (Royal Steward à 500 M, Dragon Slayer à 20 B). Deux niveaux de plus pour chaque outil ; le Marteau progresse plus doucement (×1,5 puis ×1,5, ×2, ×2, ×2, ×2,5).
- **Succès** : 5 nouveaux (10 000 frappes, 100 et 500 ouvriers, 1 B et 1 T produits).

### Rythme mesuré (bot, `npm run simulate`)

| Palier | Actif (4 clics/s, combo) | Régulier (1 clic/s) | Idle (1 clic / 10 s) | 0.2.1 régulier |
|---|---|---|---|---|
| Copper (10 K) | 5 min | 24 min | 45 min | 12 min |
| Steel (100 K) | 15 min | 51 min | 1 h 19 | 26 min |
| Gold (1 M) | 41 min | 1 h 28 | 1 h 57 | 46 min |
| Magical Crystals (10 M) | 1 h 25 | 2 h 58 | 3 h 29 | 1 h 50 |
| Mithril (100 M) | 3 h 00 | 5 h 43 | 6 h 24 | — |
| 1 B | 5 h 36 | 10 h 01 | 10 h 51 | — |
| Adamantite (10 B) | 7 h 53 | 14 h 34 | 15 h 48 | — |
| Celestial Foundry (1er) | 9 h 40 | 17 h 55 | 19 h 39 | — |
| Starmetal (1 T) | 11 h 29 | 21 h 19 | 23 h 27 | — |

Le bot ignore les événements et le hors-ligne et achète toujours au mieux : un humain met environ 1,5 fois plus longtemps, et la production hors-ligne (50 %, 8 h max) étale la partie sur plusieurs jours.

## Nouveautés de la 0.2

- **Gold Coins** : deuxième monnaie, distincte du matériau Gold. Gagnées à l'Armurerie, dépensées dans l'Atelier des outils.
- **Armurerie** (onglet *Armory*) : ouvre à 1 000 lingots produits. Un tableau de 3 commandes. Les clients viennent au rythme de la forge : la production des ouvriers remplit une barre de réputation (5 min de production passive par client), chaque frappe ajoute 0,5 s de production, la production hors-ligne compte aussi. Tableau plein : la barre s'arrête à 100 % et ce client entre dès qu'une commande est livrée. Une commande coûte des lingots de fer, indexés sur la production actuelle, et se livre en un clic. Clients : Town Guard (4 pièces), Soldier (8, à 30 K), Knight (15, à 500 K), Noble (30, à 10 M), Royal Steward (50, à 500 M), Dragon Slayer (80, à 20 B).
- **Atelier des outils** (onglet *Tools*) : quatre outils à plusieurs niveaux, un rôle chacun, pour éviter les multiplicateurs redondants :
  - Hammer (6 niveaux) : multiplie la frappe de base (pas la part de production, pas les Strikers) ;
  - Anvil (5) : chaque frappe rapporte en plus 1 à 9 % de la production par seconde (retiré en 0.4, remplacé par l'onglet Anvil) ;
  - Bellows (5) : le combo tient plus longtemps et ses bonus augmentent ;
  - Tongs (5) : événements plus rentables, plus fréquents, plus longs.
- **Un seul onglet actif** : Web Locks + BroadcastChannel. Un second onglet attend en lecture seule avec un bouton *Play here* ; l'onglet actif sauvegarde puis cède la main.
- **Sauvegarde format 3** : migration automatique des sauvegardes 0.1 et 0.2.0 (locales, compte Claude, codes). Les sauvegardes 0.2.1 se chargent telles quelles en 0.2.2 (les identifiants d'améliorations existants sont conservés).

## Lancer le jeu

```bash
npm install
npm run dev          # http://localhost:5173
```

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production dans `dist/` |
| `npm run build:single` | Un seul `index.html` autonome dans `dist-single/` (polices et icônes incluses) |
| `npm test` | 195 tests unitaires (Vitest) : économie, ouvriers et leurs paliers, enclume, transmission et Vieux Maîtres, matériaux, moteur, sauvegardes, cloud, outils, armurerie, onglets |
| `npm run lint` | Lint (oxlint) |
| `npm run simulate` | Trois joueurs simulés jouent sur les vraies données : temps pour chaque palier, premier achat de chaque ouvrier, attente la plus longue, armurerie, part du clic (`-- --timeline` détaille les achats, `-- --profile=1` un seul profil) |
| `npm run simulate:legacy -- 1 decade 6` | Plusieurs parties de suite avec transmission : durée, record battu après, Embers (profil 0/1/2, politique `decade`/`double`/`long`, nombre de parties) |
| `python scripts/e2e_check.py <url>` | Vérifications de bout en bout dans Chromium, y compris un runtime d'artifact simulé (Playwright requis) |

En développement, le moteur est exposé dans la console sous `window.__forgemaster` (ex. `__forgemaster.debugState`).

## Sauvegardes

Bouton **Save & load** en haut à droite :

- **Automatique** : toutes les 10 s, après chaque achat et en quittant la page (LocalStorage du navigateur).
- **Save now** : sauvegarde immédiate.
- **Compte Claude** : quand le jeu tourne comme artifact publié, une copie part aussi dans ton espace privé de l'artifact (`data/users/<ton id>/forgemaster`, capacités `db` + `user`). Au plus une écriture toutes les 30 s, forcée sur « Save now » et à la fermeture. Au chargement, la sauvegarde la plus récente l'emporte. Une sauvegarde cloud illisible n'est jamais écrasée.
- **Code de sauvegarde** (`FORGEMASTER-1:…`) : à copier, ou à télécharger en `.json`. « Load a save » accepte le code collé ou le fichier, affiche un résumé et demande confirmation avant de remplacer la forge.
- **Reset** : dans le même menu, avec confirmation.

## Structure

```
src/
  data/         contenu et équilibrage (ouvriers, améliorations, paliers, succès, événements, outils, commandes, formes de l'enclume, Vieux Maîtres, balance.ts)
  systems/      logique de jeu pure, sans React
    engine.ts     boucle de simulation, actions du joueur, visibilité de l'onglet
    economy.ts    prix, achats x1 / x10 / MAX
    production.ts production par seconde, puissance de clic, bonus des Strikers, apparition des ouvriers
    upgrades.ts   effets, conditions de déblocage, paliers sous chaque ouvrier
    combo.ts      combo de clics
    effects.ts    effets temporaires (événements)
    events.ts     apparition des objets à collecter
    saveSystem.ts LocalStorage, validation, migrations, codes de sauvegarde
    cloudSave.ts  copie cloud : écriture limitée, une à la fois, nouvel essai
    tools.ts      effets cumulés des outils
    armory.ts     tableau de commandes : arrivée, prix (fer + matériau), livraison
    materials.ts  matériaux fabriqués par les ouvriers, stock, Gold Mint
    anvil.ts      niveaux et formes de l'enclume : coûts, effets, ce qui bloque
    legacy.ts     transmission : Embers, Vieux Maîtres, bonus de lignée
    luck.ts       gros lots (Golden Spark, Starfall) et paliers de records
    guild.ts      Hall de la Guilde : coûts sans fin, effets, ouverture
    relics.ts     reliques : bonus de la lignée, tirage parmi celles qui manquent
    merchant.ts   marchand ambulant : tirage des parchemins, effets, descriptions
    achievements.ts, milestones.ts, offline.ts
  hooks/useGame.ts   pont moteur → React (useSyncExternalStore), connexion de la sauvegarde cloud
  utils/claudeRuntime.ts  accès optionnel aux capacités de l'artifact (db, user, downloads)
  utils/tabLock.ts   un seul onglet actif (Web Locks + BroadcastChannel)
  components/   interface (Header, ForgeClicker, Anvil, ProducerPanel, ProducerCard, UpgradePanel…)
  audio/sound.ts     sons générés en Web Audio (aucun fichier audio), frappe pré-calculée, voix plafonnées
  audio/music.ts     musique d'ambiance générative, couche qui suit le combo
  audio/haptics.ts   vibrations (Android), motifs par moment de jeu
  utils/rolling.ts   durée et courbe des compteurs qui défilent
  styles/       theme.css (variables), global, components, layout, phone (téléphone tenu droit)
  types/game.ts
scripts/
  balance-model.ts     le joueur simulé (utilisé par npm run simulate)
  simulate-balance.ts  rapport d'équilibrage
  simulate-legacy.ts   plusieurs parties de suite, avec transmission
  e2e_check.py         vérifications de bout en bout
tests/          tests unitaires
```

Ajouter un ouvrier = une entrée dans `src/data/producers.ts`, six paliers (nom, texte, effet) dans `PRODUCER_UPGRADE_DATA` (`src/data/upgrades.ts`) et une icône dans `Icon.tsx`. Réglages de l'enclume : `ANVIL` et `ANVIL_FORMS` dans `src/data/anvil.ts`. Transmission et Vieux Maîtres : `LEGACY` et `MASTERS` dans `src/data/legacy.ts`. Hall de la Guilde : `src/data/guild.ts`. Reliques et chances de les trouver : `src/data/relics.ts`. Prix et paliers des améliorations d'ouvrier : `BALANCE.producerUpgrades`. Tous les autres réglages numériques (croissance des prix, combo, hors-ligne, événements, armurerie, apparition des ouvriers) sont dans `src/data/balance.ts`.

## Choix de conception (là où le brief laissait de la marge)

- **Prix** : `ceil(BaseCost × 1.15^n)`. L'arrondi s'applique au prix réellement payé, pas seulement à l'affichage.
- **Production** : les coûts des huit ouvriers du brief sont inchangés ; leur production est réglée au simulateur. Chaque nouvel ouvrier met un peu plus longtemps à se rentabiliser que le précédent, ce sont ses améliorations qui gardent les anciens intéressants.
- **Boucle** : tick toutes les 100 ms, production calculée sur le temps réellement écoulé. Un écart de plus de 5 s (onglet masqué, mise en veille) suit les règles hors-ligne (50 %, plafond 2 h depuis la 0.4.1).
- **Sauvegarde** : chaque sauvegarde est horodatée avec le moment exact jusqu'auquel la production a été créditée. Slot principal + slot de secours ; une sauvegarde illisible est mise de côté sous `forgemaster.save.corrupt`. Rien n'est écrit si l'état ne passe pas la validation.
- **Récompense hors-ligne** : ajoutée au solde sur « Collect », mais déjà incluse dans la sauvegarde.
- **Combo** : +1 par frappe, maintenu 2 s, puis perd 12 points/s. +25 % à 25, +50 % à 50. N'affecte que les frappes (Strikers compris).
- **Événements** : toutes les 1 à 2,5 min, un objet apparaît 12 s au-dessus de la forge. Blessed Ingot 50 %, Hammer of Destiny 25 % (frappes ×10, 15 s), Overheated Furnace 25 % (production ×2, 30 s).
- **Coups critiques** : uniquement via l'enclume (formes Copper-Banded et Crystal-Veined). `BALANCE.critical` reste à 0.
- **Décor animé de la forge** : âtre, braises, fumée, outils qui oscillent à chaque frappe. Seules de petites couches bougent ; tout s'arrête si le système demande de réduire les animations.
- **Matériaux** : Copper, Steel, Gold, Magical Crystals, Mithril, Adamantite et Starmetal se découvrent avec la production totale. Depuis la 0.4, tous sauf le fer sont fabriqués par des ouvriers ; l'armurerie, la Gold Mint et l'enclume les consomment.

### Ajouts hors brief

Trois améliorations « Resonance » (puis Titan Resonance) : chaque frappe rapporte en plus 1 % de la production par seconde. Sans elles, le clic plafonne alors que la production atteint des millions par seconde, ce qui contredit l'exigence « le clic doit rester utile ». Pour revenir à la liste stricte du brief, supprimer `RESONANCE_UPGRADES` dans `src/data/upgrades.ts`.
