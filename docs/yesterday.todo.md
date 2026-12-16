# Corbeille de la veille (`today - 1`, puis `yesterday`) — feuille de route

Issu de l'idéation du 15/12/2026 (branche `feat/yesterday`). La spec n'est pas encore écrite : elle sera rédigée
dans les `docs/*-spec.md` à partir des décisions ci-dessous.

## Besoin

Le matin, après un « Démarrer Jour », les tâches `today` de la veille passent dans une corbeille. On les voit
comme telles et on les réaffecte ou on les supprime.

## Décisions de l'idéation

| Sujet | Décision |
|---|---|
| Décalage négatif | `- 1` seulement, sur l'ancre courante d'un niveau : le jour maintenant (`today - 1`), `this_week - 1` plus tard. Pas de `today - 2`. |
| Démarrer Jour | `tomorrow` → `today`, `today` → `today - 1`, `today - 1` reste `today - 1` (plancher) |
| Sens | `today - 1` = la veille (J-1). Le plancher redate à la veille les tâches plus anciennes, comme `today` les redate au jour courant |
| Sous-niveaux | Conservés, sans règle supplémentaire : `today aprem` → `today - 1 aprem`, `today mardi` → `today - 1 mardi` |
| Répétitions | `every N today` garde son comportement, jamais `today - 1` |
| Tâches faites | Elles roulent aussi (pas de changement) |
| Tri | `today - 1` < `today` < `tomorrow` |
| Fusion today | `today - 1` équivaut au weekday de la veille (`today` = mercredi → `mardi`), à aucun si la veille tombe le week-end |
| Vues | Alignées sur `tomorrow` : vue ligne, case seulement si non vide (comme `tomorrow + n`), case affichée même vide sous fusion ; arbre, colonne de débordement le week-end ; liste, case `rollingDays` |
| Lundi | Accepté en l'état : avec le filtre `today`, la corbeille n'est pas visible dans la vue ligne (cf. `docs/line-view.todo.md`, Week-end) |
| Sélecteur de créneau | `today - 1` n'est pas proposé ; on le voit avec la vue ligne et « Voir autour » |
| Cible | `yesterday` = alias de `today - 1`, comme `tomorrow` = `today + 1` |

## Feuille de route

Ordre choisi pour un résultat visible à chaque étape. Le roulement vient **après** l'affichage, pour ne pas produire
de `today - 1` sur des données réelles avant que les vues sachent les montrer. Ordre validé le 15/12/2026 (roulement
après les vues et le glisser-déposer, étapes 2 et 3 séparées, glisser-déposer en étape à part).

1. **Lire et écrire `today - 1`** : le parser accepte `- 1`, `branchToExpr` l'écrit ; validité (`- 1` seulement, sur
   `today` seulement) ; tri. Ajouts après relecture de la page Notion « Liste Fonctionnalités » :
   - **filtre** : le filtre `this_week` ramène les tâches `this_month this_week today - 1` (vérifier que
     `isBranchEqualOrInclude` gère le décalage) ; le filtre par expression lit `today - 1` ;
   - **vraie date** : la date de `today - 1` est celle de la veille (J-1), cohérente avec la fusion (`today - 1/mardi`).
     Bug latent : `getDate` (`src/data/slot-date.js`) ne lit
     que les décalages `+` et rendrait la date de today.

   *Visible* : une tâche saisie à la main en `today - 1` s'enregistre et apparaît en tête
   de la table ; dans les vues, elle va dans « Autres créneaux » ou remonte à `this_week`.
2. **Cases sans fusion** : case `today - 1` alignée sur `tomorrow` (vue ligne : si non vide, colonne de la veille ;
   arbre : débordement le week-end ; liste : case `rollingDays` ; heures `today - 1 · aprem`). *Visible* : la tâche
   saisie apparaît dans sa case dans les trois vues.
3. **Fusion et « Voir autour »** : équivalence avec le weekday de la veille (`rollingDayWeekday`, `rollingDayAt`),
   case `today - 1/mardi` même vide, filtre `mardi` ↔ `today - 1`, voisin de gauche dans « Voir autour ».
   *Visible* : filtre `today` + « Voir autour » montre la corbeille à gauche.
4. **Glisser-déposer depuis la corbeille** (ajouté après relecture des cas d'usage Notion « Use case » : « le
   matin, je retire les tâches de la veille », « je peux réaffecter à `this_week` ») : déposer une tâche `today - 1`
   sur une case remplace `today - 1` par le créneau de la case, le reste de l'expression étant traité comme pour les
   autres créneaux (`docs/drag-and-drop-spec.md`). À vérifier : le décalage d'un jour au sein de sa famille (`mardi`
   déposé sur `today` → `lundi`) ne doit ni garder le `- 1` ni produire `today - 2`. *Visible* : une tâche de la
   corbeille déposée sur `today`, `tomorrow`, un weekday ou `this_week` y passe.
   **Sélecteur de créneau ouvert sur une tâche de la corbeille** (ajout après relecture de « Liste
   Fonctionnalités ») : le sélecteur ne propose pas `today - 1` ; la sélection apparaît vide et tout choix remplace
   `today - 1`, comme le glisser-déposer.
5. **Roulement** : Démarrer Jour `today` → `today - 1`, plancher, sous-niveaux conservés ; répétitions et tâches
   faites inchangées. *Visible* : la fenêtre de Démarrer Jour montre les tâches `today` qui passent en `today - 1`.
   Cible fonctionnelle atteinte.
6. **Alias `yesterday`** : `yesterday` = `today - 1` (comme `tomorrow`), forme unique `yesterday` (`_branchAlias`),
   libellés (`yesterday/mardi`). *Visible* : les cases et la table affichent `yesterday`.
7. **Fin d'évolution** : spec mise à jour, suite E2E complète, changelog.

## Hors cible, pour plus tard

- **`this_week - 1`** (plancher du roulement semaine). Points ouverts : une tâche `this_week mardi` deviendrait
  `this_week - 1 mardi` (garder ou retirer le jour ?) ; une tâche `this_month this_week today - 1` ne doit pas
  devenir `this_week - 1 today - 1` (la corbeille jour reste attachée à la semaine courante ?).
- **Jours de week-end**, dont la corbeille du lundi (`docs/line-view.todo.md`, Week-end).
- **Peut-être** une règle propre aux heures de la corbeille (`today - 1 aprem` → `today - 1`), écartée pour
  l'instant.

# Historique

- Idéation et feuille de route, le 15/12/2026, branche `feat/yesterday`.
- Idéation déclarée aboutie le 16/12/2026 ; sens de `today - 1` corrigé : la veille (J-1), le plancher redate les tâches
  plus anciennes.
- Étape 0 (prérequis) : `feat/line-view-around` fusionnée dans `develop` en avance rapide, `feat/yesterday` rebasée sur
  `develop`, le 15/12/2026.
