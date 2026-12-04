# Architecture des vues — pipeline de calcul

> Statut : **vue tree migrée** (04/12/2026). La vue list utilise encore l'ancien calcul (voir Reste à faire).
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
          D. mettre en page   ──► TreeLayout { columns, rows[] }  ──► JSX
```

### Schéma des appels (vue tree, implémenté)

Lecture de gauche à droite, dans l'ordre d'appel : le composant appelle les étapes A, B, C puis D ; chaque
fonction appelle celles situées à sa droite. Flèches pleines : appels. Flèches pointillées : données passées d'une
étape à la suivante (le `TreeLayout` renvoyé par D revient au composant). Les fonctions existantes réutilisées
(`isBranchEqualOrInclude`, `slotViewFilter`, `branchComplete`…) ne sont pas représentées.

```mermaid
flowchart LR
    SVT["SlotViewTree<br/>(slotviewtree.jsx)"]

    subgraph A["A. normaliser (view-tasks.ts)"]
        direction LR
        NT["normalizeTasks"]
        KAF["keepAlternativesOnFilter"]
        NEST["isNested"]
        PN["parseNormalized"]
    end

    subgraph B["B. grille (tree-view.ts)"]
        direction LR
        BTG["buildTreeGrid"]
        ARD["addRollingDays"]
    end

    subgraph C["C. placer (tree-view.ts)"]
        direction LR
        PT["placeTasks"]
        AMC["addMissingCell"]
        DC["deepestCells"]
        EXP["isExpanded"]
    end

    subgraph D["D. mettre en page (tree-view.ts)"]
        direction LR
        LT["layoutTree"]
        HT["hasTasks"]
    end

    SLOT["Slot<br/>(prop placedTasks)"]

    %% appels du composant, dans l'ordre
    SVT -->|"1"| NT
    SVT -->|"2"| BTG
    SVT -->|"3"| PT
    SVT -->|"4"| LT
    SVT -->|"5 : tasksByPath.get(path)"| SLOT

    %% A
    NT --> PN
    NT --> KAF
    KAF --> NEST

    %% B
    BTG --> ARD
    ARD --> EXP

    %% C
    PT --> AMC
    AMC --> EXP
    PT --> DC
    PT -->|"branche de chaque case"| PN

    %% D
    LT --> HT

    %% données d'une étape à la suivante
    NT -.->|"NormalizedTask[]"| PT
    BTG -.->|"grille"| PT
    PT -.->|"grid + tasksByPath"| LT
```

`Slot` garde en repli son ancien calcul (`findTaskBySlotExpr` puis `keepTasksOnFilteredSlot`) tant que la vue
list n'est pas migrée.

| Étape | Fonction | Fichier | Rôle |
|---|---|---|---|
| — | `SlotViewTree` | `components/slotviewtree.jsx` | Enchaîne les étapes A à D et rend les lignes calculées, en passant à chaque `Slot` ses tâches déjà placées. |
| A | `normalizeTasks` | `data/view-tasks.ts` | Réduit chaque tâche à ses alternatives (une branche par créneau), parsées, complétées, fusionnées et filtrées une seule fois. |
| A | `keepActiveAlternatives` | `data/view-tasks.ts` | Retire les créneaux désactivés d'une tâche qui en garde un actif ; une tâche entièrement désactivée garde tous les siens. |
| A | `parseNormalized` | `data/view-tasks.ts` | Lit une expression de créneau en branche complétée avec la fusion today appliquée, ou `undefined` si illisible. |
| A | `keepAlternativesOnFilter` | `data/view-tasks.ts` | Sous filtre créneau, ne garde d'une tâche multiple que les alternatives égales, contenues ou contenantes d'un créneau filtré. |
| B | `buildTreeGrid` | `data/tree-view.ts` | Construit les cases de la vue tree à partir de la conf seule (niveaux, repli, retrait, niveau max), sans tâches. |
| B | `addRollingDays` | `data/tree-view.ts` | Ajoute today/tomorrow sous la semaine courante dépliée, sauf les jours retirés par la fusion today. |
| C | `placeTasks` | `data/tree-view.ts` | Place chaque alternative dans la case la plus profonde qui la contient (bubbling) et renvoie les tâches par chemin de case. |
| C | `addMissingCell` | `data/tree-view.ts` | Crée la case d'un créneau absent de la vue par défaut, jusqu'au niveau semaine, seulement sous une case dépliée. |
| C | `deepestCells` | `data/tree-view.ts` | Descend dans la grille et renvoie les cases les plus profondes qui contiennent une alternative. |
| B, C | `isExpanded` | `data/tree-view.ts` | Dit si une case affiche ses enfants, c'est-à-dire qu'elle n'est ni repliée ni au niveau max. |
| D | `layoutTree` | `data/tree-view.ts` | Calcule les colonnes (weekdays, overflow) et les lignes (mois, semaine, jours, heures, section roulante) à afficher. |
| D | `hasTasks` | `data/tree-view.ts` | Dit si une case ou l'une de ses sous-cases porte une tâche, pour n'afficher les lignes roulantes qu'utiles. |
| — | `Slot` | `components/slot.jsx` | Affiche une case et ses tâches : celles reçues en `placedTasks` (vue tree), sinon calculées elle-même (vue list). |

### A. Normaliser les tâches, une seule fois (`view-tasks.ts`)

Chaque tâche devient `{ task, alternatives: Branch[] }` :

- le parsing et `branchComplete` se font ici, une fois ;
- la fusion today est appliquée ici, une fois : il ne reste qu'une famille de jours ;
- les créneaux désactivés d'une tâche qui en garde un actif sont retirés ;
- le filtre créneau sur les tâches multiples est appliqué ici : on retire les alternatives hors filtre.

Une tâche multiple a simplement moins d'alternatives. Cette étape ne dépend pas de la vue : la vue list pourra
la réutiliser telle quelle.

### B. Construire la grille (`buildTreeGrid`)

À partir de la conf seule : niveaux, repli, retrait, `levelMax` (via `slotViewFilter`), puis today/tomorrow
sous la semaine courante dépliée, sauf les jours retirés par la fusion. C'est de la structure pure, qui ignore
les tâches.

### C. Placer les tâches (`placeTasks`)

Pour chaque alternative, on descend dans la grille jusqu'aux cases les plus profondes qui la contiennent
(`isBranchEqualOrInclude`, la même comparaison qu'avant) : c'est la définition même du bubbling, en une fonction.
Le placement n'est plus un effet de bord de la forme de l'arbre, et une tâche multiple est placée alternative par
alternative.

L'ajout de cases pour les tâches est une règle explicite (`addMissingCell`) : une alternative crée la case d'un
créneau absent de la vue par défaut, au plus au niveau semaine, et seulement sous une case dépliée. Le repli et
le niveau max l'emportent donc, sans troncature de chemin.

### D. Mettre en page (`layoutTree`)

On calcule `TreeLayout = { columns, rows: [{ key, kind, span, cells: [{ testId, slots }] }] }`. Les lignes
heure weekday s'affichent toujours ; les lignes roulantes seulement si une de leurs cases porte une tâche. Le
composant se contente de parcourir les lignes, et `<Slot>` reçoit ses tâches en prop (`placedTasks`).

### Ce qu'on y gagne

- les étapes A à D sont des fonctions pures, testables sans React (`view-tasks.test.js`, `tree-view.test.js`) ;
- chaque tâche est parsée une seule fois, au lieu de cases × tâches × inner ;
- chaque règle de la spec (bubbling, repli, fusion, filtre créneau, disable) correspond à une seule étape ;
- `slotviewtree.jsx` passe de 184 à 40 lignes.

## Décisions prises

1. **Périmètre.** La vue tree est migrée seule. `Slot` accepte les tâches placées en prop (`placedTasks`) et
   garde son ancien calcul en repli pour la vue list.
2. **Démarche.** Des tests de non-régression sur le rendu (`slotviewtree.placement.test.jsx` : quelles tâches
   dans quelle case) ont été écrits avant de remplacer le moteur. Seuls les cas tranchés ci-dessous ont changé.
3. **Spec.** Les règles restent dans `docs/slot-view-spec.md` ; cette note décrit l'architecture.
4. **Changements de comportement**, validés pendant le refactor et reportés dans la spec :
   - le repli et le niveau max l'emportent sur l'injection (le bouton de repli ne repliait pas une semaine
     porteuse de tâches) ; l'injection s'arrête au niveau semaine ;
   - une tâche multiple est placée alternative par alternative (avant, un créneau pouvait n'être affiché nulle
     part) ;
   - un créneau désactivé n'est pas placé tant que la tâche en a un actif ; une tâche entièrement désactivée est
     placée comme une tâche active (vérité unique).

## Reste à faire

- **Migrer la vue list** sur le même pipeline : réutiliser l'étape A, écrire sa grille (B) et sa mise en page
  (D) Past/Present/Future, puis retirer le repli de `Slot`.
- **Règle du filtre créneau en double** (ÉCART TEMPORAIRE) : `keepAlternativesOnFilter` (vue tree) et
  `keepTasksOnFilteredSlot` (vue list) ; la seconde disparaît avec la migration de la vue list.
- Après cette migration, `findTaskBySlotExpr`, `slotViewListSelection`, `slotViewListDaySections`,
  `partitionWeekdays` et `stripInnerAtMaxLevel` sont à réexaminer.
