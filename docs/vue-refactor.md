# Architecture des vues — pipeline de calcul

> Statut : **vues tree et list migrées** (04/12/2026 et 05/12/2026). L'ancien calcul par case est supprimé.
> Les règles métier (placement, repli, fusion, filtre créneau) sont dans `docs/slot-view-spec.md`, qui fait foi ;
> cette note décrit où et comment le code les applique.

## Constat

Les évolutions empilées ont produit de nombreuses fonctions unitaires qui corrigent le résultat des précédentes.
Une structure d'objets intermédiaires, construite avant certains traitements, simplifierait les logiques.

## Diagnostic (avant refactor) : la vue tree était construite par couches de corrections

> Section conservée pour mémoire : elle décrit le code remplacé et justifie le découpage ci-dessous.

### 1. L'arbre est fabriqué, puis retouché quatre fois

`slotViewTreeSelection` (`src/data/slot-view.ts`) :

- `slotViewFilter` crée la grille théorique (conf, collapse, remove) ;
- `slotViewAdd` ajoute les cases des tâches, mais les chemins ont d'abord été coupés deux fois dans le
  composant : `truncatePathAtAnchorDay`, puis `slice(maxLevel)` ;
- `injectRollingUnderCurrentWeek` ajoute today/tomorrow, sauf ceux que la fusion masque ;
- `stripInnerAtMaxLevel` recoupe l'arbre parce que l'injection a dépassé `levelMax`.

Chaque étape défait en partie la précédente.

### 2. La forme de l'arbre sert aussi à placer les tâches, sans que ce soit dit

Le bubbling (`findTaskBySlotExpr`, `src/data/task.js`) se résume à « je prends les tâches incluses dans mon
chemin, moins celles qu'un de mes `inner` prend ». Pour savoir où une tâche s'affiche, il faut donc modifier
l'arbre. D'où des astuces comme :

- vider `inner` des weekdays passés et futurs pour que leurs tâches remontent (`partitionWeekdays`) ;
- le commentaire de `slotViewListDaySections` : « sinon … elles disparaissent ».

On change une structure pour obtenir un effet sur le placement.

### 3. Le placement est recalculé par chaque case, au rendu

Chaque `<Slot>` reparse toutes les tâches : pour son propre chemin, pour chacun de ses `inner`, puis à nouveau
dans `keepTasksOnFilteredSlot`, qui vient corriger le résultat (masquage des tâches multiples sous filtre).
Le composant tree refait ce calcul de son côté pour décider s'il affiche les lignes heure
(`rollingHourRowHasTasks`), puis une troisième fois pour `hasToday`/`hasTomorrow`. Le commentaire
« ÉCART CONNU » de `keepTasksOnFilteredSlot` reconnaît déjà cette composition dupliquée.

### 4. La fusion today est appliquée à quatre endroits, dans deux sens

- `daySlotIdsHiddenByFusion(…, 'weekDays' | 'rollingDays')` ;
- `placeRollingDaysAtWeekday` ;
- `branchApplyDayEquivalence` à chaque comparaison ;
- `hiddenRolling` dans le composant.

### 5. Le composant fait de la mise en page à partir de données brutes

Dans `slotviewtree.jsx` : colonnes, colonnes forcées, overflow, `dayById`, `matinById`,
`rollingNodesForColumn`, six blocs de lignes presque identiques. C'est environ 120 lignes de logique dans du JSX.

## Architecture : un pipeline en quatre étapes, avec des objets intermédiaires explicites

```
tasks ──► A. normaliser      ──► NormalizedTask[]  { task, alternatives }
conf  ──► B. grille          ──► Slot[]            (cases, sans tâches)
          C. placer           ──► { grid, tasksByPath: Map<chemin, Task[]> }   (bubbling)
          D. mettre en page   ──► TreeLayout { columns, rows[] } | ListLayout { rows[] }  ──► JSX
```

Les étapes A et C sont communes aux deux vues ; chaque vue a sa grille (B) et sa mise en page (D).

### Schéma des appels

Lecture de gauche à droite, dans l'ordre d'appel : chaque composant appelle les étapes A, B, C puis D ; chaque
fonction appelle celles situées à sa droite. Flèches pleines : appels. Flèches pointillées : données passées d'une
étape à la suivante. Les fonctions existantes réutilisées (`isBranchEqualOrInclude`, `slotViewFilter`,
`branchComplete`…) ne sont pas représentées.

```mermaid
flowchart LR
    SVT["SlotViewTree<br/>(slotviewtree.jsx)"]
    SVL["SlotViewList<br/>(slotviewlist.jsx)"]

    subgraph A["A. normaliser (view-tasks.ts)"]
        direction LR
        NT["normalizeTasks"]
        DA["displayedAlternatives"]
        KAA["keepActiveAlternatives"]
        RCB["removeContainingBranches"]
        KAF["keepAlternativesOnFilter"]
        PN["parseNormalized"]
    end

    subgraph B["B. grille (tree-view.ts, list-view.ts)"]
        direction LR
        BTG["buildTreeGrid"]
        ARD["addRollingDays"]
        BLG["buildListGrid"]
        CWD["currentWeekDays"]
        CAL["closeAtLevel"]
    end

    subgraph C["C. placer (view-placement.ts)"]
        direction LR
        PT["placeTasks"]
        AMC["addMissingCell"]
        DC["deepestCells"]
    end

    subgraph D["D. mettre en page (tree-view.ts, list-view.ts)"]
        direction LR
        LT["layoutTree"]
        LL["layoutList"]
        HT["hasTasks"]
    end

    SLOT["Slot<br/>(prop placedTasks)"]

    %% appels des composants, dans l'ordre
    SVT -->|"1"| NT
    SVT -->|"2"| BTG
    SVT -->|"3"| PT
    SVT -->|"4"| LT
    SVT -->|"5 : tasksByPath.get(path)"| SLOT
    SVL -->|"1"| NT
    SVL -->|"2"| BLG
    SVL -->|"3"| PT
    SVL -->|"4"| LL
    SVL -->|"5 : tasksByPath.get(path)"| SLOT

    %% A
    NT --> PN
    NT --> DA
    DA --> KAA
    DA --> RCB
    NT --> KAF

    %% B
    BTG --> ARD
    BLG --> CWD
    BLG --> CAL

    %% C
    PT --> AMC
    PT --> DC
    PT -->|"branche de chaque case"| PN

    %% D
    LT --> HT
    LL --> HT

    %% données d'une étape à la suivante
    NT -.->|"NormalizedTask[]"| PT
    BTG -.->|"grille"| PT
    BLG -.->|"grille"| PT
    PT -.->|"grid + tasksByPath"| LT
    PT -.->|"grid + tasksByPath"| LL
```

| Étape | Fonction | Fichier | Rôle |
|---|---|---|---|
| — | `SlotViewTree`, `SlotViewList` | `components/slotviewtree.jsx`, `components/slotviewlist.jsx` | Enchaînent les étapes A à D et rendent les lignes calculées, en passant à chaque `Slot` ses tâches déjà placées. |
| A | `normalizeTasks` | `data/view-tasks.ts` | Réduit chaque tâche à ses alternatives (une branche par créneau), parsées, complétées, fusionnées et filtrées une seule fois. |
| A | `displayedAlternatives` | `data/view-tasks.ts` | Créneaux où une tâche s'affiche avant le filtre (désactivés et englobants retirés), en forme d'origine et fusionnée ; partagé avec « aussi sur : … » (`taskSlotsOutsideFilter`). |
| A | `keepActiveAlternatives` | `data/view-tasks.ts` | Retire les créneaux désactivés d'une tâche qui en garde un actif ; une tâche entièrement désactivée garde tous les siens. |
| A | `removeContainingBranches` | `data/slot-branch++.js` | Retire les créneaux qui en contiennent un autre (affiner remplace) : `this_week \| this_week vendredi` ne garde que vendredi. |
| A | `parseNormalized` | `data/view-tasks.ts` | Lit une expression de créneau en branche complétée avec la fusion today appliquée, ou `undefined` si illisible. |
| A | `keepAlternativesOnFilter` | `data/view-tasks.ts` | Sous filtre créneau, ne garde d'une tâche multiple que les alternatives égales, contenues ou contenantes d'un créneau filtré. |
| B | `slotViewFilter` | `data/slot-view.ts` | Grille de la conf (niveaux, repli, retrait, niveau max) ; marque `closed` une case repliée ou au niveau max. |
| B | `buildTreeGrid` | `data/tree-view.ts` | Construit les cases de la vue tree à partir de la conf seule, sans tâches. |
| B | `addRollingDays` | `data/tree-view.ts` | Ajoute today/tomorrow sous la semaine courante dépliée, sauf les jours retirés par la fusion today. |
| B | `buildListGrid` | `data/list-view.ts` | Construit les cases de la vue list : mois et semaines, today/tomorrow et les weekdays sous la semaine courante. |
| B | `currentWeekDays` | `data/list-view.ts` | Jours de la semaine courante (today avec ses heures, tomorrow, weekdays) sauf ceux retirés par la fusion ; seul le weekday présent garde ses heures. |
| B | `closeAtLevel` | `data/list-view.ts` | Coupe la grille au niveau max et marque `closed` les cases de ce niveau. |
| C | `placeTasks` | `data/view-placement.ts` | Place chaque alternative dans la case la plus profonde qui la contient (bubbling) et renvoie les tâches par chemin de case. |
| C | `addMissingCell` | `data/view-placement.ts` | Crée la case d'un créneau absent de la grille, jusqu'au niveau semaine, sans descendre sous une case `closed`. |
| C | `deepestCells` | `data/view-placement.ts` | Descend dans la grille et renvoie les cases les plus profondes qui contiennent une alternative. |
| D | `layoutTree` | `data/tree-view.ts` | Calcule les colonnes (weekdays, overflow) et les lignes (mois, semaine, jours, heures, section roulante) à afficher. |
| D | `layoutList` | `data/list-view.ts` | Répartit les cases en lignes (heures, jours roulants, weekdays, semaines, mois) et colonnes Past / Present / Future. |
| D | `hasTasks` | `data/view-placement.ts` | Dit si une case ou l'une de ses sous-cases porte une tâche, pour n'afficher les lignes facultatives qu'utiles. |
| — | `Slot` | `components/slot.jsx` | Affiche une case et les tâches reçues en `placedTasks`. |

### A. Normaliser les tâches, une seule fois (`view-tasks.ts`)

Chaque tâche devient `{ task, alternatives: Branch[] }` :

- le parsing et `branchComplete` se font ici, une fois ;
- la fusion today est appliquée ici, une fois : il ne reste qu'une famille de jours ;
- les créneaux désactivés d'une tâche qui en garde un actif sont retirés ;
- un créneau qui en contient un autre est retiré (expression hors limite, cf. `docs/slot-model-spec.md`) ;
- le filtre créneau sur les tâches multiples est appliqué ici : on retire les alternatives hors filtre.

Une tâche multiple a simplement moins d'alternatives. Cette étape ne dépend pas de la vue.

### B. Construire la grille (`buildTreeGrid`, `buildListGrid`)

À partir de la conf seule : niveaux, repli, retrait, `levelMax` (via `slotViewFilter`), puis today/tomorrow
sous la semaine courante dépliée, sauf les jours retirés par la fusion. C'est de la structure pure, qui ignore
les tâches. Une case repliée ou au niveau max porte le marqueur explicite `closed`.

Vue list : this_month (this_week, next_week) et next_month ; sous this_week, today (matin/aprem), tomorrow et les
weekdays de la semaine courante, sauf les weekdays retirés par la fusion (la vue list conserve rollingDays). Seul le
weekday présent garde ses heures : les tâches heure d'un weekday passé ou futur restent dans sa case jour. Le niveau
max coupe la grille (`closeAtLevel`). La vue list ignore le repli : ses cases n'ont pas de bouton de repli.

### C. Placer les tâches (`placeTasks`, commun aux deux vues)

Pour chaque alternative, on descend dans la grille jusqu'aux cases les plus profondes qui la contiennent
(`isBranchEqualOrInclude`, la même comparaison qu'avant) : c'est la définition même du bubbling, en une fonction.
Le placement n'est plus un effet de bord de la forme de l'arbre, et une tâche multiple est placée alternative par
alternative.

L'ajout de cases pour les tâches est une règle explicite (`addMissingCell`) : une alternative crée la case d'un
créneau absent de la vue par défaut, au plus au niveau semaine, et jamais sous une case `closed`. Le repli et
le niveau max l'emportent donc, sans troncature de chemin.

### D. Mettre en page (`layoutTree`, `layoutList`)

On calcule `TreeLayout = { columns, rows: [{ key, kind, span, cells: [{ testId, slots }] }] }`. Les lignes
heure weekday s'affichent toujours ; les lignes roulantes seulement si une de leurs cases porte une tâche. Le
composant se contente de parcourir les lignes, et `<Slot>` reçoit ses tâches en prop (`placedTasks`).

Vue list : `ListLayout = { rows: [{ key, testId, titleKey, cells: [past, present, future] }] }`. Ligne heure
roulante dès que today a ses heures ; ligne heure weekday seulement si une de ses cases porte une tâche ; weekdays
passés et futurs seulement s'ils portent une tâche (Past du plus récent au plus ancien) ; puis semaines et mois.

### Ce qu'on y gagne

- les étapes A à D sont des fonctions pures, testables sans React (`view-tasks.test.js`, `view-placement.test.js`,
  `tree-view.test.js`, `list-view.test.js`) ;
- chaque tâche est parsée une seule fois, au lieu de cases × tâches × inner ;
- chaque règle de la spec (bubbling, repli, fusion, filtre créneau, disable) correspond à une seule étape ;
- `slotviewtree.jsx` passe de 184 à 40 lignes, `slotviewlist.jsx` tient en 47 lignes.

## Décisions prises

1. **Périmètre.** La vue tree a été migrée d'abord, `Slot` gardant temporairement son ancien calcul pour la vue
   list ; la vue list a suivi, et l'ancien calcul (`findTaskBySlotExpr`, `keepTasksOnFilteredSlot`,
   `slotViewList*`) est supprimé.
2. **Démarche.** Des tests de non-régression sur le rendu (`slotviewtree.placement.test.jsx` : quelles tâches
   dans quelle case, puis `slotviewlist.placement.test.jsx`) ont été écrits avant de remplacer le moteur. Seuls les
   cas tranchés ci-dessous ont changé.
3. **Spec.** Les règles restent dans `docs/slot-view-spec.md` ; cette note décrit l'architecture.
4. **Changements de comportement**, validés pendant le refactor et reportés dans la spec :
   - le repli et le niveau max l'emportent sur l'injection (le bouton de repli ne repliait pas une semaine
     porteuse de tâches) ; l'injection s'arrête au niveau semaine ;
   - une tâche multiple est placée alternative par alternative (avant, un créneau pouvait n'être affiché nulle
     part) ;
   - un créneau désactivé n'est pas placé tant que la tâche en a un actif ; une tâche entièrement désactivée est
     placée comme une tâche active (vérité unique) ;
   - ces deux règles valent aussi pour la vue list ;
   - (05/12/2026) un créneau qui en contient un autre de la même tâche est ignoré : affiner remplace, sans
     mémoire ; `this_week | this_week vendredi` n'apparaît que dans vendredi.
5. **Repli en vue list.** La vue list ignore le repli, comme avant le refactor ; depuis le 05/12/2026 ses cases
   n'affichent plus le bouton de repli (prop `collapsible` de `Slot`, passée par la seule vue tree).

## Reste à faire

- `docs/fusion-today.md` décrit encore le placement par `findTaskBySlotExpr` / `keepTasksOnFilteredSlot` : à
  aligner sur le pipeline si cette note doit rester à jour.
