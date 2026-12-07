# Vue ligne — points reportés

Points identifiés pendant l'idéation, le mock (`src/components/_stories_/test-line-view.jsx`,
`#/test/lineview`), le développement et l'usage de l'app, à traiter plus tard.

> Deux numérotations coexistent : les **étapes du plan** de développement de l'étape 1 de la spec (1 à 5),
> et les **étapes de la spec** (1 = cas filtré, 2 = voir au-dessus, 3 = aucun filtre).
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
- **Spec** : mettre à jour `docs/line-view-spec.md` avec les décisions prises pendant le développement
  (menu Familles grisé aussi sans filtre créneau, colonnes vides retirées avec une seule famille, message
  « Aucun créneau à afficher pour les familles cochées », filtre sur un jour glissant, info-bulles des menus
  ouvertes au seul survol).
- **Changelog** : compléter `src/components/changelog.jsx`.
- **E2E** : lancer la suite Playwright complète (base dev) et en rapporter le résultat ; ajouter des tests
  E2E de la vue ligne si besoin.
- **Mock** : décider de garder ou de supprimer `test-line-view.jsx`, remplacé par la vraie vue.
- **Vérification visuelle un jour de semaine** : la ligne `rollingDays` et la disposition fusionnée
  (today à la place de mercredi) ne sont vérifiées que par les tests ; le week-end, today n'a pas de colonne
  (cf. « Week-end »).

## Étapes suivantes de la spec

- **Étape 2 — voir au-dessus** : afficher les tâches posées sur un créneau parent du filtre (par exemple
  une tâche posée sur `this_week` quand le filtre est `mercredi`). Aujourd'hui elles ne sont visibles nulle
  part. Piste : le fallback (cf. « Fallback »).
- **Étape 3 — aucun filtre créneau** : définir ce que montre la vue ligne sans filtre. Aujourd'hui elle
  affiche « Choisir un créneau à filtrer pour afficher la vue ligne. »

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

## Fallback : tâche sans case affichée

- **Constat** : la vue n'affiche que les créneaux du niveau et des familles choisis, dans le créneau filtré.
  Une tâche dont aucune case n'est affichée n'est visible nulle part :
  - tâche d'une famille non cochée (avec la seule famille `rollingDays`, une tâche posée sur `lundi`) ;
  - tâche imprécise posée sur un créneau parent du filtre (étape 2 de la spec) : le fallback pourrait aussi
    gérer ce cas *(retour à l'usage)*.
- **Besoin** : une zone qui reçoit ces tâches.
- **À décider** : la place de cette zone, son libellé, et quelles tâches y vont exactement.

## Semaines au-delà de `following_week`

- **Constat** : le niveau semaine n'affiche que les trois identifiants existants (`this_week`,
  `next_week`, `following_week`). Les semaines suivantes d'un mois (« following + 1 ») n'ont pas
  d'identifiant.
- **À étudier** : comment les représenter (nouvel identifiant, `this_week + n`, famille « semaine N du
  mois » prévue dans `docs/slot-model-spec.md`).

## Week-end

- **Constat** : quand today tombe un samedi ou un dimanche, il n'a pas d'équivalent dans lundi…vendredi.
- **Piste retenue** : les tâches du week-end remontent par bubbling (vers `this_week`).
- **À étudier** : ce qui s'affiche au niveau Day avec la famille `rollingDays`, ce que devient la
  fusion, et le lien avec le fallback.

## Autre retour à l'usage

- Commentaire de la page Notion : « Avoir today, tomorrow et les tâches de la semaine sans jour. Une vue
  vers le bas et une autre vers le haut est bizarre. »
