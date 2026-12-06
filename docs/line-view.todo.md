# Vue ligne — points reportés

Points identifiés pendant l'idéation et le mock (`src/components/_stories_/test-line-view.jsx`,
`#/test/lineview`), à traiter plus tard.

## Largeur de la grille

- **Constat** (mock, niveau Day, fenêtre de 1280 px) : la grille déborde à droite et la colonne
  vendredi est coupée.
- **Cause** : `DashedTable` répartit les colonnes en parts égales (`1fr`), mais les cartes de tâche
  (`TaskInSlot` dans `Slot`) ont une largeur minimale. Cinq colonnes ne tiennent donc pas.
- **À vérifier** : la vue tree a sans doute la même limite dès qu'elle affiche cinq colonnes. Regarder
  comment elle se comporte dans l'app avant de choisir une solution commune.
- **À décider** : la solution (défilement horizontal, cartes compactes, largeur minimale par colonne…).

## Fallback : tâche sans créneau de placement

- **Constat** : la vue n'affiche que les créneaux du niveau et des familles choisis. Une tâche dont
  aucun créneau n'est affiché n'est donc visible nulle part. Exemple : avec la seule famille
  `rollingDays`, une tâche posée sur `lundi` ne s'affiche pas.
- **Besoin** : une zone qui reçoit ces tâches.
- **À décider** : la place de cette zone, son libellé, et quelles tâches y vont exactement.

## Semaines au-delà de `following_week`

- **Constat** : le niveau semaine n'affiche que les trois identifiants existants (`this_week`,
  `next_week`, `following_week`). Les semaines suivantes d'un mois (« following + 1 ») n'ont pas
  d'identifiant.
- **À étudier** : comment les représenter (nouvel identifiant, `this_week + n`, famille « semaine N du
  mois » prévue dans `docs/slot-model-spec.md`).

## Filtre à créneaux de niveaux différents

- **Constat** : l'étape 1 suppose que les créneaux d'un filtre multiple sont tous du même niveau.
- **À étudier** : le niveau à retenir et les créneaux à afficher quand ce n'est pas le cas.

## Week-end

- **Constat** : quand today tombe un samedi ou un dimanche, il n'a pas d'équivalent dans lundi…vendredi.
- **Piste retenue** : les tâches du week-end remontent par bubbling (vers `this_week`).
- **À étudier** : ce qui s'affiche au niveau Day avec la famille `rollingDays`, ce que devient la
  fusion, et le lien avec le fallback.
