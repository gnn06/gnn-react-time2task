# Spécifications fonctionnelles — Drag and drop

3 d&d actuellement dans l'appli

1. dans les slotView pour ordonner les taches. ca ne marche qu'au sein d'un même slot
2. dans le slotPicker pour choisir les slots de la tâche. ça permet de modifier un slot déjà choisi ; ça permet de shifter ce slot (ça n'ajoute pas, ça déplace)
   - observé (03/08/2026) : tâche avec `this_month this_week mardi`, d&d de `mardi` sur la cellule `today` → résultat `this_month this_week lundi`. Le shift déplace la position au sein de la famille weekday (mardi → lundi), il ne remplace pas par `today` littéralement et n'accumule pas les deux familles. Comportement jugé acceptable.
   - période précédente (17/12/2026) : le slotPicker ne propose `today - 1`, `this_week - 1` ou `this_month - 1` qu'à une tâche qui le porte ; il est alors affiché coché, à gauche de son ancre (`today`, `this_week`, `this_month`), et se décoche comme tout créneau. Le shift (flèche ou d&d) vers l'avant le fait passer à son ancre (`today - 1` → `today` → `tomorrow`) ; vers l'arrière, il ne bouge pas, comme `today` (jamais de `- 2`).
3. depuis le taskList pour affecter une tache à un slot. c'est un rajout.
   - observé (03/08/2026) : d&d d'une tâche sur la cellule `today` en vue tree ou en vue list → la tâche reçoit bien `today` en `slotExpr`. Pas de croisement de familles parasite.
   - période précédente (16/12/2026) : une tâche `today - 1` (ou `this_week - 1`, `this_month - 1`) déposée sur une case reçoit ce créneau en plus, comme toute tâche ; son `- 1` est gardé (`today - 1` sur `jeudi` → `this_month this_week today - 1 jeudi`). Un créneau décalé n'est pas confondu avec son ancre : `tomorrow + 1` déposée sur `tomorrow` reçoit `tomorrow` en plus.

## Limites connues

- **Cible retenue au dépôt d'une tâche de la table** (contrainte technique, 17/12/2026) : la case retenue est celle qui
  recouvre le plus la ligne glissée, large, pas celle sous le pointeur ; près de la frontière entre deux cases jour,
  la tâche peut tomber dans la voisine. Les tests E2E de dépôt visent une case sur toute la largeur.
- **Tâche dont les créneaux couvrent deux semaines** (bug antérieur, trouvé le 16/12/2026, à traiter sur une branche
  `fix/…`) : la déposer sur une case (`mardi next_week`, `today next_week`) corrompt son expression (`slotExprAdd`
  renvoie ` + function shift() { [native code] }`). Piste : `branchToTree` met un tableau (multi) comme `child`, et un
  `.shift` lu sur ce tableau est pris pour un décalage.
