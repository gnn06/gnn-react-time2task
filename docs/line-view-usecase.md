# Vue ligne — cas d'usage

## 1. Revue en fin de journée

En fin de journée, l'utilisateur regarde aujourd'hui et demain ensemble pour revoir le planning du lendemain.

Couverture partielle : le filtre `today` + `tomorrow` ne prend encore que `today` en vue ligne. Avec « Voir autour »
sur `today`, `tomorrow` apparaît en voisin, mais replié.

## 2. Revue en debut de journee

L'utilisateur voit les tâches de la journée, de la semaine non assignes,de la veille, des jours voisins, puis
les réorganise.

Couvert en grande partie par « Voir autour » sur `today` : le parent `this_week` montre les tâches de la semaine posées
sur aucun jour ; avec la fusion today, le voisin précédent est la veille (`mardi` un mercredi), alors que sans fusion la
ligne `rollingDays` n'a pas de veille. Pour réorganiser, le dépôt ajoute le créneau à la tâche au lieu de la déplacer.

## 3. affiner la journée ou la semaine 

Le matin, l'utilisateur répartit les tâches de la journee sur les heures.
à l'identique, en début de semaine, l'utilisateur repartit les taches sur les jours de la semaine.

Couvert : filtre `today` au niveau Hour pour la journée, filtre `this_week` au niveau Day pour la semaine. Les tâches
pas encore placées sont dans « Autres créneaux » ; on les dépose dans une case.

## 4. Exécuter la journée

Une fois la journée lancée, l'utilisateur voit d'un coup tout ce qui tombe aujourd'hui (`today` et son weekday) et les trie.

Couvert : filtre `today` avec la fusion today, au niveau Day ; `today` et son weekday sont réunis dans une même case,
où on trie les tâches.

## Constats

à définir 