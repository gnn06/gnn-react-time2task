# Spécifications fonctionnelles — Vue ligne (étape 1 : filtrage, étape 2 : voir autour, étape 3 : aperçu sans filtre)

La **vue ligne** est une troisième disposition des tâches, à côté du mode arbre et du mode liste
(`docs/slot-view-spec.md`). Elle **suit le filtre créneau** : elle n'affiche que les créneaux contenus
dans le créneau filtré, au niveau et dans les familles choisis.

Elle ne change rien au **placement** des tâches. Les tâches vont dans les créneaux affichés selon les
mêmes règles que les deux autres vues (remontée, fusion today, tâche multiple). La seule question
propre à la vue ligne est : **quels créneaux affiche-t-on ?**

> Étape 1 = le cas filtré. Étape 2 = « Voir autour » (section du même nom). Étape 3 = aucun filtre créneau (section
> « Aperçu sans filtre »). Les points reportés sont listés en fin de document (Hors périmètre) et dans
> `docs/line-view.todo.md`.
>
> Maquettes : tableau Whimsical « Vue ligne — idéation ».

---

## Vocabulaire

- **Créneau filtré** : le créneau du filtre courant (`currentFilter.slots`).
- **Niveau du filtre** : le niveau du créneau filtré (1 = mois, 2 = semaine, 3 = jour, 4 = heure).
  `this_month` → 1, `this_week` → 2, `mercredi` → 3, `matin` → 4.
- **Niveau affiché** : le niveau des créneaux montrés en colonnes. Il est réglé par le menu Niveau
  (`levelMaxIncluded`), commun aux trois vues.
- **Famille** : à un niveau donné, un ensemble de créneaux de même nature (cf. `docs/slot-model-spec.md`).
  Au niveau jour : **`weekDays`** (`lundi`…`vendredi`, *relatifParent*) et **`rollingDays`** (`today`,
  `tomorrow`, *relatifPresent*). Au niveau heure : les heures (`matin`, `aprem`) de chaque famille de jour.
- **Créneau affiché** : une case de la vue. Une case est affichée même vide.

---

## Table de loi

### Créneaux affichés

- La vue n'affiche que des créneaux contenus dans le créneau filtré.
- Elle affiche **tous** les créneaux du niveau affiché et des familles cochées qui sont contenus dans le
  créneau filtré, vides compris.
- Un créneau d'une famille non cochée n'est pas affiché. Une tâche placée seulement dans ces créneaux va
  dans la zone « Autres créneaux » (voir ci-dessous).
- Un jour glissant n'est affiché que s'il tombe dans le créneau filtré : filtre `mercredi` + famille
  `rollingDays` → `today` n'est affiché que si today stocké = mercredi.
- L'ordre des colonnes suit l'ordre chronologique du niveau (`lundi` → `vendredi`, `matin` → `aprem`,
  `this_week` → `next_week` → `following_week`).
- Filtre à plusieurs créneaux (`currentFilter.slots` est une liste) : **non pris en charge**. La vue ligne
  n'affiche ni cases ni zone, seulement le message « La vue ligne n'affiche qu'un seul créneau : n'en garder qu'un
  dans le filtre. » Avec la fusion today, `today` et le weekday fusionné restent un seul créneau (équivalence du
  sélecteur). La prise en charge est à trancher plus tard (cf. Hors périmètre).
- Niveau semaine : les trois semaines nommées (`this_week`, `next_week`, `following_week`) sont affichées vides
  comprises ; les semaines décalées seulement si une tâche y est placée (section « Semaines décalées »).

### Niveau affiché

- Le niveau affiché est soit le niveau du filtre, soit le niveau juste en dessous.
- La valeur enregistrée (`levelMaxIncluded`) est ramenée dans cette plage **à l'affichage**, sans
  réécriture de la conf : revenir en arbre ou en liste retrouve le réglage d'avant.
- `levelMaxIncluded = null` (« tous les niveaux ») donne le niveau juste en dessous du filtre.
- Filtre au niveau heure : seul le niveau Hour est possible (pas de niveau inférieur).
- Les tâches plus précises que le niveau affiché remontent dans la case de leur ancêtre affiché
  (même règle que le niveau max des autres vues).

### Familles

- Le choix des familles porte sur le niveau jour. Au niveau heure, il choisit les jours parents des heures
  affichées (`mercredi · matin`, `today · matin`…).
- Trois choix possibles : les deux familles, `weekDays` seule ou `rollingDays` seule. Il y a donc toujours au moins
  une famille affichée.
- Par défaut, les deux familles.
- Combiné à l'interrupteur Fusion today, ce choix donne six visualisations, toutes proposées pour l'instant. L'usage
  dira lesquelles garder (cf. `docs/line-view.todo.md`) :

  | Familles | Sans fusion | Avec fusion |
  |---|---|---|
  | les deux | deux lignes | une ligne fusionnée |
  | `weekDays` seule | lun…ven ; les jours glissants vont dans « Autres créneaux » | lun…ven, les tâches today dans leur jour de fusion |
  | `rollingDays` seule | today, tomorrow… ; les weekdays vont dans « Autres créneaux » | reste de la semaine (today → vendredi) ; les jours passés vont dans « Autres créneaux » |
- Le choix des familles est enregistré dans la conf utilisateur, comme le niveau (`slotViewFilterConf`,
  sauvegardé par `saveUserConfThunk`).

### Fusion today

- La vue utilise l'interrupteur Fusion today commun aux trois vues (`mergeToday`) et le même jour de fusion
  (`docs/fusion-today.md`).
- Pas de fusion implicite : cocher la seule famille `rollingDays` ne fusionne rien. Seul l'interrupteur
  décide de la fusion.
- Avec la fusion, les deux familles cochées : chaque jour glissant de la semaine, de la veille à vendredi
  (`today - 1`, today, tomorrow, `tomorrow + n`), **remplace** son weekday équivalent, à sa place, même vide (un
  mercredi : `lundi`, `today - 1`, `today`, `tomorrow`, `tomorrow + 1`). Titre « jour glissant/weekday »
  (`today - 1/mardi`, `tomorrow + 1/vendredi`).
- Avec la fusion, famille `rollingDays` seule : les jours glissants de la veille à vendredi, même vides.
- Avec la fusion, au niveau heure : les heures du jour fusionné ne sont affichées qu'une fois (`matin`,
  `aprem`).
- Sans la fusion, les deux familles cochées : chaque famille a sa ligne, et un jour glissant est affiché
  dans la colonne de son weekday équivalent, sur la ligne `rollingDays`.

### Jours décalés (`tomorrow + n`)

- Au-delà de `today` et `tomorrow`, la famille `rollingDays` compte les jours décalés `tomorrow + 1`,
  `tomorrow + 2`… (today + 2, today + 3…).
- **Forme unique** : un jour décalé s'écrit à partir de `tomorrow` (`today + 2` = `tomorrow + 1`), comme le produit
  la navigation ; c'est `_branchAlias` qui ramène toute écriture à cette forme. Une tâche `today + 2` va donc
  dans la case `tomorrow + 1`.
- Sans fusion, une case `tomorrow + n` n'est affichée **que si au moins une tâche passée par le filtre y est
  placée** (contrairement à `today` et `tomorrow`, affichés vides compris).
- Elle est dans la colonne de son jour réel (today + n + 1), sur la ligne `rollingDays`, comme today et tomorrow.
- Son jour réel hors de lundi…vendredi de la semaine filtrée (un samedi, la semaine suivante) : pas de case, la
  tâche va dans la zone « Autres créneaux ».
- Au niveau heure, mêmes règles pour les heures du jour décalé (`tomorrow + 1 · matin`), sur la ligne
  `rollingHours`.
- **Fusion** : un jour décalé est fusionné avec le weekday où il tombe, comme today et tomorrow (cf. section Fusion
  today) ; sous fusion, la case `tomorrow + n` est affichée même sans tâche.

### Période précédente (`today - 1`, `this_week - 1`, `this_month - 1`)

- **La veille** `today - 1` suit les règles des jours décalés : sans fusion, case seulement si une tâche passée par le
  filtre y est placée, dans la colonne de son jour réel (la veille), sur la ligne `rollingDays` ; ses heures sur la
  ligne `rollingHours` (`today - 1 · aprem`). Un lundi, la veille tombe un dimanche : pas de case, la tâche va dans
  « Autres créneaux » (le cas du lundi est à trancher avec le week-end, cf. `docs/line-view.todo.md`).
- **Fusion** : `today - 1` remplace le weekday de la veille, même vide (section Fusion today).
- **La semaine précédente** `this_week - 1` suit les règles des semaines décalées : case seulement si une tâche y est
  placée, rangée sous son mois, **avant** `this_week`.
- **Le mois précédent** `this_month - 1` : comme les mois décalés, pas de case dans la vue ligne (hors périmètre) ;
  il n'apparaît que comme voisin de « Voir autour » (ci-dessous) ou dans « Autres créneaux ».
- **Voir autour** : la période précédente est le voisin de gauche de son ancre, aux mêmes conditions que sa case
  (filtre `today` : `today - 1/mardi` sous fusion, même vide ; `today - 1` sans fusion s'il porte une tâche ; filtre
  `this_week` : `this_week - 1` s'il porte une tâche ; filtre `this_month` : `this_month - 1` s'il porte une tâche).

### Semaines décalées (`following_week + n`)

- Au-delà de `this_week`, `next_week`, `following_week`, le niveau semaine compte les semaines décalées
  `following_week + 1`, `+ 2`… (forme unique de `_branchAlias` : `this_week + 3` = `following_week + 1`).
- Une case `following_week + n` n'est affichée **que si au moins une tâche passée par le filtre y est placée**
  (même règle que les jours décalés). Les trois semaines nommées restent affichées vides comprises.
- Elle suit le chemin du modèle : `following_week + n` est rangée sous son mois (`this_month following_week + n`),
  quelle que soit sa date. Une semaine qui déborde sur le mois suivant reste donc une colonne du mois filtré ;
  sa date réelle, affichée dans son titre, montre le débordement.
- Colonnes dans l'ordre chronologique, après `following_week`. Libellé : l'identifiant et sa date en clair, comme
  les autres semaines.

### Case du créneau filtré (tâches sans heure, sans jour)

- Quand le niveau affiché est plus fin que celui du filtre, les tâches **posées sur le créneau filtré lui-même**
  (filtre `today`, niveau Hour, tâche `today` sans heure) vont dans une **case du créneau filtré**, affichée
  **au-dessus** des cases du niveau affiché : l'axe vertical va du niveau le plus large, en haut, au plus fin, en bas.
- Titre de la case : « Sans heure » au niveau Hour, « Sans jour » au niveau Day, « Sans semaine » au niveau Week.
- Même aspect qu'une case normale (`Slot`), mais **pas une cible de dépôt** et sans bouton cible.
- Elle est **toujours présente**, même vide, pour montrer qu'aucune tâche n'est posée sur le créneau filtré.
- Elle est **repliable**, comme un parent de « Voir autour » (`this_week` quand le filtre est `today`) : **repliée par
  défaut**, c'est une puce « Sans heure » avec le nombre de tâches et un chevron ▸ ; dépliée, la case s'affiche sous
  la puce. L'état déplié n'est pas enregistré et est remis à zéro à chaque changement de filtre. Repli et dépliage
  sont animés. Avec ou sans « Voir autour ».
- Avec « Voir autour », sa puce suit celle du créneau filtré en **fil d'Ariane** (`today/mercredi › Sans heure`), la
  case dépliée dessous. Sans l'option, pas de puce du créneau filtré : la puce « Sans heure » est seule, en tête du
  tableau.
- Largeur : celle de toutes les colonnes réunies.
- Avec la fusion, c'est la case du créneau filtré tel qu'il est affiché (filtre `mercredi`, today = mercredi → case
  `today`) ; elle reçoit les tâches `today` et `mercredi` sans heure.
- Pas de case quand le niveau affiché est celui du filtre (les tâches sont déjà dans la case du créneau filtré), ni
  quand aucune case ne correspond aux familles cochées (tableau réduit à la zone « Autres créneaux »).
- Filtre à plusieurs créneaux : pas de case, la vue affiche un message (cf. Créneaux affichés).

### Autres créneaux (fallback)

- **Toute tâche qui passe le filtre est visible dans la vue ligne.** Une tâche qui n'est placée dans aucune
  case affichée va dans la zone **« Autres créneaux »**.
- Ces tâches sont, à l'étape 1 :
  - les tâches sans créneau ou au créneau illisible (filtre par expression, qui neutralise le filtre créneau) ;
  - les tâches d'une famille non cochée (famille `weekDays` seule, sans fusion, tâche `today`) ;
  - les jours glissants sans colonne (today ou tomorrow un week-end, jour courant inconnu, jour décalé hors de
    la semaine filtrée).
- Le placement n'est pas modifié : les tâches sont placées comme dans les autres vues (étape C), puis la mise
  en page sépare celles qui sont dans une case affichée de toutes les autres (tâches non placées comprises). Règle
  commune aux trois vues (`docs/slot-view-spec.md`, Autres créneaux). Une tâche placée dans plusieurs
  cases n'apparaît dans la zone que si l'une de ses cases n'est pas affichée, une seule fois.
- La zone est **toujours affichée**, même vide, dès qu'un filtre créneau est actif.
- Quand aucune case ne correspond aux familles cochées (filtre `next_week`, famille `rollingDays` seule), le
  tableau est réduit à la seule zone « Autres créneaux », qui reçoit alors toutes les tâches.
- Elle est **en bas**, sous les lignes des familles : c'est une ligne du tableau comme les autres, une cellule
  par colonne, alignée sur les colonnes des familles.
- Ses tâches sont réparties dans l'ordre (ordre des tâches) sur les colonnes, en boucle : la 1re dans la 1re
  colonne, la 2e dans la 2e… puis de nouveau la 1re colonne. Elles n'ont pas de colonne propre.
- Les cellules de la zone n'ont **pas le fond des cases** (pas de `Slot`) : on voit d'un coup d'œil que ces tâches
  n'ont pas de case affichée.
- **Libellé** : une puce grise **« Autres créneaux »** suivie du nombre de tâches de la zone (`Autres créneaux · 3`), en
  tête de la zone, sur toute sa largeur, au-dessus de ses cellules (pas de séparation entre la puce et les cellules).
  Même aspect qu'une puce repliée, sans chevron ni repli. Info-bulle : « Tâches du filtre qui ne sont dans aucune case
  affichée (sans créneau, famille masquée, jour hors de la semaine, créneau moins précis) », commune aux trois vues.
- La puce est toujours affichée, comme la zone, avec `0` quand la zone est vide.
- Partout où la zone existe : vue simple (sur toutes les colonnes), « Voir autour » (dans la colonne du créneau
  filtré), aperçu sans filtre (grisé, `0`).
- Dans la zone, chaque tâche affiche son créneau (`this_week`, `lundi`, `today`), pour qu'on comprenne pourquoi
  elle y est. Les cartes des autres cases ne changent pas.
- Les tâches posées **au-dessus** du créneau filtré (`this_week` quand le filtre est `mercredi`) n'arrivent
  pas dans la zone : le filtre créneau les exclut, et avec « Voir autour » elles s'affichent dans leur parent
  (section « Voir autour »).

### Disposition

- Les cases sont dans la même enveloppe que les vues arbre et liste (`DashedTable`), une ligne par famille, mais
  **sans en-têtes** : ni en-tête de colonne (« Créneau »), ni titres de ligne (familles, « Au-dessus »), pour gagner
  de la place. Les cases et les puces portent le nom de leur créneau. Exception : la zone « Autres créneaux » a sa puce
  (cf. section du même nom), car l'usage a montré qu'elle était difficile à repérer. D'autres libellés pourront être
  rajoutés si l'usage montre qu'il en manque.
- Une seule famille au niveau affiché (semaine, mois) : une seule ligne.
- Aux niveaux jour et heure, une colonne vide sur toutes les lignes est retirée (famille `rollingDays` seule : les
  colonnes `today`, `tomorrow`, pas lundi…vendredi).

### Barre de contrôles (mutualisée)

- Une seule barre pour les trois vues, dans cet ordre : **Filtré → Vue → Niveau → Familles → Fusion today → Voir
  autour**.
  L'ordre Vue → Niveau s'applique aussi aux vues arbre et liste.
- Le menu Vue propose **Tree / List / Ligne**.
- En vue ligne, le menu Niveau ne propose que les deux niveaux possibles. En arbre et en liste, il garde
  ses quatre choix.
- Le menu **Familles** est une liste déroulante **à choix unique**, comme le menu Niveau :
  - trois options, aux libellés fixes (ils ne changent pas avec la fusion) : « Toutes les familles », « Jours de la
    semaine (lun→ven) », « Jours glissants (today, tomorrow) » ;
  - menu fermé : « Familles : Toutes », ou « Familles : » suivi du nom de la famille choisie.
- Fusion today reste un interrupteur à part, commun aux trois vues. **Choix provisoire** : à moyen terme, la fusion
  deviendra un paramètre de l'application, et masquer une famille passera par les filtres de tâches. La vue ne
  gérera plus que la représentation des tâches, et le menu Familles pourra disparaître (cf. `docs/line-view.todo.md`).
- **Un contrôle sans effet est grisé**, jamais masqué, avec une info-bulle qui explique pourquoi :
  - Familles : grisé en vue arbre et en vue liste, et en vue ligne sans filtre créneau ou si le niveau affiché
    a moins de deux familles (semaine, mois) ;
  - Niveau : grisé en vue ligne sans filtre créneau (« Niveau : sans effet sans filtre créneau ») ;
  - Fusion today : grisé si le niveau affiché est semaine ou mois, et en vue ligne sans filtre créneau (« Fusion
    today : sans effet sans filtre créneau ») ;
  - Voir autour : grisé hors vue ligne, sans filtre créneau et avec un filtre à plusieurs créneaux (cf. section
    « Voir autour »).
- Une info-bulle est masquée tant que le menu de son contrôle est ouvert (sinon elle recouvre les options).

### Voir autour (étape 2)

Pour une revue de début ou de fin de journée : voir, autour du créneau filtré, les tâches de ses parents et de ses
frères voisins, et pouvoir les réorganiser. Maquettes : wireframe Whimsical « Voir autour — revue de journée ».

**Option**

- Un interrupteur **Voir autour** dans la barre de contrôles, après Fusion today. Il est **désactivé par défaut**.
- C'est une **option propre à la vue ligne**, enregistrée dans la conf utilisateur comme les autres options de vue
  (`slotViewFilterConf`).
- Grisé, avec une info-bulle qui dit pourquoi : « Voir autour : vue ligne seulement », « Voir autour : sans effet
  sans filtre créneau », « Voir autour : sans effet avec un filtre à plusieurs créneaux ». Avec un filtre à
  plusieurs créneaux, la vue ligne n'affiche qu'un message (cf. Créneaux affichés). Actif, l'info-bulle
  est « Afficher les parents et les frères voisins du créneau filtré ».
- Désactivé, la vue est exactement celle des sections précédentes.

**Tâches montrées**

- La vue ligne reçoit les tâches du filtre courant, **plus** celles du voisinage (posées sur un parent, ou dans ou
  sous un frère voisin) qui passent les **autres critères** du filtre (statut, filtres génériques…) : seul le filtre
  créneau est élargi.
- Le panneau table garde le filtre strict (écart voulu, commenté dans `task-container.jsx`).
- Filtre par expression : il neutralise déjà le filtre créneau ; « Voir autour » n'élargit rien.
- Tâche à plusieurs créneaux : elle garde, en plus des créneaux du filtre, ses créneaux qui sont dans le voisinage.

**Créneaux montrés en plus**

- **Parents** : tous les ancêtres du créneau filtré (filtre `mercredi` → `this_month`, `this_week` ; filtre
  `this_week` → `this_month` ; filtre `this_month` → aucun). Un parent ne montre que les tâches **posées
  directement sur lui**, pas celles de ses autres sous-créneaux (une tâche `lundi` n'apparaît pas dans `this_week`).
- **Frères voisins** : les créneaux de la **colonne qui précède** et de celle **qui suit** la colonne du créneau
  filtré, au même niveau et sous le même parent, parmi les créneaux que la vue afficherait pour ce parent (mêmes
  familles, même fusion, mêmes règles des créneaux décalés). **Un voisin par famille affichée** : sans fusion, avec
  les deux familles, une colonne peut porter deux voisins (`tomorrow` et `jeudi`) ; une famille sans case dans cette
  colonne n'en donne pas. Comme dans la cellule du créneau filtré, le voisin de la **famille du créneau filtré vient en
  premier**.
- Exemples (today = mercredi) :
  - filtre `today`, sans fusion, deux familles → avant `mardi` ; après `tomorrow` puis `jeudi` ;
  - filtre `mercredi`, sans fusion, deux familles → avant `mardi` ; après `jeudi` puis `tomorrow` ;
  - filtre `today`, sans fusion, `weekDays` seule → le créneau affiché est `mercredi` : `mardi` et `jeudi` ;
  - filtre `today`, sans fusion, `rollingDays` seule → `tomorrow` seul ;
  - filtre `today` avec fusion → `today - 1/mardi` et `tomorrow/jeudi` ;
  - filtre `this_week` → `next_week` seul ; filtre `matin` → `aprem` ; filtre mois : les autres mois, dans l'ordre
    (pas de parent).
- Les voisins restent **sous le même parent** : filtre `today matin` sans fusion, deux familles → `today aprem`,
  pas `mercredi aprem`.
- Avec la fusion, le créneau filtré est la case qui l'affiche (filtre `mercredi`, today = mercredi → `today`), et
  ses parents sont ceux de cette case (`this_month › this_week`).
- **En bout de série, un seul voisin** : pas de frère pris chez le parent voisin (today = lundi → `tomorrow`
  seul ; today = vendredi → `jeudi` seul).
- Même règle quel que soit le niveau du filtre (heure, jour, semaine, mois).
- Un frère reçoit toutes les tâches posées sur lui **ou sous lui** (heures comprises), comme une case fermée de
  la vue arbre.
- Les tâches des parents et des frères ne vont jamais dans « Autres créneaux » : la zone reste celle du créneau
  filtré.

**Repli**

- Parents et frères sont **repliés par défaut**. Le créneau filtré est **toujours déplié**, sans bouton de repli.
- Replié, un créneau est une **puce** : nom, compteur de tâches, chevron ▸. Compteur d'un parent : ses tâches
  posées directement ; compteur d'un frère : ses tâches et celles de ses sous-créneaux.
- Déplié, un parent s'affiche sous le fil d'Ariane, sur toute la largeur ; un frère s'affiche sous sa puce, dans
  sa colonne. Dans les deux cas, c'est une case (`Slot`) au **niveau direct** du créneau : on ne descend pas plus
  bas (pas de déplier mardi en heures ; pour le détail, on filtre sur mardi).
- L'état déplié **n'est pas enregistré** et est remis à zéro à chaque changement de filtre.
- Le dépliage et le repli sont **animés** (la colonne s'élargit, le contenu se déroule).
- **Écart voulu avec la vue arbre** : un créneau replié y garde ses tâches ; ici il montre un compteur, pour
  garder l'attention sur le créneau filtré.

**Disposition**

- Ligne **Au-dessus** (sans titre), en tête : les parents en **fil d'Ariane** (`this_month › this_week`), du plus large au plus
  proche. Pas de ligne Au-dessus si le filtre n'a pas de parent.
- Ligne du niveau du filtre : frères précédents, créneau filtré, frères suivants, chacun dans sa colonne ; deux
  frères d'une même colonne (un par famille) y sont empilés, chacun avec sa puce, celui de la famille du créneau
  filtré d'abord (filtre `today` : `tomorrow` puis `jeudi`), comme les blocs de la cellule du créneau filtré. Chaque
  créneau tient dans **une seule cellule** : sa puce, puis son contenu dessous (pour le créneau filtré, sa puce suivie
  de la puce « Sans heure » ou « Sans jour » en fil d'Ariane, la case dépliée, puis ses cases du niveau affiché, côte à
  côte).
- Sans fusion, avec deux familles, les lignes de familles du créneau filtré sont **empilées** dans sa cellule, sur le
  même principe que les frères : **une puce, puis son contenu**, pour chaque créneau de tête (le créneau du niveau du
  filtre auquel appartiennent les cases de la ligne). Le bloc du **créneau filtré vient toujours en premier**, quelle
  que soit sa famille, pour que son fil d'Ariane soit en haut de la cellule. Filtre `today` (today = jeudi), niveau Day
  ou Hour : puce `today` puis ses cases, puis puce `jeudi` puis ses cases ; filtre `jeudi` : `jeudi` puis `today`. Ni
  titre de famille, ni espace en plus.
  - La puce du créneau filtré est la puce bleue avec l'icône cible ; celle de l'autre famille (`jeudi`) est une
    puce **neutre** : bleue comme toute puce dépliée, sans icône cible, sans compteur, sans chevron (toujours
    affichée, elle ne se replie pas).
  - La puce « Sans heure » suit celle du créneau filtré, dans son bloc (`today › Sans heure`) ; l'autre famille n'a
    pas de case « Sans heure » (ses tâches sans heure restent dans « Autres créneaux »).
  - Quand plusieurs lignes partagent le même créneau de tête (filtre `this_week`, niveau Day : `lundi…vendredi` et
    `today, tomorrow` sont tous sous `this_week`), une seule puce, puis chaque ligne, sans titre de famille.
- Zone **Autres créneaux** : sous le créneau filtré, dans sa colonne (les colonnes des frères restent vides).
- Puces : même aspect pour parents et frères : grises repliées, **bleues dépliées, du même bleu que la puce du
  créneau filtré** (puce « Sans heure » et puce neutre de l'autre famille comprises). Le créneau filtré a en plus
  l'icône cible, sans compteur ni bouton.
- Colonne de frères repliés : la largeur de la plus large de ses puces ; dès qu'un frère y est déplié : une part de
  la largeur, comme les cases du filtré.
  ÉCART : la largeur d'une puce est estimée d'après son libellé (une largeur ajustée au contenu ne s'anime pas) ;
  gardé (11/12/2026), les libellés étant des identifiants de créneau, en nombre fini.

**Glisser-déposer**

- Les cases dépliées (parents, frères) sont des cibles de dépôt comme les autres cases : le dépôt **ajoute** le
  créneau à la tâche (comme depuis la table vers une case).
- Une puce (parent, frère, créneau filtré, case « Sans heure ») n'est **jamais une cible de dépôt** : pour déposer,
  on déplie le créneau.

**Calcul** (`src/data/line-view.ts`)

- `lineAround` : parents et frères voisins, à partir des cases que `lineCells` afficherait pour le parent.
- `lineAroundScope` : règle unique du voisinage (posé sur un parent, ou dans ou sous un frère), pour le filtre élargi
  (`filterLineAround`, panneau des créneaux seul) et pour les créneaux gardés d'une tâche multiple (`normalizeTasks`).
- La grille reçoit les frères comme cases fermées et les parents comme cases de la chaîne ; `layoutLine` renvoie les
  puces et leurs compteurs, et exclut leurs tâches de la zone « Autres créneaux ».
- Case du créneau filtré : `lineCells` donne son chemin (`filtered`, tel qu'il est affiché) ; le placement
  (`placeTasks`, commun aux vues) distingue les tâches posées exactement sur une case (`postedByPath`) des tâches
  remontées ; `layoutLine` met les premières dans la case, les secondes dans la zone « Autres créneaux ».

### Aperçu sans filtre (étape 3)

Sans filtre créneau, la vue ligne n'a rien à détailler. Plutôt qu'un écran vide, elle montre un **aperçu** de ce qu'elle
affiche avec un filtre, pour faire voir son intérêt. Maquette : artefact « Vue ligne sans filtre » (13/12/2026).

- Un **message par-dessus l'aperçu**, au centre, dans un encadré net (non grisé) : « Choisir un créneau à filtrer. La vue
  ligne détaille un créneau (une semaine, un jour…) en cases côte à côte. Choisir un créneau dans le filtre pour la
  remplir. » Il masque une partie de l'aperçu (choix assumé après essai d'un bandeau au-dessus, jugé trop terne).
- L'**aperçu** : la vue que donnerait le filtre **`today`**, au **niveau jour**, avec les **deux familles**,
  la **fusion today** et **« Voir autour »**. Ces réglages sont **figés** : ils ne dépendent pas de la conf, et les
  contrôles ne changent pas l'aperçu.
- **Aucune tâche** : toutes les cases sont vides. Les puces des parents et des frères n'ont pas de compteur.
- Parents et frères voisins sont **dépliés** (fil d'Ariane `this_month › this_week`, la veille, le lendemain). La zone
  « Autres créneaux » est présente, vide. Pas de case « Sans jour » : le niveau affiché est celui du filtre.
- **Dates réelles** : celles du today stocké, comme la vue filtrée. Aucune règle propre : l'aperçu est la vue réelle de
  ce filtre, quel que soit le jour (bouts de semaine : un seul voisin ; week-end : ce que donnent les règles
  existantes, sans message particulier, cf. point Week-end de `docs/line-view.todo.md`).
- **Grisé**, pour montrer que la vue est factice : rien n'y réagit (pas de dépôt, pas de bouton cible, pas de repli).
  Les puces des parents et des frères sont des puces neutres (bleues, sans compteur ni icône de repli).
- Barre de contrôles : Niveau, Familles, Fusion today et Voir autour sont grisés (cf. Barre de contrôles) ; seul le menu
  Vue reste actif.
- Écartées : une vue racine « toutes les dates » (colonnes des mois, logique mais inutile en pratique) et un filtre
  implicite (la vue ne suivrait plus le filtre réel, incohérence entre les vues).

**Calcul** (`src/data/line-view.ts`) : `linePreview` applique le pipeline de la vue (`lineCells`, `lineAround`,
`placeTasks`, `layoutLine`) au filtre et à la conf figés, sans tâche.

### Écart connu

- Le filtre générique « tâche imprécise » (`isImprecise`, `src/data/task.js`) lit aussi
  `levelMaxIncluded`. Il lit la **valeur enregistrée**, pas le niveau affiché en vue ligne : changer de
  niveau en vue ligne ne change pas ce filtre au-delà de ce que fait déjà le menu Niveau. À harmoniser
  si le besoin apparaît.

---

## Exemples

Today stocké = mercredi (→ tomorrow = jeudi).

| Filtre | Niveau | Familles | Fusion | Créneaux affichés |
|---|---|---|---|---|
| `this_week` | Week | — | — | `this_week` (une ligne `semaine`) |
| `this_week` | Day | weekDays | non | `lundi` … `vendredi` |
| `this_week` | Day | weekDays + rollingDays | non | ligne weekDays : `lundi` … `vendredi` ; ligne rollingDays : `today` (colonne mercredi), `tomorrow` (colonne jeudi) |
| `this_week` | Day | weekDays + rollingDays | oui | `lundi`, `mardi`, `today`, `tomorrow`, `tomorrow + 1` (vendredi), une seule ligne |
| `this_week` | Day | rollingDays | non | `today`, `tomorrow` ; plus `tomorrow + 1` (vendredi) **si une tâche y est posée** (aussi écrite `today + 2`) |
| `this_week` | Day | rollingDays | oui | `today`, `tomorrow`, `tomorrow + 1` (vendredi), même vides |
| `mercredi` | Day | weekDays | — | `mercredi` |
| `mercredi` | Day | weekDays + rollingDays | non | `mercredi`, `today` |
| `mercredi` | Hour | weekDays + rollingDays | non | `mercredi · matin`, `mercredi · aprem`, `today · matin`, `today · aprem` |
| `mercredi` | Hour | weekDays + rollingDays | oui | `matin`, `aprem` |
| `this_month` | Week | — | — | `this_week`, `next_week`, `following_week` (vides compris), puis `following_week + 1` **si une tâche y est posée** (aussi écrite `this_week + 3`) |

---

## À décider plus tard

Règles proposées, **pas encore en vigueur ni codées** : elles seront confirmées ou abandonnées selon l'usage. Le code
suit les sections précédentes.

### Familles bloqué sur « Toutes » avec la fusion (proposition du 12/12/2026)

**Intention** : le menu Familles choisit une **mise en page** (une ligne ou deux), pas des tâches à masquer. Pour
distinguer visuellement les deux familles, on passe par un code couleur ou par un filtre de tâches, pas par le choix
d'une famille.

**Règles**

- Avec la fusion, le menu Familles est **bloqué sur « Toutes »** : grisé, avec une info-bulle qui dit pourquoi.
- Sans la fusion, les trois choix restent proposés là où le niveau affiché a deux familles.
- Aux niveaux semaine et mois, rien ne change : Familles y est déjà grisé (une seule famille).

| Filtre | Niveau affiché | Sans fusion | Avec fusion |
|---|---|---|---|
| `this_month` | Mois ou Semaine | grisé (une famille) | grisé (une famille) |
| `this_week` | Semaine | grisé (une famille) | grisé (une famille) |
| `this_week` | Jour | 3 choix | « Toutes » seulement |
| `today` | Jour ou Heure | 3 choix | « Toutes » seulement |

**Points ouverts**

- **⚠ Point principal à vérifier à l'usage** : la règle **supprime la vue `rollingDays` seule avec fusion** (filtre
  `this_week`, niveau Jour : reste de la semaine, today → vendredi, avec « Autres créneaux » comme zone de retard),
  seul usage sans équivalent. Avant de coder la règle, confirmer à l'usage que cette vue ne manque pas ; sinon,
  prévoir de la retrouver autrement (filtre de tâches « pas encore passé »…).
- Conf enregistrée (`families`) : ramenée à « Toutes » **à l'affichage**, sans réécriture, comme le niveau
  (`levelMaxIncluded`) ; couper la fusion retrouve le choix d'avant. *À confirmer.*
- Code couleur : utile surtout avec la fusion (la case `today/mercredi` mélange les deux familles) ; la forme
  d'origine de chaque alternative est déjà connue (`displayedAlternatives`). Forme à choisir : couleur de carte,
  pastille, libellé du créneau d'origine.

---

## Hors périmètre

- **Filtre à plusieurs créneaux** : non pris en charge (message, cf. Créneaux affichés). À trancher plus tard,
  probablement avec la révision de la fusion today (futur paramètre de l'application), qui dira s'il faut pouvoir
  choisir deux créneaux. Si oui : union des cases de chaque créneau, dans l'ordre chronologique (même niveau supposé,
  niveaux différents à étudier), et « Voir autour » à désactiver ou à étendre à chaque créneau.
- **Largeur de la grille**, **week-end**, **mois décalés** (`next_month + n`) : cf. `docs/line-view.todo.md`.

---

## Historique

- **06/12/2026** — première version (étape 1), issue de l'idéation, des wireframes et du mock.
- **06/12/2026** — questions tranchées : filtre multiple supposé de même niveau, pas de fusion implicite,
  familles enregistrées comme le niveau, menu Familles grisé en arbre et en liste, niveau semaine limité aux
  trois identifiants existants.
- **07/12/2026** — fallback : zone « Autres créneaux » (variante « attrape-tout ») qui reçoit toute tâche
  passée par le filtre mais placée dans aucune case affichée ; toujours affichée, en bas, avec le créneau de
  chaque tâche. Écartée : afficher la case du créneau filtré (même effet à l'étape 1, mais à refaire pour le
  filtre multiple et les étapes 2 et 3, et inapplicable sans filtre).
- **07/12/2026** — aucune case pour les familles cochées : tableau réduit à la seule zone « Autres créneaux »
  (remplace le message « Aucun créneau à afficher pour les familles cochées »).
- **07/12/2026** — zone « Autres créneaux » : ligne du tableau à une cellule par colonne, tâches réparties en
  boucle dans l'ordre, texte en info-bulle sur le titre de ligne (plus d'encadré).
- **08/12/2026** — jours décalés `tomorrow + n` : case affichée seulement si une tâche y est placée, dans la
  colonne de son jour réel ; forme unique `tomorrow + n` (`_branchAlias` étendue) ; fusion non étendue (limite
  temporaire). Semaines décalées (`following_week + n`) à discuter ; mois décalés hors périmètre.
- **08/12/2026** — semaines décalées `following_week + n` : case affichée seulement si une tâche y est placée,
  rangée sous son mois selon le modèle (débordement visible par la date), ordre chronologique.
- **08/12/2026** — fusion des jours décalés : `tomorrow + n` fusionné avec le weekday où il tombe ; sous fusion,
  tous les jours glissants de la semaine remplacent leur weekday, même vides (fin de la limite temporaire). La
  table d'équivalence est remplacée par le jour de fusion (`docs/fusion-today.md`).
- **09/12/2026** — étape 2 « Voir autour » : option propre à la vue ligne (désactivée par défaut) ; parents en fil
  d'Ariane (tâches posées directement) et frères voisins (un seul en bout de série), repliés par défaut avec
  compteur, dépliés au niveau direct ; créneau filtré toujours déplié ; état déplié non enregistré ; puce d'un
  créneau replié cible de dépôt. Écart voulu avec l'arbre : compteur au lieu des tâches.
- **09/12/2026** — implémentation de « Voir autour » : dépôt sur une puce = ajout du créneau (comme sur une case) ;
  zone « Autres créneaux » sous le créneau filtré ; sans fusion, familles empilées dans la cellule du filtré ; largeur
  des puces repliées estimée (écart).
- **10/12/2026** — spec alignée sur le code de « Voir autour » : tâches montrées (seul le filtre créneau est élargi,
  filtre par expression inchangé, créneaux gardés d'une tâche multiple), voisin = plus proche créneau affiché,
  créneau filtré fusionné, info-bulles de l'interrupteur ; barre de contrôles complétée (Voir autour, Familles
  grisé sans filtre) ; fusion : jour de fusion au lieu de la table d'équivalence.
- **10/12/2026** — relecture d'ensemble : filtre multiple signalé comme non implémenté ; niveau semaine et jours
  décalés sans fusion alignés sur les sections des créneaux décalés ; colonnes vides retirées ; exemples dédoublonnés
  (fusion précisée pour `rollingDays` seule) ; hors périmètre mis à jour.
- **10/12/2026** — case du créneau filtré : les tâches posées sur le créneau filtré quand le niveau affiché est plus
  fin quittent la zone « Autres créneaux » pour une case « Sans heure » / « Sans jour » au-dessus des cases (axe
  vertical du plus large au plus fin) ; toujours affichée, même vide ; aspect d'une case, sans dépôt ni bouton cible.
- **10/12/2026** — case du créneau filtré repliable, comme un parent de « Voir autour » (repliée par défaut, puce avec
  compteur, état non enregistré). Les puces ne sont plus des cibles de dépôt (remplace la décision du 09/12/2026) :
  seules les cases dépliées le sont.
- **10/12/2026** — avec « Voir autour », la puce « Sans heure » suit celle du créneau filtré en fil d'Ariane
  (`today/mercredi › Sans heure`) ; sans l'option, rendu inchangé.
- **11/12/2026** — FIX voisins sans fusion avec les deux familles : filtre `today`, `mardi` disparaissait (voisins
  pris sur la seule ligne `rollingDays`). Les voisins sont désormais les créneaux des colonnes adjacentes, un par
  famille affichée (remplace « un voisin = plus proche créneau affiché de la ligne du filtré »).
- **12/12/2026** — menu Familles à choix unique (les deux familles, `weekDays` seule, `rollingDays` seule, libellés
  fixes) au lieu des cases à cocher avec case maîtresse « Toutes ». Les six visualisations familles × fusion restent
  proposées en attendant le retour d'usage. Écartée : une liste unique familles + fusion, car la fusion deviendra un
  paramètre de l'application. À moyen terme : fusion dans l'application, masquage d'une famille par les filtres de
  tâches, et la vue ne gère plus que la représentation.
- **11/12/2026** — « Voir autour », sans fusion avec deux familles : dans la cellule du créneau filtré, une puce par
  créneau de tête puis son contenu (puce neutre pour l'autre famille), comme les frères ; plus de titres de famille
  quand chaque ligne a son propre créneau de tête. Le bloc du créneau filtré vient en premier (fil d'Ariane en haut).
- **11/12/2026** — voisins empilés dans le même ordre que la cellule du créneau filtré : la famille du créneau filtré
  d'abord (filtre `today` : `tomorrow` puis `jeudi`).
- **11/12/2026** — toutes les puces dépliées ont le bleu de la puce du créneau filtré (auparavant bleu clair, et
  grise pour la puce neutre).
- **11/12/2026** — vue ligne sans en-têtes : plus d'en-tête de colonne « Créneau » ni de titres de ligne (familles,
  « Autres créneaux » et son info-bulle, « Au-dessus », titres de famille dans la cellule du créneau filtré), pour
  gagner de la place ; libellés à rajouter plus tard si besoin.
- **12/12/2026** — proposition, retenue comme spec à décider plus tard (section « À décider plus tard ») : avec la
  fusion, le menu Familles est bloqué sur « Toutes » ; sans la fusion, les trois choix restent proposés. Les familles
  se distingueront par un code couleur ou un filtre de tâches, pas par le choix d'une famille. Non codée : à confirmer
  à l'usage, en priorité la perte de la vue `rollingDays` seule avec fusion.
- **13/12/2026** — filtre à plusieurs créneaux : non pris en charge, la vue ligne affiche un message au lieu de la
  grille (plus de « premier créneau seul », qui rangeait à tort les tâches du second créneau dans « Autres
  créneaux »). Prise en charge à trancher plus tard, sans doute avec la révision de la fusion today.
- **13/12/2026** — étape 3, aucun filtre créneau : aperçu grisé de la vue « filtre `today`, niveau jour, deux familles,
  fusion, Voir autour », parents et voisins dépliés, cases vides, dates réelles, message par-dessus au centre (un bandeau
  au-dessus a été essayé, jugé trop terne) ; Niveau et
  Fusion today grisés sans filtre en vue ligne. Écartées : vue racine « toutes les dates », filtre implicite.
- **13/12/2026** — zone « Autres créneaux » : puce grise « Autres créneaux · n » en tête de la zone, avec info-bulle,
  toujours affichée (vue simple, « Voir autour », aperçu sans filtre) ; vide, la zone était presque invisible (retour
  à l'usage). Remplace, pour cette zone, l'absence de titre décidée le 11/12/2026.
- **13/12/2026** — zone « Autres créneaux » étendue aux vues arbre et liste, avec les mêmes règles (calcul commun) ;
  FIX : les tâches sans créneau ou au créneau illisible (non placées) échappaient à la zone, avec un filtre par
  expression ; info-bulle commune aux trois vues.
- **17/12/2026** — période précédente : `today - 1` (comme un jour décalé ; sous fusion, remplace le weekday de la
  veille, même vide), `this_week - 1` (comme une semaine décalée, avant `this_week`), `this_month - 1` (hors
  périmètre, comme les mois décalés) ; voisin de gauche de son ancre dans « Voir autour ».
