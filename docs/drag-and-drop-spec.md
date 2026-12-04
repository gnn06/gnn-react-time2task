# Spécifications fonctionnelles — Drag and drop

3 d&d actuellement dans l'appli

1. dans les slotView pour ordonner les taches. ca ne marche qu'au sein d'un même slot
2. dans le slotPicker pour choisir les slots de la tâche. ça permet de modifier un slot déjà choisi ; ça permet de shifter ce slot (ça n'ajoute pas, ça déplace)
   - observé (03/08/2026) : tâche avec `this_month this_week mardi`, d&d de `mardi` sur la cellule `today` → résultat `this_month this_week lundi`. Le shift déplace la position au sein de la famille weekday (mardi → lundi), il ne remplace pas par `today` littéralement et n'accumule pas les deux familles. Comportement jugé acceptable.
3. depuis le taskList pour affecter une tache à un slot. c'est un rajout.
   - observé (03/08/2026) : d&d d'une tâche sur la cellule `today` en vue tree ou en vue list → la tâche reçoit bien `today` en `slotExpr`. Pas de croisement de familles parasite.
