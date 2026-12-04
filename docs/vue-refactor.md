# Refactor des vues — analyse (mise de côté)

> Statut : analyse seule, non engagée. Mise de côté en attendant une refonte complète des vues.
> Exemple étudié : la vue tree (bubbling, masquage sous filtre créneau, fusion today).

## Constat

Les évolutions empilées ont produit de nombreuses fonctions unitaires qui corrigent le résultat des précédentes.
Une structure d'objets intermédiaires, construite avant certains traitements, simplifierait les logiques.

## Diagnostic : la vue tree est construite par couches de corrections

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

## Proposition : un pipeline en quatre étapes, avec des objets intermédiaires explicites

```
tasks ──► A. normaliser ──► PlacedTask[]
conf  ──► B. grille     ──► Grid (cases visibles, sans tâches)
          C. placer      ──► Map<cellPath, Task[]>   (bubbling)
          D. mettre en page ► TreeLayout { columns, rows[] }  ──► JSX
```

### Schéma des appels (vue tree, implémenté)

Lecture de gauche à droite, dans l'ordre d'appel : le composant appelle les étapes A, B, C puis D ; chaque
fonction appelle celles situées à sa droite. Flèches pleines : appels. Flèches pointillées : données passées d'une
étape à la suivante (le `TreeLayout` renvoyé par D revient au composant). En gris : fonctions existantes réutilisées.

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

    subgraph EXIST["fonctions existantes"]
        direction TB
        PARSE["Parser.parse"]
        BC["branchComplete"]
        BADE["branchApplyDayEquivalence"]
        BA["branchAlternatives"]
        BEOI["isBranchEqualOrInclude"]
        SVF["slotViewFilter"]
        DSHF["daySlotIdsHiddenByFusion"]
        RPDS["relativePresentDayPickerSlots"]
        GBH["getBranchHash + IDizer"]
        GRDC["getRollingDayColumnId"]
        GCWI["getCurrentWeekdayId"]
    end

    SLOT["Slot<br/>(prop placedTasks)"]

    %% appels du composant, dans l'ordre
    SVT -->|"1"| NT
    SVT -->|"2"| BTG
    SVT -->|"3"| PT
    SVT -->|"4"| GCWI
    SVT -->|"5"| LT
    SVT -->|"6 : tasksByPath.get(path)"| SLOT

    %% A
    NT --> PN
    NT --> BA
    NT --> KAF
    KAF --> NEST
    NEST --> BEOI
    PN --> PARSE
    PN --> BC
    PN --> BADE

    %% B
    BTG --> SVF
    BTG --> ARD
    ARD --> DSHF
    ARD --> RPDS
    ARD --> EXP

    %% C
    PT --> GBH
    PT --> AMC
    AMC --> EXP
    PT --> DC
    DC --> BEOI
    PT -->|"branche de chaque case"| PN

    %% D
    LT --> HT
    LT --> GRDC

    %% données d'une étape à la suivante
    NT -.->|"NormalizedTask[]"| PT
    BTG -.->|"grille"| PT
    PT -.->|"grid + tasksByPath"| LT

    classDef existing fill:#eee,stroke:#999,color:#333
    class PARSE,BC,BADE,BA,BEOI,SVF,DSHF,RPDS,GBH,GRDC,GCWI existing
```

`Slot` garde en repli son ancien calcul (`findTaskBySlotExpr` puis `keepTasksOnFilteredSlot`) tant que la vue
list n'est pas migrée.

| Étape | Fonction | Fichier | Rôle |
|---|---|---|---|
| — | `SlotViewTree` | `components/slotviewtree.jsx` | Enchaîne les étapes A à D et rend les lignes calculées, en passant à chaque `Slot` ses tâches déjà placées. |
| A | `normalizeTasks` | `data/view-tasks.ts` | Réduit chaque tâche à ses alternatives (une branche par créneau), parsées, complétées, fusionnées et filtrées une seule fois. |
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

### A. Normaliser les tâches, une seule fois

Chaque tâche devient `{ task, alternatives: Branch[] }` :

- le parsing et `branchComplete` se font ici, une fois ;
- la fusion today est appliquée ici, une fois : il ne reste qu'une famille de jours ;
- le filtre créneau sur les tâches multiples est appliqué ici : on retire les alternatives hors filtre.

`keepTasksOnFilteredSlot` disparaît. Une tâche multiple a simplement moins d'alternatives.

### B. Construire la grille

À partir de la conf : niveaux, collapse, `levelMax`, section rolling sous la semaine courante, cases masquées
par la fusion. C'est de la structure pure, qui ignore les tâches, et chaque règle se teste à part.

### C. Placer les tâches

Pour chaque alternative, on descend dans la grille jusqu'à la case la plus profonde qui existe : c'est la
définition même du bubbling, en une fonction. Le placement des tâches n'est plus un effet de bord de la forme
de l'arbre.

- L'ajout de cases pour les tâches (aujourd'hui `slotViewAdd` + troncatures) devient une règle explicite :
  « une alternative peut créer une case jusqu'au niveau N ».
- Les astuces du type « vider `inner` pour faire remonter » deviennent des décisions de grille claires :
  un weekday passé n'a pas de case heure.

### D. Mettre en page

On calcule `TreeLayout = { columns, rows: [{ kind, label, cells: Record<col, cellPath[]> }] }` ; une ligne
s'affiche si elle contient au moins une tâche. Le composant se contente de faire `rows.map(...)`. `<Slot>`
reçoit ses tâches en prop au lieu de les calculer.

### Ce qu'on y gagne

- les étapes A à D sont des fonctions pures, testables sans React ;
- chaque tâche est parsée une seule fois, au lieu de cases × tâches × inner ;
- chaque règle de la spec (bubbling, masquage, fusion) correspond à une seule étape.

## Points à trancher avant de coder

1. **Périmètre.** `Slot` et `findTaskBySlotExpr` servent aussi à la vue list. Proposition : migrer la vue tree
   d'abord, avec `Slot` qui accepte des tâches fournies en prop et garde son calcul actuel en repli. La vue
   list suivrait une fois le rendu validé.
2. **Démarche.** Avant de toucher au code, écrire des tests de non-régression sur le résultat actuel de la vue
   tree : quelle tâche apparaît dans quelle case, sur des cas avec bubbling, filtre multiple, fusion today et
   week-end. Puis remplacer le moteur derrière ces tests.
3. **Spec.** Ajouter ce découpage en quatre étapes à `docs/slot-view-spec.md`, ou le garder dans une note
   d'architecture séparée.
