# Idéation — décaler de plusieurs crans en une seule action

Besoin : après un week-end ou des vacances, « Démarrer Créneau… » doit être ouvert autant de fois qu'il y a de jours
(ou de semaines, de mois) à décaler. On veut une seule action.

Cartes du backlog liées : « Pouvoir shifter de 3 jours d'un coup », « statuer sur gestion week-end », use case rare
« retour de vacances : shifter de 2 ou 3 semaines ».

## Décisions (21/12/2026)

- **Sens** : valider avec N crans = valider N fois de suite avec 1 cran. Une ancre décalée de k recule à
  `max(k − N, −1)` (plancher `- 1` inchangé), les répétitions (`every`, `chaque`) se comportent comme après N
  roulements, le snapDate avance de N périodes. L'aperçu montre le résultat final.
- **Valeur proposée** : l'écart entre le snapDate du niveau et la date réelle, modifiable (option b).
- **Unité** : jours calendaires (comportement existant) : vendredi → lundi = 3 crans. Une tâche `tomorrow` posée un
  vendredi devient `today - 1` le lundi.
- **Niveaux** : jour, semaine et mois. Une action par niveau (pas d'enchaînement jour + semaine + mois).
- **Appels backend** : indépendants de N (cf. analyse ci-dessous).

## Analyse — appels à l'API

Aujourd'hui, à la validation (`action-shift.jsx`, `handleShiftConfirm`) :
- un `PATCH /tasks?id=eq.<id>` par tâche **modifiée** (`taskShiftFilter` ne renvoie que les tâches dont le créneau
  change) ;
- un `POST /SnapDates` (upsert) ;
- chaque mutation invalide sa liste (`Tasks`, `SnapDates`) : RTK Query recharge la liste.

Décaler de N crans à la main revient à N validations : N × (tâches modifiées) `PATCH` + N `POST /SnapDates`.

Avec la composition faite dans la couche data (`taskShiftFilter` et `shiftDate` reçoivent le nombre de crans), le
résultat final est calculé une fois, en mémoire, avant tout appel : **un `PATCH` par tâche modifiée et un seul
`POST /SnapDates`, quel que soit N**. Une tâche qui change à chaque cran n'est écrite qu'une fois ; une tâche qui
revient à son état initial n'est pas écrite.

Hors de ce sujet (comportement existant gardé) :
- regrouper les `PATCH` en un seul appel (upsert en tableau ou fonction RPC PostgREST) ;
- atomicité : si un `PATCH` échoue, le snapDate est quand même mis à jour.

## Décisions complémentaires (21/12/2026)

- Écart nul ou négatif : N proposé = 1.
- snapDate absent : comportement existant (date par défaut enregistrée, sans décalage).
- Écart en semaines : du lundi du snapDate au lundi de la semaine réelle ; en mois : du mois du snapDate au mois réel.

Idéation déclarée aboutie le 21/12/2026. Spec : `docs/slot-model-spec.md`, § 8 « Roulement de plusieurs crans ».

## Feuille de route

3. Fin d'évolution : couverture de test vs spec, E2E complets, changelog, report de ce fichier puis suppression.

## Historique

- 21/12/2026, branche `ccr-cbecd8a6-bwx00x` : étape 1, champ « Nombre de crans » dans « Démarrer Créneau »
  (`branchShiftTimes`, `taskShiftFilter` et `getSnapDateToSave` / `shiftDate` avec nombre de crans) ; correction de
  `_getBranchPreviousOrShift` (plus de `shift: 0` produit) ; test visuel validé.
- 21/12/2026, branche `ccr-cbecd8a6-bwx00x` : étape 2, nombre de crans proposé selon l'écart entre le snapDate et la
  date réelle (`getShiftCountProposal`), recalculé à l'ouverture, au changement de niveau et à la saisie du snapDate ;
  test visuel validé.
