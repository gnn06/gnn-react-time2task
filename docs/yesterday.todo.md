# La veille (`today - 1`, puis `yesterday`) — feuille de route

Issu de l'idéation du 15/12/2026 (branche `feat/yesterday`). La spec n'est pas encore écrite : elle sera rédigée
dans les `docs/*-spec.md` à partir des décisions ci-dessous.

## Besoin

Le matin, après un « Démarrer Jour », les tâches `today` de la veille passent en `today - 1`, un créneau comme un autre. On les voit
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
| Lundi | Accepté en l'état : avec le filtre `today`, `today - 1` n'est pas visible dans la vue ligne (cf. `docs/line-view.todo.md`, Week-end) |
| Sélecteur de créneau | `today - 1` n'est pas proposé à une tâche qui ne le porte pas ; sur une tâche qui le porte, il est affiché coché et se décoche (16/12/2026) |
| Glisser-déposer | Comme pour toute tâche : la case s'ajoute, `today - 1` est gardé (16/12/2026) |
| Cible | `yesterday` = alias de `today - 1`, comme `tomorrow` = `today + 1` |

## Feuille de route

Ordre choisi pour un résultat visible à chaque étape. Le roulement vient **après** l'affichage, pour ne pas produire
de `today - 1` sur des données réelles avant que les vues sachent les montrer. Ordre validé le 15/12/2026 (roulement
après les vues et le glisser-déposer, étapes 2 et 3 séparées, glisser-déposer en étape à part).

4. **Glisser-déposer d'une tâche `today - 1`** (ajouté après relecture des cas d'usage Notion « Use case » : « le
   matin, je retire les tâches de la veille », « je peux réaffecter à `this_week` ») : déposer une tâche `today - 1`
   sur une case **ajoute** le créneau de la case, comme pour toute tâche ; `today - 1` est gardé (décision du
   16/12/2026, qui remplace « la case remplace `today - 1` » : une seule règle de dépôt).
   *Visible* : une tâche `today - 1` déposée sur `today`, `tomorrow`, un weekday ou `this_week` y reçoit ce
   créneau.
   **Sélecteur de créneau ouvert sur une tâche `today - 1`** (ajout après relecture de « Liste
   Fonctionnalités ») : le sélecteur ne propose pas `today - 1` à une tâche qui ne le porte pas ; sur une tâche qui
   le porte, la case `today - 1` est affichée cochée, à gauche de `today`, comme tout créneau sélectionné, et se
   décoche (décision du 16/12/2026 : `today - 1` est un créneau comme un autre, pas une corbeille). Décaler dans le
   sélecteur (flèche ou glisser-déposer, ex-point « À vérifier ») : vers l'avant, `today - 1` → `today` → `tomorrow` ;
   vers l'arrière, `today - 1` ne bouge pas, comme `today` (jamais de `today - 2`). Écart gardé : une case
   `tomorrow + 1` portée par la tâche reste en fin de semaine dans le sélecteur.
5. **Roulement** : Démarrer Jour `today` → `today - 1`, plancher, sous-niveaux conservés ; répétitions et tâches
   faites inchangées. *Visible* : la fenêtre de Démarrer Jour montre les tâches `today` qui passent en `today - 1`.
   Cible fonctionnelle atteinte.
6. **Alias `yesterday`** : `yesterday` = `today - 1` (comme `tomorrow`), forme unique `yesterday` (`_branchAlias`),
   libellés (`yesterday/mardi`). *Visible* : les cases et la table affichent `yesterday`.
7. **Fin d'évolution** : spec mise à jour, suite E2E complète, changelog.

## Hors cible, pour plus tard

- **`this_week - 1`** (plancher du roulement semaine). Points ouverts : une tâche `this_week mardi` deviendrait
  `this_week - 1 mardi` (garder ou retirer le jour ?) ; une tâche `this_month this_week today - 1` ne doit pas
  devenir `this_week - 1 today - 1` (`today - 1` reste attaché à la semaine courante ?).
- **Jours de week-end**, dont `today - 1` le lundi (`docs/line-view.todo.md`, Week-end).
- **Peut-être** une règle propre aux heures de `today - 1` (`today - 1 aprem` → `today - 1`), écartée pour
  l'instant.

# Historique

- Idéation et feuille de route, le 15/12/2026, branche `feat/yesterday`.
- Idéation déclarée aboutie le 16/12/2026 ; sens de `today - 1` corrigé : la veille (J-1), le plancher redate les tâches
  plus anciennes.
- Étape 3, fusion today de la veille (`today - 1/mardi`, case même vide en vue ligne, voisin de gauche dans « Voir
  autour », filtre `mardi` ↔ `today - 1`), validée le 16/12/2026, branche `feat/yesterday`. E2E adaptés : en liste,
  `mardi` est fusionné avec la veille ; les tests qui s'en servaient comme jour passé ordinaire utilisent `lundi`.
- Étape 2, cases `today - 1` sans fusion (vue ligne : colonne de la veille si non vide ; arbre : colonne de la veille,
  débordement le lundi ; liste : Past de la ligne rollingDays si non vide), validée le 16/12/2026, branche
  `feat/yesterday`. Décision prise en cours : en liste, la veille ne s'affiche que si elle porte une tâche, comme les
  weekdays passés.
- Étape 1, lire et écrire `today - 1` (parser, expression, tri, filtre `this_week`, vraie date, prochain créneau vide),
  validée le 16/12/2026, branche `feat/yesterday`. Décision prise en cours : pas de notion d'expression invalide, toute
  forme `± n` est lisible (`tomorrow - 1` → `today`) ; le plancher du roulement attend l'étape 5.
- Étape 0 (prérequis) : `feat/line-view-around` fusionnée dans `develop` en avance rapide, `feat/yesterday` rebasée sur
  `develop`, le 15/12/2026.
