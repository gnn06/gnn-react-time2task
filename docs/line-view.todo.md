# Vue ligne — points reportés

Points identifiés pendant l'idéation, le mock (`src/components/_stories_/test-line-view.jsx`,
`#/test/lineview`), le développement et l'usage de l'app, à traiter plus tard.

> Deux numérotations coexistent : les **étapes du plan** de développement de l'étape 1 de la spec (1 à 5),
> et les **étapes de la spec** (1 = cas filtré, 2 = voir autour, 3 = aucun filtre).
>
> *(retour à l'usage)* : point issu de la page Notion « Retravailler les vues » (backlog « évolutions »,
> 07/12/2026), dont le contenu a été reporté ici puis vidé.

## Étape 5 du plan (reste à faire pour clore l'étape 1 de la spec)

Étapes 1 à 4 du plan faites (vue branchée, niveau affiché, familles, fusion + barre de contrôles).

- **Filtre à plusieurs créneaux** : afficher l'union des cases de chaque créneau filtré, dans l'ordre
  chronologique, en supposant qu'ils sont tous du même niveau. Aujourd'hui seul le premier créneau est pris
  (`lineCells`, commentaire TEMPORAIRE dans `src/data/line-view.ts`). Le cas de créneaux de niveaux
  différents reste à étudier ensuite : quel niveau retenir, quelles cases afficher.
- **Couverture des tests** : vérifier qu'elle correspond à la spec (cas nominaux et cas limites).
- **Changelog** : entrée du 08/12/2026 rédigée (vue ligne, Familles, Autres créneaux, créneaux décalés) ; à
  compléter avec le filtre à plusieurs créneaux.
- **E2E** : lancer la suite Playwright complète (base dev) et en rapporter le résultat ; ajouter des tests
  E2E de la vue ligne si besoin.
- **Mock** : décider de garder ou de supprimer `test-line-view.jsx`, remplacé par la vraie vue.
- **Vérification visuelle un jour de semaine** : la ligne `rollingDays` et la disposition fusionnée
  (today à la place de mercredi) ne sont vérifiées que par les tests ; le week-end, today n'a pas de colonne
  (cf. « Week-end »).

## Étapes suivantes de la spec

- **Étape 2 — voir autour** : spécifiée et implémentée (`docs/line-view-spec.md`, section « Voir autour » ;
  branche `feat/line-view-around`). Reste :
  - **Validation visuelle** en local, puis fusion dans develop. La branche `feat/line-view-filtered-slot-tasks`
    (case du créneau filtré) part de `feat/line-view-around` et la contient : une seule fusion en squash suffit ;
  - **icône cible de la puce du créneau filtré** : gardée quand le dépôt a été retiré des puces (10/12/2026) ; à
    confirmer ou à retirer ;
  - **sans fusion, avec les deux familles** : lignes des familles empilées dans la cellule du créneau filtré,
    couvert par les tests mais pas encore vu à l'écran ;
  - **dépôt sur une case dépliée** : il **ajoute** le créneau à la tâche. Un vrai déplacement (retirer l'ancien
    créneau) serait un changement général du glisser-déposer (`docs/drag-and-drop-spec.md`). Les puces ne sont plus
    des cibles de dépôt (10/12/2026) ;
  - **largeur des puces repliées** : estimée d'après le libellé (longueur × 8 + 70 px), pour que l'animation
    fonctionne ; à remplacer par une mesure si le rendu dérive (libellés longs, autre police) ;
  - **mock** `test-line-view-around.jsx` : le garder ou le supprimer, maintenant que la vraie vue existe.
- **Voir autour avec un filtre à plusieurs créneaux** : à décider avec le traitement du filtre multiple
  (désactiver l'option, ou prendre parents et voisins de chaque créneau). En attendant, l'interrupteur est grisé.
- **Case du créneau filtré** (« Sans heure », « Sans jour ») : implémentée (branche
  `feat/line-view-filtered-slot-tasks`). Reste :
  - **style** : `LineFilteredSlot` reprend le fond de `Slot` au lieu d'ajouter à `Slot` des options (pas de dépôt,
    pas de bouton cible) ; écart commenté, à harmoniser si `Slot` est découpé (titre, liste, zone de dépôt) ;
  - **icône « imprécise » des vues arbre et liste** : le placement calcule maintenant les tâches posées exactement
    sur chaque case (`postedByPath`, `src/data/view-placement.ts`) ; ce calcul pourrait remplacer celui fait dans le
    composant (`isSlotEqual` dans `sorted-task-list.jsx`, sans fusion today).
- **Étape 3 — aucun filtre créneau** : définir ce que montre la vue ligne sans filtre. Aujourd'hui elle
  affiche « Choisir un créneau à filtrer pour afficher la vue ligne. »

## Cas d'usage (`docs/line-view-usecase.md`)

- **Revue en fin de journée** : implémenter le filtre à plusieurs créneaux (`today` + `tomorrow`), ou considérer
  que « Voir autour » sur `today` suffit (`tomorrow` y est un voisin, replié).
- **Constats** : section laissée « à définir ».

## Tests E2E (au-delà de la vue ligne)

- **Test instable** `06-action-todo` (« confirmation de l'action Todo passe les tâches à "A faire" ») : échec
  ponctuel le 10/12/2026 pendant la suite complète (statut lu « en cours » au lieu de « A faire »), passe relancé
  seul. À regarder si l'échec revient.
- **Durée de la suite** (environ 7 min, 6 s par test, exécution séquentielle) : relever la durée de chaque test,
  créer les tâches par l'API plutôt que par l'interface quand ce n'est pas l'objet du test, éviter la recompilation
  de l'app quand elle n'a pas changé. En attendant, E2E ciblés pendant les itérations (CLAUDE.md).

## Menus Niveau et Familles

- **Utilité du niveau** *(retour à l'usage)* : le choix du niveau n'est vraiment utile que pour les jours.
- **Familles au niveau heure** *(retour à l'usage)* : proposer les familles de jour quand on affiche les
  créneaux heure est-il pertinent ? (Aujourd'hui, au niveau heure, elles choisissent les jours parents des
  heures affichées.)
- **Harmoniser l'interface** des deux menus *(retour à l'usage)*.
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
