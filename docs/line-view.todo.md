# Vue ligne — points reportés

Points identifiés pendant l'idéation, le mock (supprimé le 11/12/2026), le développement et l'usage de l'app, à
traiter plus tard.

> Les étapes sont celles de la spec (1 = cas filtré, 2 = voir autour, 3 = aucun filtre).
>
> *(retour à l'usage)* : point issu de la page Notion « Retravailler les vues » (backlog « évolutions »,
> 07/12/2026), dont le contenu a été reporté ici puis vidé.

## Menus Niveau et Familles

- **Utilité du niveau** *(retour à l'usage)* : le choix du niveau n'est vraiment utile que pour les jours.
  - *Analyse* : en vue ligne, le menu ne propose que deux choix, le niveau du filtre ou le niveau en dessous. Le
    niveau du filtre donne toujours une seule case (une simple liste), utile seulement avec « Voir autour » (filtre
    `today` au niveau Day : `mardi | today | tomorrow`). Filtre heure : un seul choix possible. Le vrai choix est
    donc « détailler d'un niveau ou non ».
  - *Proposition* : remplacer le menu par un interrupteur **« Détailler »** propre à la vue ligne, enregistré à part
    (par exemple `lineDetail`), sans toucher à `levelMaxIncluded`. Cela règle aussi le point « Enregistrement du niveau
    depuis la vue ligne » ci-dessous. Valeur par défaut à définir (activé pour un filtre mois ou semaine ?).
- **Utilité des familles** *(retour à l'usage)* :
  - *Analyse* : les familles n'ont pas le même sens (`docs/slot-model-spec.md`) : weekDays = jours calendaires
    (récurrences, tâches datées), rollingDays = intentions à court terme, ancrées au présent. Une famille seule ne
    masque aucune tâche : elle retire des cases et renvoie leurs tâches dans « Autres créneaux ». Usages possibles :
    weekDays seuls = plan calendaire de la semaine ; rollingDays seuls = ce que j'ai prévu aujourd'hui ou demain ;
    rollingDays seuls avec fusion = reste de la semaine, avec « Autres créneaux » comme zone de retard (seul usage
    sans équivalent) ; weekDays seuls avec fusion ≈ les deux familles avec fusion (titres seuls différents). La vue
    sans fusion à deux lignes est parfois utile.
  - *Choix du 12/12/2026* : garder les six visualisations (3 choix de familles × Fusion today) et voir à l'usage
    lesquelles sont utiles. Le menu Familles devient une liste à choix unique (« Toutes les familles », « Jours de la
    semaine (lun→ven) », « Jours glissants (today, tomorrow) »), aux libellés fixes. Fusion today reste un interrupteur
    à part. Écartée : une seule liste qui combine familles et fusion, car la fusion deviendra un paramètre de
    l'application (ci-dessous).
  - *Question à valider à l'usage* : voir les weekDays seuls ou les rollingDays seuls est-il utile ? Si oui, lequel et
    pour quel usage ?
  - Liste à choix unique codée le 12/12/2026 (`families-select.jsx` ; la conf `families` ne change pas).
- **Évolutions à moyen terme** (le choix ci-dessus est transitoire) :
  - **Fusion today** deviendra un paramètre de l'application, et non plus de la vue.
  - **Masquer une famille** passera par les filtres de tâches : la vue ne gérera que la façon dont les tâches sont
    représentées. Le menu Familles pourra alors disparaître, et la fusion décidera seule d'une ligne ou deux.
  - *À prévoir* : quand un filtre de tâches retire une famille, la vue affiche-t-elle encore ses cases vides ?
    Aujourd'hui toutes les cases sont affichées, vides comprises : il faudra une règle (par exemple « une ligne
    sans tâche est retirée »), sinon on verrait une ligne de cases vides.
- **Harmoniser l'interface** des deux menus *(retour à l'usage)* : réglé par le menu Familles à choix unique, une
  liste simple comme le menu Niveau.
- **Enregistrement du niveau depuis la vue ligne** :
  - *Constat* : quand le niveau enregistré (`levelMaxIncluded`) est hors de la plage de la vue ligne (par
    exemple Hour avec un filtre `this_week`), le menu affiche le niveau ramené dans la plage (Day). Choisir
    ce niveau affiché n'enregistre rien : MUI ne déclenche pas `onChange` quand on resélectionne la valeur
    déjà affichée. La conf garde Hour, et la vue arbre ou liste retrouve Hour.
  - *Effet* : l'affichage de la vue ligne est correct, mais l'utilisateur ne peut pas enregistrer le niveau
    affiché depuis la vue ligne.
  - *À décider* : enregistrer la valeur au clic même si elle est déjà affichée (`onClick` sur l'option), ou
    garder ce comportement (la valeur enregistrée sert d'abord aux vues arbre et liste).

## Largeur de la grille

- **Constats** :
  - mock, niveau Day, fenêtre de 1280 px : la grille déborde à droite et la colonne vendredi est coupée ;
  - app, filtre `this_week` *(retour à l'usage)* : la vue n'occupe pas toute la largeur, les tâches
    s'empilent sur 2 colonnes et on ne les voit pas toutes, alors qu'il reste de la place à l'écran.
- **Cause** (pour le débordement) : `DashedTable` répartit les colonnes en parts égales (`1fr`), mais les
  cartes de tâche (`TaskInSlot` dans `Slot`) ont une largeur minimale.
- **À vérifier** : la vue tree a sans doute la même limite dès qu'elle affiche cinq colonnes. Regarder
  comment elle se comporte dans l'app avant de choisir une solution commune.
- **À décider** : la solution (largeur pleine, défilement horizontal, cartes compactes, largeur minimale par
  colonne…).

## Créneaux décalés (`+ n`)

- **Question du modèle** : `following_week + n` est toujours rangée sous `this_month`, même quand sa date tombe
  le mois suivant ; à revoir dans le modèle des créneaux.
- **Mois** (`next_month + n`) : hors périmètre. Aucun niveau n'est au-dessus du mois, donc aucun créneau filtré
  ne peut le contenir. L'étape 3 (aucun filtre) ne l'affiche pas non plus : elle montre un aperçu figé sur today
  (13/12/2026). Seul « Voir autour » sur un filtre mois pourrait le montrer (mois voisins).

## Week-end

- **Constat** : quand today tombe un samedi ou un dimanche, il n'a pas d'équivalent dans lundi…vendredi.
- **Piste retenue** : les tâches du week-end remontent par bubbling (vers `this_week`).
- **À étudier** : ce qui s'affiche au niveau Day avec la famille `rollingDays`, ce que devient la
  fusion, et le lien avec le fallback.
- **La veille (`today - 1`) le lundi** (idéation `today - 1` / `yesterday`, 15/12/2026) : `today - 1` est aligné
  sur `tomorrow`. Le lundi, la veille tombe un dimanche : pas de colonne, pas d'équivalent sous fusion. Avec le
  filtre `today`, `today - 1` n'est donc pas visible dans la vue ligne : le filtre l'exclut (elle n'atteint pas
  « Autres créneaux »), et « Voir autour » ne la montre pas (pas de voisin avant `lundi`, et un parent ne montre que
  ses tâches posées directement). Elle n'est visible qu'avec le filtre `this_week` ou sans filtre (« Autres
  créneaux »), en arbre (colonne de débordement), en liste (case `rollingDays`) et dans la table. Même comportement
  que `tomorrow` un vendredi, accepté en attendant, mais c'est le scénario du tri du lundi matin (`today - 1` du
  vendredi et du week-end). **À trancher** avec la gestion des jours de week-end.
  Nuance (cas d'usage Notion « Use case », relus le 15/12/2026) : le lundi matin, on planifie surtout la semaine,
  avec le filtre `this_week`, où `today - 1` est visible dans « Autres créneaux ». Le cas gênant se limite donc au
  filtre `today`.

# todo


# Historique

- Fallback zone « Autres créneaux », le 07/12/2026, pour visualiser les taches imprécises de la semaine.
- Créneaux décalés (`tomorrow + n`, `following_week + n`) en vue ligne, case si une tâche y est placée, et fusion
  des jours décalés avec leur weekday (jour de fusion à la place de la table d'équivalence), le 08/12/2026,
  branche `feat/shifted-weeks`.
- « Voir autour » (étape 2 de la spec) : parents en fil d'Ariane et frères voisins, repliés avec compteur, dépliage
  animé, puce repliée cible de dépôt (abandonné le 10/12/2026), le 09/12/2026, branche `feat/line-view-around`.
- Case du créneau filtré « Sans heure » / « Sans jour » au-dessus des cases, repliable, en fil d'Ariane après la
  puce du créneau filtré avec « Voir autour » ; puces sans dépôt, le 10/12/2026, branche
  `feat/line-view-filtered-slot-tasks`.
- Filtre à plusieurs créneaux : message « un seul créneau » au lieu du premier créneau seul, le 13/12/2026, branche
  `feat/line-view-single-slot`.
- Étape 3 de la spec, aucun filtre créneau : aperçu grisé de la vue « filtre today, niveau jour, fusion, Voir autour »,
  parents et voisins dépliés (puces neutres), sans tâche, dates réelles, message par-dessus au centre ; Niveau et Fusion
  today grisés sans filtre, le 13/12/2026, branche `feat/line-view-no-filter`.
- Zone « Autres créneaux » nommée par une puce « Autres créneaux · n » avec info-bulle, toujours affichée (vue simple,
  « Voir autour », aperçu sans filtre), le 13/12/2026, branche `feat/line-view-others-label`.
- Zone « Autres créneaux » propagée aux vues arbre et liste, mêmes règles, calcul commun (`layoutOthers`) ; FIX tâches
  sans créneau absentes de la zone (filtre par expression), le 13/12/2026, branche `feat/views-others-zone`.
- Style de `LineFilteredSlot` (fond recopié de `Slot`) : point abandonné le 13/12/2026, le découpage de `Slot` qu'il
  demandait (titre, date, icône imprécise, sélection propres à la case) coûtait trop pour un rendu identique ; écart
  gardé et commenté dans le code, à harmoniser si `Slot` est découpé pour une autre raison.
- Icône « imprécise » calculée au placement (`impreciseTasksAt`, à partir de `postedByPath`) au lieu de `isSlotEqual`
  dans `sorted-task-list.jsx` ; FIX tâche today fusionnée et tâche désactivée sans icône, le 13/12/2026, branche
  `feat/imprecise-icon-posted`.
