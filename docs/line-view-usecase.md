# Vue ligne — cas d'usage

Cas d'usage de la vue ligne, identifiés dans les specs du répertoire `docs`. Les règles font foi dans
`docs/line-view-spec.md` ; les points reportés sont dans `docs/line-view.todo.md`.

| # | Cas d'usage | Ce que fait l'utilisateur | Source | Couverture aujourd'hui |
|---|---|---|---|---|
| 1 | **Revue de planning en fin de journée** | Regarder aujourd'hui et demain ensemble pour revoir le planning du lendemain | `slot-view-spec.md` (sélecteur du filtre créneau, Ctrl+clic ; historique du 04/12/2026) | **Partielle** : le filtre à deux créneaux (`today` + `tomorrow`) ne prend encore que le premier en vue ligne. « Voir autour » sur `today` montre `tomorrow` en voisin, mais replié. |
| 2 | **Revue de journée avec son voisinage** | Voir les tâches des parents (`this_week`, `this_month`) et des jours voisins, puis les réorganiser | `line-view-spec.md`, section « Voir autour » | Oui. Mais déposer une tâche sur un voisin **ajoute** le créneau au lieu de la **déplacer** (`drag-and-drop-spec.md`, cas 3). |
| 3 | **Planifier le matin** | Répartir les tâches de la semaine sur les jours en les glissant depuis la table | `slot-view-spec-dormant.md` (« le matin on *planifie* »), `drag-and-drop-spec.md`, cas 3 | Oui : filtre `this_week`, niveau Day, puis glisser-déposer. Gêné par la largeur de la grille avec `this_week` (`line-view.todo.md`). |
| 4 | **Exécuter la journée** | Voir d'un coup tout ce qui tombe aujourd'hui (`today` et son weekday), par demi-journée, et le trier | `slot-view-spec-dormant.md` (« on *exécute* »), `fusion-today.md` (« Objectif ») | Oui : filtre `today` avec la fusion, au niveau Hour (`matin`, `aprem`). |

## Constats

- **Le cas 1 est le seul motivé explicitement par l'usage, et le moins bien couvert.** À choisir : implémenter le
  filtre à plusieurs créneaux, ou considérer que « Voir autour » sur `today` suffit.
- **Le cas 2 parle de réorganiser**, mais le dépôt ajoute un créneau sans retirer l'ancien. Un déplacement serait
  sans doute plus naturel pour une revue.
- **Le cas 3 dépend de la largeur de la grille.**
- **Les quatre cas se jouent au niveau jour ou heure**, ce qui rejoint le retour d'usage « le choix du niveau n'est
  vraiment utile que pour les jours » (`line-view.todo.md`).
