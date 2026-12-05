# Fusion today — fonctionnement technique

Documentation de l'implémentation. Les règles fonctionnelles font foi dans `docs/slot-view-spec.md`
(section *Fusion today*) ; ce document décrit **comment** le code les réalise.

## rappel Objectif

On traite today et son weekday associé comme le même slot.
Ainsi,
- Ne plus avoir à choisir les deux slots au filtrage. On choisit l’un et ça matche les deux.
- Voir les tâches deux deux types ensemble, alléger la ui et surtout pouvoir les trier à la journee.

## En une phrase

Un booléen de la conf de vue (`mergeToday`) décide si une **table d'équivalence**
(`{ today: 'mercredi', tomorrow: 'jeudi' }`) est calculée ; cette table est passée, en argument
facultatif, à toutes les **comparaisons de créneaux** qui servent au filtre et à l'affichage.
Les comparaisons normalisent les deux créneaux avec la table avant de les comparer. Rien n'est
réécrit ni stocké : sans table (ou table vide), tout se comporte comme avant l'évolution.

## Vue d'ensemble

```mermaid
flowchart TB
    subgraph UI["UI"]
        switch["slot-panel.jsx<br/>(Switch « Fusion today »)"]
    end

    subgraph Store["Store"]
        store["state.tasks.slotViewFilterConf.mergeToday<br/>(persisté, clé user_confs « slotviewconf »)"]
    end

    subgraph Hook["Hook"]
        hook["useDayEquivalence()<br/>(mergeToday ? getDayEquivalence(snapDates) : {})"]
    end

    subgraph Composants["Composants"]
        filtre["task-container / useTodoAction<br/>filterSlotExpr → makeFilterCombine<br/>(filtre)"]
        aussi["task-in-slot<br/>taskSlotsOutsideFilter<br/>(« aussi sur »)"]
        cases["slotview → SlotViewList / SlotViewTree<br/>normalizeTasks, buildListGrid / buildTreeGrid, placeTasks<br/>(cases retirées, placement)"]
        slot["slot<br/>fusedDayLabel<br/>(titre)"]
        picker["slot-picker<br/>slotViewPicker, fusedDayLabel, isSlotEqual<br/>(sélecteur du filtre)"]
    end

    subgraph Data["Data"]
        compare["isSlotEqualOrInclude / isSlotEqual<br/>(slot-expr.js)<br/>parseNormalized (view-tasks.ts)"]
        normalise["branchApplyDayEquivalence(branch, table)<br/>(slot-branch.js, normalisation)"]
    end

    switch -->|"setSlotViewFilterConfMergeToday + saveUserConfThunk"| store
    store --> hook
    hook --> filtre & aussi & cases & slot & picker
    filtre & aussi & cases & slot & picker --> compare
    compare --> normalise
```

La suite part du booléen et remonte jusqu'à l'interface.

---

## 1. Le booléen `mergeToday`

**Où** : champ de la conf de vue `state.tasks.slotViewFilterConf` (même objet que `view`,
`levelMaxIncluded`, `collapse`…).

| Élément | Fichier | Rôle |
| --- | --- | --- |
| `DEFAULT_CONF.mergeToday = true` | `src/data/slot-view.ts` | valeur par défaut (fusion activée) ; type `mergeToday?: boolean` dans `SlotViewConf` |
| `setSlotViewFilterConfMergeToday({ mergeToday })` | `src/features/taskSlice.js` | action qui ne change que ce champ |
| `saveUserConfThunk()` | `src/features/userConfThunk.js` | persiste toute la conf de vue (table `user_confs`, clé `slotviewconf`) |
| `restoreViewConfThunk(value)` | `src/features/userConfThunk.js` | restaure la conf : `{ ...DEFAULT_CONF, ...saved }`, puis un `mergeToday` non booléen est remplacé par la valeur par défaut |

Conséquences de la restauration :

- une conf enregistrée avant l'évolution (sans `mergeToday`) restaure la **fusion activée** ;
- tout autre champ absent d'une conf ancienne est lui aussi complété par `DEFAULT_CONF` ;
- un `false` enregistré est conservé.

Le booléen est lu à deux endroits : le hook `useDayEquivalence` (§ 3), seul à s'en servir pour
calculer la fusion, et l'interrupteur de `slot-panel.jsx`, qui l'affiche
(`checked={conf.mergeToday === true}`).

## 2. La table d'équivalence — `getDayEquivalence(snapDates)`

**Fichier** : `src/data/slot-date.js`.

Calcule `{ today: <weekday>, tomorrow: <weekday> }` à partir des **dates stockées** (table
`SnapDates` : `today` et `this_week`), jamais de l'horloge :

1. `offset = today − lundi de this_week` (en jours) ;
2. `offset` hors de `0..6` (dates incohérentes, `today` hors de la semaine) → table vide ;
3. `today` n'a une entrée que si `offset ≤ 4` (lundi..vendredi) ;
4. `tomorrow` n'a une entrée que si `offset + 1 ≤ 4`.

| `today` stocké | Table |
| --- | --- |
| lundi..jeudi | `{ today: 'mercredi', tomorrow: 'jeudi' }` (exemple pour mercredi) |
| vendredi | `{ today: 'vendredi' }` |
| samedi, dimanche | `{}` |
| hors de `this_week` | `{}` |
| `snapDates` non chargées | `{}` |

**Table vide = pas de fusion.** C'est la propriété centrale du design : chaque consommateur
reçoit la table telle quelle, et une table vide le ramène au comportement des familles séparées.
En dehors du hook, aucun code ne décide de la fusion à partir de `mergeToday` (l'interrupteur
ne fait que l'afficher).

## 3. Le hook — `useDayEquivalence()`

**Fichier** : `src/hooks/useDayEquivalence.js`.

```js
const mergeToday = useSelector(state => state.tasks.slotViewFilterConf?.mergeToday === true);
return useMemo(() => (mergeToday ? getDayEquivalence(snapDates) : {}), [snapDates, mergeToday]);
```

- Lecture stricte (`=== true`) : la valeur est déjà normalisée à la restauration.
- `useMemo` : même référence de table tant que `snapDates` et le réglage ne changent pas
  (évite des recalculs en cascade dans les vues).
- Point d'entrée **unique** : le filtre et l'affichage reçoivent la même table, ce qui garantit
  la vérité unique (une case ne peut pas montrer une tâche que le filtre écarterait).

## 4. La normalisation — `branchApplyDayEquivalence(branch, table)`

**Fichier** : `src/data/slot-branch.js`.

Prend un arbre de créneau **complété** (`branchComplete(parser.parse(expr))`) et remplace en
mémoire chaque id présent comme clé de la table par sa valeur :

- `today` → `mercredi`, `tomorrow` → `jeudi` ; les chemins complétés (`this_month this_week today`)
  deviennent donc `this_month this_week mercredi`, ce qui limite l'équivalence à la **semaine
  courante** (un `next_week mercredi` ne correspond jamais à `today`) ;
- parcourt récursivement les branches multiples (`today vendredi`) et les sous-niveaux
  (`today matin` → `mercredi matin`) ;
- **ne remplace pas un id décalé** (`tomorrow + 1` : premier élément avec `shift > 0`) ;
- conserve drapeaux et répétitions ;
- table absente ou vide → renvoie la branche inchangée (non-régression par construction).

Le sens est « jour roulant → weekday ». Comme les **deux** opérandes sont normalisés, le résultat
d'une comparaison est symétrique : tâche `today` / filtre `mercredi` et l'inverse.

## 5. Les comparaisons de créneaux

**Fichier** : `src/data/slot-expr.js`. Chaque fonction reçoit la table en dernier argument
positionnel facultatif et normalise ses deux opérandes avant d'appeler les fonctions de branche
existantes (inchangées) :

| Fonction | Signature | Usage |
| --- | --- | --- |
| `isSlotEqualOrInclude` | `(slotExpr, otherSlotExpr, withRepeat = false, dayEquivalence)` | filtre créneau |
| `isSlotEqual` | `(slotExpr, otherSlotExpr, withRepeat = false, dayEquivalence)` | égalité stricte |
| `isSlotNested` | `(slotExpr, otherSlotExpr, dayEquivalence)` | égal, contenu ou contenant |

Les vues n'appellent pas ces fonctions : elles normalisent une fois chaque tâche et chaque case
(`parseNormalized`, `src/data/view-tasks.ts`) puis comparent les branches (§ 7-8).

Ne reçoivent **jamais** la table : le tri (`taskCompare`), le sélecteur d'affectation, la barre de
recherche (`makeFilterExpr`). L'affectation manipule toujours les créneaux réels.

> Lisibilité : la table s'ajoute après le booléen `withRepeat` (`isSlotEqualOrInclude(a, b, false, eq)`).
> Le regroupement en objet d'options est reporté (cf. « À trancher plus tard »).

## 6. Le filtre créneau

| Fonction | Fichier | Rôle |
| --- | --- | --- |
| `makeFilterCombine(filter, dayEquivalence)` | `src/data/filter-engine.js` | prédicat du créneau filtré : `isSlotEqualOrInclude(task.slotExpr, slot, false, dayEquivalence)` |
| `filterSlotExpr(tasks, filter, dayEquivalence)` | `src/data/task.js` | applique le filtre combiné |

Appelants (tous via `useDayEquivalence()`) :

- `src/components/task-container.jsx` : ensemble filtré affiché par les deux panneaux ;
- `src/hooks/useTodoAction.js` : l'action « Todo » agit sur ce que voit l'utilisateur.

Le filtre créneau porte sur un créneau par clic simple, deux au plus par Ctrl+clic
(`toggleFilterSlot` dans `taskSlice.js` ; l'icône cible d'une case pose toujours un seul créneau,
`setFilterSlot`). Avec la fusion, filtrer `today` ou `mercredi` donne le même ensemble. Le chemin enregistré est celui qui a été choisi ; or, sous fusion, le sélecteur
ne propose plus que le jour roulant (§ 10) : c'est donc `today`/`tomorrow` qui est enregistré, et le
filtre persisté suit le jour courant. Seule l'icône cible d'une case de l'arbre pose encore le
weekday (`this_month this_week mercredi`), avec le même résultat de filtrage.

## 7. Normalisation des tâches pour les vues — étape A

**Fichier** : `src/data/view-tasks.ts` (pipeline des vues : `docs/vue-refactor.md`).

- `parseNormalized(slotExpr, dayEquivalence)` : parse, complète et applique la table, une fois.
- `displayedAlternatives(slotExpr, dayEquivalence)` : créneaux où la tâche s'affiche (sans les
  désactivés tant qu'il en reste un actif), chacun sous sa forme d'origine et sous sa forme fusionnée.
- `normalizeTasks(tasks, { dayEquivalence, filterSlots })` : réduit chaque tâche à ses alternatives
  fusionnées ; sous filtre créneau, une tâche multiple ne garde que les alternatives liées au filtre
  (`keepAlternativesOnFilter` : égales, contenues ou contenantes, comparées après fusion). Sans la
  table, une tâche `today vendredi` filtrée sur `mercredi` passerait le filtre mais ne serait placée
  nulle part.
- `taskSlotsOutsideFilter(task, filterSlots, dayEquivalence)` (`src/data/task.js`) : créneaux de
  l'icône « aussi sur », calculés à partir de `displayedAlternatives` (comparaison sur la forme
  fusionnée, libellé d'origine) ; avec la table, `today` n'y figure pas quand le filtre est
  `mercredi`. Appelé par `src/components/task-in-slot.jsx`.

## 8. Le placement — étape C, `placeTasks(grid, tasks, dayEquivalence)`

**Fichier** : `src/data/view-placement.ts`, commun aux deux vues.

Chaque alternative (déjà fusionnée) descend dans la grille jusqu'aux cases les plus profondes qui la
contiennent : c'est le **bubbling**. Les chemins des cases sont normalisés avec la **même table**
(`parseNormalized`), si bien qu'une alternative `today` (devenue `this_month this_week mercredi`)
est captée par la case `mercredi` de l'arbre ou par la case `today` de la liste, et ne remonte pas
dans `this_week`. Une tâche décalée (`tomorrow + 1`) n'a pas d'équivalent : elle remonte à
`this_week` quand sa case disparaît (comportement accepté).

Le résultat (`tasksByPath`) sert au rendu des cases et à la visibilité des lignes facultatives
(`hasTasks`, étape D).

## 9. Les cases retirées par vue — étape B

### `daySlotIdsHiddenByFusion(dayEquivalence, keptFamily)`

**Fichier** : `src/data/slot-view.ts`. Renvoie les ids des cases jour à retirer :

- `keptFamily = 'rollingDays'` → valeurs de la table (`['mercredi', 'jeudi']`) ;
- `keptFamily = 'weekDays'` → clés de la table (`['today', 'tomorrow']`) ;
- table vide → `[]`.

Chaque vue garde, **en dur**, sa famille principale ; le paramètre est prêt pour un éventuel
choix par vue (reporté, utilité à confirmer).

### Vue liste — `buildListGrid(conf, currentWeekday, dayEquivalence)`

**Fichier** : `src/data/list-view.ts`. `currentWeekDays` ne crée pas les cases weekday renvoyées
pour `'rollingDays'`. Avec `today` mercredi : pas de case `mercredi` (Present) ni `jeudi` (Future).
La mise en page (`layoutList`) en déduit, sans code spécifique à la fusion :

- la ligne `weekDays` n'apparaît que si un jour Past/Future restant porte une tâche ;
- la ligne `weekHours`, déduite du seul Present, disparaît ; `mercredi matin` va dans `today matin`.

### Vue arbre — `buildTreeGrid(conf, dayEquivalence)`

**Fichier** : `src/data/tree-view.ts`. `addRollingDays` n'ajoute sous `this_week` (dépliée) que les
jours roulants non retirés (`'weekDays'`). Les cinq colonnes weekday existent toujours. La mise en
page (`layoutTree`) n'affiche la ligne `rollingDays` (et ses lignes heure) que si une de ses cases
porte une tâche : en pratique pour un jour sans équivalent (week-end, `tomorrow` un vendredi).

### Titre — `fusedDayLabel(slot, dayEquivalence)`

Renvoie `today/mercredi` pour la case `today` (liste) **et** pour la case
`this_month this_week mercredi` (arbre) ; `null` pour toute autre case (heure, autre semaine,
jour non couvert, table vide).

## 10. Les composants

| Composant | Fichier | Ce qu'il fait de la table |
| --- | --- | --- |
| `SlotPanel` | `src/components/slot-panel.jsx` | interrupteur `Switch` (`aria-label` `merge-today-switch`) : `setSlotViewFilterConfMergeToday` puis `saveUserConfThunk` |
| `TaskContainer` | `src/components/task-container.jsx` | filtre l'ensemble des tâches (`filterSlotExpr`) |
| `SlotView` | `src/components/slotview.jsx` | lit la table et la passe en prop `dayEquivalence` à `SlotViewList` / `SlotViewTree` |
| `SlotViewList` | `src/components/slotviewlist.jsx` | pipeline `normalizeTasks` → `buildListGrid` → `placeTasks` → `layoutList` |
| `SlotViewTree` | `src/components/slotviewtree.jsx` | pipeline `normalizeTasks` → `buildTreeGrid` → `placeTasks` → `layoutTree` |
| `Slot` | `src/components/slot.jsx` | reçoit ses tâches déjà placées (`placedTasks`) ; lit la table par le hook pour le seul titre (`fusedDayLabel`) |
| `SlotTitle` | `src/components/slot-title.jsx` | prop `label` : remplace l'id affiché |
| `TaskInSlot` | `src/components/task-in-slot.jsx` | icône « aussi sur » (`taskSlotsOutsideFilter`) |

Deux accès à la même table coexistent : le hook (dans `Slot`, `TaskInSlot`, `SlotPicker`,
`SlotView`, `TaskContainer` et `useTodoAction`) et la prop `dayEquivalence` (pipeline des vues,
cartes du sélecteur). Ils lisent la même source et donnent la même table.

`SlotPicker` (sélecteur du filtre) lit la table par le hook et la passe en prop jusqu'aux cartes
(`SlotPickerNode` → `SlotPickerCard`) :

- `slotViewPicker(DEFAULT_CONF, dayEquivalence)` remplace dans `this_week` chaque weekday couvert
  par le jour roulant équivalent, à sa place (`placeRollingDaysAtWeekday` : `lundi`, `mardi`, `today`,
  `tomorrow`, `vendredi` ; un jour roulant sans équivalent, `tomorrow` un vendredi, va en fin de
  semaine). Seules les cartes `today`/`tomorrow` existent pour ces jours, si bien que le filtre
  enregistré est toujours le jour roulant (il suit le jour courant d'une session à l'autre) ;
- `SlotPickerCard` intitule ces cartes « today/mercredi » (`fusedDayLabel`) et met en évidence la
  carte `today` quand le filtre enregistré est le weekday équivalent (`isSlotEqual` avec la table :
  ancien filtre, ou icône cible d'une case de l'arbre).

Non concerné : `SlotSelectDialog` (affectation) affiche toujours les créneaux réels.

## 11. Cas limites

| Cas | Table | Comportement |
| --- | --- | --- |
| Fusion désactivée | `{}` | familles séparées (comportement d'avant l'évolution) |
| `today` samedi / dimanche | `{}` | pas de fusion |
| `today` vendredi | `{ today: 'vendredi' }` | seul `today` fusionné ; `tomorrow` (samedi) garde sa case (colonne overflow en arbre) |
| Dates incohérentes / non chargées | `{}` | pas de fusion |
| `tomorrow + 1` | — | jamais normalisé ; remonte à `this_week` si sa case disparaît |
| `next_week mercredi` | — | jamais équivalent à `today` (chemin hors semaine courante) |
| `this_week` replié ou jour retiré dans la conf | — | les tâches fusionnées remontent comme les autres |
| Répétition `every N this_week mercredi` | — | correspond à `today` comme à `mercredi` |

## 12. Tests

| Sujet | Fichier |
| --- | --- |
| Table d'équivalence | `src/data/slot-date.test.js` |
| Normalisation | `src/data/slot-branch-day-equivalence.test.js` |
| Comparaisons | `src/data/slot-expr.test.js` |
| Filtre, « aussi sur » | `src/data/filter-engine.test.js`, `src/data/task.test.js` |
| Normalisation des tâches, placement | `src/data/view-tasks.test.js`, `src/data/view-placement.test.js` |
| Grilles et mises en page | `src/data/list-view.test.js`, `src/data/tree-view.test.js` |
| `daySlotIdsHiddenByFusion`, titre, `DEFAULT_CONF` | `src/data/slot-view.test.js` |
| Restauration, action | `src/features/userConfThunk.test.js`, `src/features/taskSlice.test.js` |
| Hook | `src/hooks/useDayEquivalence.test.jsx` |
| Composants | `slot.test.jsx`, `slotviewlist.test.jsx`, `slotviewtree.test.jsx`, `slotviewlist.placement.test.jsx`, `slotviewtree.placement.test.jsx`, `slot-panel.test.jsx`, `slot-picker-card.test.jsx` |
| E2E (fusion nominale, sélecteur fusionné, scénario désactivé) | `teste2e/10-sections-jour.pw.test.ts`, `teste2e/features/10-sections-jour.feature` |
| E2E filtrage (today stocké un mercredi, fusion active, sélecteur fusionné) | `teste2e/08-filtrage.pw.test.ts`, `teste2e/features/08-filtrage.feature` |
