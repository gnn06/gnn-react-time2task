# Vue ligne — points reportés

Points identifiés pendant l'idéation, le mock (supprimé le 11/12/2026), le développement et l'usage de l'app, à
traiter plus tard.

> Deux numérotations coexistent : les **étapes du plan** de développement de l'étape 1 de la spec (1 à 5),
> et les **étapes de la spec** (1 = cas filtré, 2 = voir autour, 3 = aucun filtre).
>
> *(retour à l'usage)* : point issu de la page Notion « Retravailler les vues » (backlog « évolutions »,
> 07/12/2026), dont le contenu a été reporté ici puis vidé.

## Étape 5 du plan (reste à faire pour clore l'étape 1 de la spec)

Étapes 1 à 4 du plan faites (vue branchée, niveau affiché, familles, fusion + barre de contrôles).

- **Filtres à plusieurs créneaux** :
  - **cases** : afficher l'union des cases de chaque créneau filtré, dans l'ordre chronologique, en supposant
    qu'ils sont tous du même niveau. Aujourd'hui seul le premier créneau est pris (`lineCells`, commentaire
    TEMPORAIRE dans `src/data/line-view.ts`). Le cas de créneaux de niveaux différents reste à étudier ensuite :
    quel niveau retenir, quelles cases afficher ;
  - **Voir autour** : désactiver l'option, ou prendre parents et voisins de chaque créneau. En attendant,
    l'interrupteur est grisé.

## Étapes suivantes de la spec

- **Case du créneau filtré** (« Sans heure », « Sans jour ») : implémentée (branche
  `feat/line-view-filtered-slot-tasks`). Reste :
  - **style** : `LineFilteredSlot` reprend le fond de `Slot` au lieu d'ajouter à `Slot` des options (pas de dépôt,
    pas de bouton cible) ; écart commenté, à harmoniser si `Slot` est découpé (titre, liste, zone de dépôt) ;
  - **icône « imprécise » des vues arbre et liste** : le placement calcule maintenant les tâches posées exactement
    sur chaque case (`postedByPath`, `src/data/view-placement.ts`) ; ce calcul pourrait remplacer celui fait dans le
    composant (`isSlotEqual` dans `sorted-task-list.jsx`, sans fusion today).
- **Étape 3 — aucun filtre créneau** : définir ce que montre la vue ligne sans filtre. Aujourd'hui elle
  affiche « Choisir un créneau à filtrer pour afficher la vue ligne. »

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
  - **À faire** : coder la liste à choix unique (`families-select.jsx` ; la conf `families` ne change pas).
  - *Proposition du 12/12/2026 (retour à l'usage, pas encore une spec)* : le menu Familles choisit une **mise en
    page**, pas des tâches à masquer. Pour distinguer les deux familles, on passera par un code couleur ou par un
    filtre de tâches, pas par le choix d'une famille.
    - **Règle** : avec la fusion, Familles est bloqué sur « Toutes » (grisé, info-bulle qui dit pourquoi). Sans la
      fusion, on garde les trois choix là où il y a deux familles (filtre `this_week` niveau Jour, filtre `today`
      niveaux Jour et Heure). Aux niveaux semaine et mois, rien ne change (déjà grisé).
    - Conf enregistrée (`families`) : ramenée à « Toutes » **à l'affichage**, sans réécriture, comme le niveau
      (`levelMaxIncluded`) ; couper la fusion retrouve le choix d'avant. *À confirmer.*
    - Code couleur : utile surtout avec la fusion (la case `today/mercredi` mélange les deux familles) ; la forme
      d'origine de chaque alternative est déjà connue (`displayedAlternatives`). Piste, forme à choisir (couleur de
      carte, pastille, libellé du créneau d'origine).
    - **⚠ Point principal à vérifier à l'usage** : cette règle **supprime la vue `rollingDays` seule avec fusion**
      (filtre `this_week`, niveau Jour : reste de la semaine, today → vendredi, avec « Autres créneaux » comme zone
      de retard), seul usage sans équivalent. Avant de coder la règle, confirmer à l'usage que cette vue ne manque
      pas ; sinon, prévoir de la retrouver autrement (filtre de tâches « pas encore passé »…).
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
  ne peut le contenir ; il n'apparaîtra qu'avec l'étape 3 de la spec (aucun filtre).

## Week-end

- **Constat** : quand today tombe un samedi ou un dimanche, il n'a pas d'équivalent dans lundi…vendredi.
- **Piste retenue** : les tâches du week-end remontent par bubbling (vers `this_week`).
- **À étudier** : ce qui s'affiche au niveau Day avec la famille `rollingDays`, ce que devient la
  fusion, et le lien avec le fallback.

# todo

- propager le fallback aux deux autres vues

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
