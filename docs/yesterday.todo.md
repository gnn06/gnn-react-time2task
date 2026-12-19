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

6. **Alias `yesterday`** (reportée le 17/12/2026, à reprendre plus tard ; ne pas démarrer sans demande) : `yesterday` = `today - 1` (comme `tomorrow`), forme unique `yesterday` (`_branchAlias`),
   libellés (`yesterday/mardi`). *Visible* : les cases et la table affichent `yesterday`.

## Point intercalé avant l'alias : `this_week - 1` et `this_month - 1` (idéation aboutie le 17/12/2026)

| Sujet | Décision |
|---|---|
| Sens | `this_week - 1` = la semaine précédente, `this_month - 1` = le mois précédent, comme `today - 1` = la veille |
| Roulement | Démarrer Semaine : `this_week` → `this_week - 1` ; Démarrer Mois : `this_month` → `this_month - 1` ; `- 1` ne recule plus (plancher) |
| Suite du chemin | L'ancre du niveau roulé passe en `- 1`, la suite est gardée telle quelle, ancres plus fines comprises : `this_week mardi` → `this_week - 1 mardi`, `this_week today` → `this_week - 1 today`, `this_month this_week mardi` → `this_month - 1 this_week mardi`. L'emboîtement des créneaux n'est pas géré à ce stade |
| Répétitions | `every N this_week`, `every N this_month` gardent leur comportement, jamais `- 1` (comme `every N today`) |
| Tâches faites | Elles roulent aussi |
| Tri | `this_week - 1` < `this_week` ; `this_month - 1` < `this_month` |
| Date | Lundi de la semaine précédente ; mois précédent. Bug latent : `getDate` rend la date de `this_week` pour `this_week - 1` |
| Prochain créneau | Vide (période passée), comme `today - 1` |
| Filtres | Le filtre `this_week` ne ramène pas `this_week - 1` ; le filtre `this_month` ramène `this_month this_week - 1` |
| Vues | Alignées sur `today - 1` : vue ligne, case `this_week - 1` seulement si non vide (comme `following_week + n`), avant `this_week` ; `this_month - 1` sans case, comme les mois décalés (hors périmètre de la vue ligne), visible comme voisin dans « Voir autour » ; arbre, ligne avant `this_week` / `this_month` si non vide ; liste, colonne Past des lignes semaine / mois si non vide |
| Sélecteur | Pas proposé à une tâche qui ne le porte pas ; sur une tâche qui le porte, case cochée à gauche de `this_week` / `this_month` ; flèche avant → `this_week` / `this_month`, flèche arrière sans effet |
| Glisser-déposer | Comme pour toute tâche : la case s'ajoute |

Specs écrites le 17/12/2026 (`docs/slot-model-spec.md`, `docs/slot-view-spec.md`, `docs/line-view-spec.md`,
`docs/drag-and-drop-spec.md`), pour la période précédente aux trois niveaux, `today - 1` compris.

Feuille de route proposée (avant l'étape 6, alias `yesterday`) :

Toutes les étapes A à D sont faites et validées (cf. Historique).

## À faire, hors étapes

- **Bug trouvé le 16/12/2026, antérieur à l'évolution** (à traiter sur une branche `fix/…`) : déposer sur une case une
  tâche dont les créneaux couvrent deux semaines (`mardi next_week`, `today next_week`) corrompt son expression
  (`slotExprAdd` renvoie ` + function shift() { [native code] }`). Piste : `branchToTree` met un tableau (multi) comme
  `child`, et un `.shift` lu sur ce tableau est pris pour un décalage.

## Hors cible, pour plus tard

- **Jours de week-end**, dont `today - 1` le lundi (`docs/line-view.todo.md`, Week-end).
- **Peut-être** une règle propre aux heures de `today - 1` (`today - 1 aprem` → `today - 1`), écartée pour
  l'instant.

# Historique

- Idéation et feuille de route, le 15/12/2026, branche `feat/yesterday`.
- Idéation déclarée aboutie le 16/12/2026 ; sens de `today - 1` corrigé : la veille (J-1), le plancher redate les tâches
  plus anciennes.
- Étape 7, fin d'évolution (spec complétée, couverture vérifiée, changelog du 17/12/2026, suite E2E complète : 77
  réussis, 1 ignoré, 1 instable « tree, bubbling » qui passe relancé seul), validée le 19/12/2026, branche
  `feat/yesterday`. Fusion dans `master` pas encore faite (intégrer d'abord les commits « mot de passe oublié »).
- Tests E2E de la période précédente écrits le 17/12/2026 (`teste2e/16-periode-precedente.pw.test.ts`, 9 tests),
  branche `feat/yesterday` : roulement jour, semaine, mois (fenêtre de « Démarrer Créneau » vérifiée puis annulée, pour
  ne pas décaler toutes les tâches du compte E2E) ; cases `today - 1` sans fusion (vue ligne, arbre, liste) ;
  `this_week - 1` et `this_month - 1` (arbre, liste) ; dépôt (sur `next_week` : une case jour serait ambiguë, le dépôt
  retenant la case qui recouvre le plus la ligne glissée) ; sélecteur (`today - 1`, `this_week - 1`).
- Point « `this_week - 1` » retiré de « Hors cible » le 17/12/2026 : traité par les étapes A à D, ses deux questions
  tranchées (le jour est gardé : `this_week mardi` → `this_week - 1 mardi` ; l'emboîtement n'est pas géré :
  `this_month this_week today - 1` → `this_month this_week - 1 today - 1`).
- Étape D (période précédente semaine et mois) : Démarrer Semaine et Démarrer Mois font passer `this_week` et
  `this_month` en `- 1` (plancher), suite du chemin gardée, répétitions inchangées, y compris dans une branche répétée
  (`chaque this_month this_week lundi`). Validée le 17/12/2026, branche `feat/yesterday`. Pas d'E2E du roulement.
- Étapes B et C (période précédente semaine et mois) : cases `this_week - 1` et `this_month - 1` avant leur ancre
  (arbre, liste en Past, vue ligne pour la semaine), voisin de gauche dans « Voir autour » ; sélecteur (case avant
  l'ancre, flèches). Une seule règle d'insertion (`slotIdInsertionIndex`). Validées le 17/12/2026, branche
  `feat/yesterday`.
- Étape A (période précédente semaine et mois) : date de `this_week - 1` (rang de la semaine), pas de prochain créneau
  pour une période précédente, tri et filtres testés ; dans le sélecteur, la période précédente se range avant son
  ancre (avance sur l'étape C). Validée le 17/12/2026, branche `feat/yesterday`.
- Étape 5, roulement « Démarrer Jour » (`today` → `today - 1`, plancher, sous-niveaux conservés, répétitions
  inchangées, tâches faites roulées), validée le 16/12/2026, branche `feat/yesterday`. Pas de test E2E du roulement.
- Étape 4, glisser-déposer et sélecteur sur une tâche `today - 1` (dépôt : la case s'ajoute ; sélecteur : case
  cochée à gauche de `today`, flèche avant → `today`), validée le 16/12/2026, branche `feat/yesterday`. Décisions prises
  en cours : `today - 1` est un créneau comme un autre, pas une corbeille ; le dépôt ajoute au lieu de remplacer.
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
