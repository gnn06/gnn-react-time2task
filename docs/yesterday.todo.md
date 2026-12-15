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
| Sens | `today - 1` = « jour passé, non traité, à trier », pas J-1 |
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
en étape 4, étapes 2 et 3 séparées).

0. **Prérequis** : `feat/line-view-around` fusionnée dans `develop`, puis `feat/yesterday` remise à jour depuis
   `develop` (« Voir autour » est nécessaire à l'étape 3).
1. **Lire et écrire `today - 1`** : le parser accepte `- 1`, `branchToExpr` l'écrit ; validité (`- 1` seulement, sur
   `today` seulement) ; tri. *Visible* : une tâche saisie à la main en `today - 1` s'enregistre et apparaît en tête
   de la table ; dans les vues, elle va dans « Autres créneaux » ou remonte à `this_week`.
2. **Cases sans fusion** : case `today - 1` alignée sur `tomorrow` (vue ligne : si non vide, colonne de la veille ;
   arbre : débordement le week-end ; liste : case `rollingDays` ; heures `today - 1 · aprem`). *Visible* : la tâche
   saisie apparaît dans sa case dans les trois vues.
3. **Fusion et « Voir autour »** : équivalence avec le weekday de la veille (`rollingDayWeekday`, `rollingDayAt`),
   case `today - 1/mardi` même vide, filtre `mardi` ↔ `today - 1`, voisin de gauche dans « Voir autour ».
   *Visible* : filtre `today` + « Voir autour » montre la corbeille à gauche.
4. **Roulement** : Démarrer Jour `today` → `today - 1`, plancher, sous-niveaux conservés ; répétitions et tâches
   faites inchangées. *Visible* : la fenêtre de Démarrer Jour montre les tâches `today` qui passent en `today - 1`.
   Cible fonctionnelle atteinte.
5. **Alias `yesterday`** : `yesterday` = `today - 1` (comme `tomorrow`), forme unique `yesterday` (`_branchAlias`),
   libellés (`yesterday/mardi`). *Visible* : les cases et la table affichent `yesterday`.
6. **Fin d'évolution** : spec mise à jour, suite E2E complète, changelog.

## Hors cible, pour plus tard

- **`this_week - 1`** (plancher du roulement semaine). Points ouverts : une tâche `this_week mardi` deviendrait
  `this_week - 1 mardi` (garder ou retirer le jour ?) ; une tâche `this_month this_week today - 1` ne doit pas
  devenir `this_week - 1 today - 1` (la corbeille jour reste attachée à la semaine courante ?).
- **Jours de week-end**, dont la corbeille du lundi (`docs/line-view.todo.md`, Week-end).
- **Peut-être** une règle propre aux heures de la corbeille (`today - 1 aprem` → `today - 1`), écartée pour
  l'instant.

# Historique

- Idéation et feuille de route, le 15/12/2026, branche `feat/yesterday`.
