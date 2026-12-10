# Vue ligne — cas d'usage

## 1. Revue de planning en fin de journée

En fin de journée, l'utilisateur regarde aujourd'hui et demain ensemble pour revoir le planning du lendemain.

Couverture partielle : le filtre à deux créneaux (`today` + `tomorrow`) ne prend encore que le premier en vue ligne.
« Voir autour » sur `today` montre `tomorrow` en voisin, mais replié.

## 2. Revue de journée avec son voisinage

L'utilisateur voit, autour de la journée, les tâches des parents (`this_week`, `this_month`) et des jours voisins, puis
les réorganise.

Couvert par « Voir autour ». Mais déposer une tâche sur un voisin ajoute le créneau à la tâche au lieu de la déplacer.

## 3. Planifier le matin

Le matin, l'utilisateur répartit les tâches de la semaine sur les jours, en les glissant depuis la table.

Couvert avec un filtre `this_week` au niveau Day. Gêné par la largeur de la grille, trop étroite pour la semaine.

## 4. Exécuter la journée

Une fois la journée lancée, l'utilisateur voit d'un coup tout ce qui tombe aujourd'hui (`today` et son weekday), par
demi-journée, et le trie.

Couvert avec un filtre `today`, la fusion today, au niveau Hour (`matin`, `aprem`).

## Constats

Le cas 1 est le moins bien couvert. Il faut choisir entre implémenter le filtre à plusieurs créneaux et considérer que
« Voir autour » sur `today` suffit.

Le cas 2 parle de réorganiser, mais le dépôt ajoute un créneau sans retirer l'ancien. Un déplacement serait sans doute
plus naturel pour une revue.

Les quatre cas se jouent au niveau jour ou heure : le choix du niveau n'est vraiment utile que pour les jours.
