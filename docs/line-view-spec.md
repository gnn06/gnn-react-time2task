# Spécifications fonctionnelles — Vue ligne (étape 1 : filtrage)

La **vue ligne** est une troisième disposition des tâches, à côté du mode arbre et du mode liste
(`docs/slot-view-spec.md`). Elle **suit le filtre créneau** : elle n'affiche que les créneaux contenus
dans le créneau filtré, au niveau et dans les familles choisis.

Elle ne change rien au **placement** des tâches. Les tâches vont dans les créneaux affichés selon les
mêmes règles que les deux autres vues (remontée, fusion today, tâche multiple). La seule question
propre à la vue ligne est : **quels créneaux affiche-t-on ?**

> Étape 1 = le cas filtré. Les étapes suivantes et les points reportés sont listés en fin de document
> (Hors périmètre) et dans `docs/line-view.todo.md`.
>
> Maquettes : tableau Whimsical « Vue ligne — idéation ». Mock React : `src/components/_stories_/test-line-view.jsx`
> (`#/test/lineview`).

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
- Filtre à plusieurs créneaux (`currentFilter.slots` est une liste) : **hypothèse**, ils sont tous du même
  niveau. La vue affiche l'union des créneaux de chacun, dans l'ordre chronologique.
- Niveau semaine : seuls les trois identifiants existants sont affichés (`this_week`, `next_week`,
  `following_week`), vides compris.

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
- Au moins une famille reste cochée.
- Par défaut, toutes les familles sont cochées.
- Le choix des familles est enregistré dans la conf utilisateur, comme le niveau (`slotViewFilterConf`,
  sauvegardé par `saveUserConfThunk`).

### Fusion today

- La vue utilise l'interrupteur Fusion today commun aux trois vues (`mergeToday`) et la même table
  d'équivalence (`docs/fusion-today.md`).
- Pas de fusion implicite : cocher la seule famille `rollingDays` ne fusionne rien. Seul l'interrupteur
  décide de la fusion.
- Avec la fusion, les deux familles cochées : chaque jour glissant de la semaine, de today à vendredi (today,
  tomorrow, `tomorrow + n`), **remplace** son weekday équivalent, à sa place, même vide (un mercredi : `lundi`,
  `mardi`, `today`, `tomorrow`, `tomorrow + 1`). Titre « jour glissant/weekday » (`tomorrow + 1/vendredi`).
- Avec la fusion, famille `rollingDays` seule : les jours glissants de today à vendredi, même vides.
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
- Une case `tomorrow + n` n'est affichée **que si au moins une tâche passée par le filtre y est placée**
  (contrairement à `today` et `tomorrow`, affichés vides compris).
- Elle est dans la colonne de son jour réel (today + n + 1), sur la ligne `rollingDays`, comme today et tomorrow.
- Son jour réel hors de lundi…vendredi de la semaine filtrée (un samedi, la semaine suivante) : pas de case, la
  tâche va dans la zone « Autres créneaux ».
- Au niveau heure, mêmes règles pour les heures du jour décalé (`tomorrow + 1 · matin`), sur la ligne
  `rollingHours`.
- **Fusion** : un jour décalé est fusionné avec le weekday où il tombe, comme today et tomorrow (cf. section Fusion
  today) ; sous fusion, la case `tomorrow + n` est affichée même sans tâche.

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

### Autres créneaux (fallback)

- **Toute tâche qui passe le filtre est visible dans la vue ligne.** Une tâche qui n'est placée dans aucune
  case affichée va dans la zone **« Autres créneaux »**.
- Ces tâches sont, à l'étape 1 :
  - les tâches imprécises, posées sur le créneau filtré lui-même alors que le niveau affiché est plus fin
    (filtre `this_week`, niveau Day, tâche `this_week`) ;
  - les tâches d'une famille non cochée (famille `weekDays` seule, sans fusion, tâche `today`) ;
  - les jours glissants sans colonne (today ou tomorrow un week-end, jour courant inconnu).
- Le placement n'est pas modifié : les tâches sont placées comme dans les autres vues (étape C), puis la mise
  en page sépare celles qui sont dans une case affichée de toutes les autres. Une tâche placée dans plusieurs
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
- Titre de ligne : « Autres créneaux », avec une info-bulle : « Tâches de `<créneau filtré>` sans case
  affichée » quand le filtre a un seul créneau, « Tâches sans case affichée » sinon.
- Dans la zone, chaque tâche affiche son créneau (`this_week`, `lundi`, `today`), pour qu'on comprenne pourquoi
  elle y est. Les cartes des autres cases ne changent pas.
- Les tâches posées **au-dessus** du créneau filtré (`this_week` quand le filtre est `mercredi`) n'arrivent
  pas dans la vue : le filtre créneau les exclut en amont. Ce n'est pas un cas de fallback mais l'étape 2 de
  la spec (« voir au-dessus »). Si le filtre est élargi un jour, la zone les recevra sans changement.

### Disposition

- Les cases sont dans la même enveloppe que les vues arbre et liste (`DashedTable`) : en-tête « Créneau »,
  une ligne par famille, titre de ligne partagé (`rowLabel` : `weekDays`, `rollingDays`, `semaine`…).
- Une seule famille au niveau affiché (semaine, mois) : une seule ligne.

### Barre de contrôles (mutualisée)

- Une seule barre pour les trois vues, dans cet ordre : **Filtré → Vue → Niveau → Familles → Fusion today**.
  L'ordre Vue → Niveau s'applique aussi aux vues arbre et liste (inversé par rapport à aujourd'hui).
- Le menu Vue propose **Tree / List / Ligne**.
- En vue ligne, le menu Niveau ne propose que les deux niveaux possibles. En arbre et en liste, il garde
  ses quatre choix.
- Le menu **Familles** est une liste déroulante à cases à cocher :
  - une case maîtresse **Toutes** en tête, cochée si toutes le sont, à moitié cochée si une partie
    seulement ; un clic dessus coche tout ;
  - une case par famille, avec un libellé compréhensible : « Jours de la semaine (lun→ven) », « Jours
    glissants (today, tomorrow) » ;
  - menu fermé : « Familles : Toutes », ou le nom de la famille cochée ;
  - décocher la dernière famille cochée est refusé.
- **Un contrôle sans effet est grisé**, jamais masqué, avec une info-bulle qui explique pourquoi :
  - Familles : grisé en vue arbre et en vue liste, et en vue ligne si le niveau affiché a moins de deux
    familles (semaine, mois) ;
  - Fusion today : grisé si le niveau affiché est semaine ou mois.
- Une info-bulle est masquée tant que le menu de son contrôle est ouvert (sinon elle recouvre les options).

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
| `this_week` | Day | weekDays + rollingDays | oui | `lundi`, `mardi`, `today`, `tomorrow`, `tomorrow + 1` |
| `this_week` | Day | rollingDays | — | `today`, `tomorrow` |
| `mercredi` | Day | weekDays | — | `mercredi` |
| `mercredi` | Day | weekDays + rollingDays | non | `mercredi`, `today` |
| `mercredi` | Hour | weekDays + rollingDays | non | `mercredi · matin`, `mercredi · aprem`, `today · matin`, `today · aprem` |
| `mercredi` | Hour | weekDays + rollingDays | oui | `matin`, `aprem` |
| `this_month` | Week | — | — | `this_week`, `next_week`, `following_week` (vides compris) |
| `this_month` | Week | — | — | `this_week`, `next_week`, `following_week`, puis `following_week + 1` **si une tâche y est posée** (aussi écrite `this_week + 3`) |
| `this_week` | Day | rollingDays | — | `today`, `tomorrow` ; plus `tomorrow + 1` (vendredi) **si une tâche y est posée** (aussi écrite `today + 2`) |
| `this_week` | Day | weekDays + rollingDays | oui | `lundi`, `mardi`, `today`, `tomorrow`, `tomorrow + 1` (vendredi), une seule ligne |

---

## Hors périmètre (étape 1)

- **Étape 2** : « voir au-dessus » (les tâches posées sur un créneau parent du filtre).
- **Étape 3** : aucun filtre créneau actif.
- **Largeur de la grille**, **week-end**, **filtre à créneaux de niveaux différents**, **semaines au-delà de
  `following_week`** : cf. `docs/line-view.todo.md`.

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
