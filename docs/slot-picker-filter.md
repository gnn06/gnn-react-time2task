# Spécification — Picker de filtre-créneau

Le bouton **filtre-créneau** (`SlotPickerButton` → `SlotPicker` → `SlotPickerNode` →
`SlotPickerCard`) sert à restreindre la liste des tâches à un créneau. À distinguer du
**picker de tâche** (`slot-select-dialog`, cf. `slot-picker.test.md`), qui construit
l'expression de slot d'une tâche.

## Sélection

- **Un seul créneau** à la fois. Le choix passe par `onSlotChange(path)` → `setFilterSlot(path)`
  (`taskSlice.js`) :
  - aucun créneau filtré : le créneau choisi devient le filtre ;
  - un autre créneau choisi **remplace** le précédent ;
  - le même créneau rechoisi **retire** le filtre ;
  - l'icône Clear (`onSlotChange(null)`) vide le filtre.

  L'ancienne règle à deux créneaux est conservée en commentaire dans `setFilterSlot`.
- Pas d'accumulation, pas de répétition, pas de disable, pas de shift — toutes ces
  notions appartiennent au picker de tâche, pas au filtre.
- Le créneau choisi alimente `state.tasks.currentFilter.slots` (tableau d'au plus un chemin),
  persisté avec les autres filtres (`filter-conf.js` ; un ancien filtre persisté à deux créneaux
  est restauré avec le premier seulement).
- Le filtre s'applique par `filterSlotExpr(tasks, currentFilter, dayEquivalence)` →
  `makeFilterCombine` → `isSlotEqualOrInclude(task.slotExpr, slot, false, dayEquivalence)`.
- **Vérité unique** : ce même ensemble filtré alimente le TaskPanel et le SlotPanel
  (`task-container.jsx`), quelle que soit la vue (list ou tree) ; la configuration de vue
  ne décide que de la disposition. Aucune projection n'est appliquée au filtre.
- **Fusion today** (réglage « Fusion today », activé par défaut) : la table
  `dayEquivalence` (`useDayEquivalence()`) rend `today` équivalent à son weekday de la
  semaine courante (et `tomorrow` au suivant). Filtrer `today` montre alors aussi les tâches
  `this_week mercredi` quand today est stocké un mercredi, et inversement. Fusion désactivée,
  la table est vide : `today` ne filtre que les tâches `today`. Détail technique :
  `docs/fusion-today.md`.
- **Seconde porte d'entrée** : l'icône cible de chaque case des vues (`Slot`) pose aussi le
  filtre, sur le chemin de la case (`setFilterSlot(slot.path)`).

## Catalogue affiché

Source : `slotViewPicker(DEFAULT_CONF)` = la grille absolue de `slotViewFilter`
(`SLOTIDS_BY_LEVEL`) **augmentée**, sous `this_week`, des ancres `relatifPresent`
`today`/`tomorrow`.

Sous `this_week`, les deux familles cohabitent côte à côte :

| | jour | heure |
|---|---|---|
| `relatifPresent` | `today`, `tomorrow` | `today matin/aprem`, `tomorrow matin/aprem` |
| `relatifParent`  | `lundi`…`vendredi` | `… matin/aprem` |

Ordre dans `this_week.inner` : `today`, `tomorrow`, puis `lundi`…`vendredi`.

**Sous fusion today** (`slotViewPicker(DEFAULT_CONF, dayEquivalence)`) : les weekdays de
`this_week` équivalents à `today`/`tomorrow` sont remplacés, à leur place, par le jour roulant
(today stocké un mercredi : `lundi`, `mardi`, `today`, `tomorrow`, `vendredi` ; un vendredi,
`tomorrow`, sans équivalent, va en fin de semaine). Les cartes `today`/`tomorrow` s'intitulent
« today/mercredi » et « tomorrow/jeudi ». Le filtre enregistré est donc toujours le jour
roulant : persisté, il suit le jour courant le lendemain. Un filtre enregistré sur le weekday
équivalent (ancien filtre, icône cible) met en évidence la carte `today`. Les autres semaines
gardent tous leurs jours. Fusion désactivée ou week-end : catalogue complet.

## Sémantique des paths — divergence avec le picker de tâche

Les ancres relatives utilisent des **paths standalone** :

| créneau | path picker **filtre** | path picker **tâche** |
|---|---|---|
| today | `today` | `this_month this_week today` |
| today matin | `today matin` | `this_month this_week today matin` |
| tomorrow matin | `tomorrow matin` | `this_month this_week tomorrow matin` |
| lundi | `this_month this_week lundi` | `this_month this_week lundi` |

Raison : le filtre **matche** un `task.slotExpr` existant (où une tâche `relatifPresent`
est stockée en forme nue `today`), il ne **sauvegarde** pas une expression localisée. Les
weekdays `relatifParent`, eux, conservent leurs paths absolus dans les deux pickers.

## Rendu

Aligné sur le picker de tâche (`SlotSelect`) :

- non sélectionné : `bg-gray-100 hover:bg-gray-50` (carte grise délimitée) ;
- sélectionné : `bg-blue-400 hover:bg-blue-300` ;
- largeur/hauteur : `min-w-[8.5em] min-h-[5.5em]`, disposition `flex flex-row` au niveau
  des enfants de `this_week`.

- la date du créneau est affichée en clair à côté du nom pour un mois (`MM/AAAA`) ou une
  semaine (`JJ/MM/AAAA`), dans une infobulle au survol du nom pour un jour (`JJ/MM/AAAA`)
  (`SlotTitle`) ; aucune date au niveau heure.

`SlotPickerCard` ne gère **ni ancêtre** (pas de dégradé bleu sur la remontée) **ni
disable** — uniquement les deux états ci-dessus.
