# Spécification — Modèle de données des créneaux (`slotExpr`)

> Statut : **modèle validé** (conception 2026-06-16/17). Décrit la cible.
> Périmètre d'implémentation immédiat : ajout de l'ancre **jour** `relatifPresent`
> (`today`/`tomorrow`). Compléments `relatifParent` semaine (`semaine N du mois`) et
> famille `absolu` (mars, jour de l'année…) : **prévus**, même patron, hors premier
> build. Voir § « Périmètre ».

## 1. Invariant fondamental

Un créneau se décrit par une **ancre** (qui se localise seule) éventuellement
**raffinée** par des **compléments** (positions dans la période parente). Plusieurs
familles coexistent en permanence : aucune n'est déductible des autres.

- Le `relatifPresent` (`today`, `this_week`, `this_month`) exprime des tâches
  *roulantes* ancrées au présent.
- Le `relatifParent` (`lundi..vendredi`, à venir `semaine N du mois`, `matin/aprem`)
  est **indispensable** pour la récurrence verrouillée au calendrier
  (`every 1 this_week mardi` = « chaque mardi ») — impossible à exprimer en
  `relatifPresent` (une ancre relative au présent n'a pas d'identité calendaire).
- Le `absolu` (futur : `mars`, `semaine N de l'année`, `jour N de l'année`) pinne un
  point **fixe** du calendrier civil.

Conséquence : **pas de migration, pas de réduction** d'une famille vers une autre.

## Glossaire
forme localisé = this_month this_week mardi. On garde les slot parent.

## 2. Deux rôles, trois familles

Chaque identifiant joue l'un de deux **rôles** :

| Rôle | Position | Se localise… | Familles |
|---|---|---|---|
| **Ancre** | en tête, auto-localisante | toute seule | `relatifPresent` (réf = maintenant, **roule**) · `absolu` (réf = année, **fixe**) |
| **Complément** | sous une ancre/complément | dans son parent | `relatifParent` (réf = la période parente) |

Critère `relatifParent` vs `absolu` — **quel est le parent ?**
- parent **relatif / sélectionnable** (semaine, jour, mois) → `relatifParent` :
  « jour **de la** semaine » (`mardi`), « semaine **du** mois », « heure **du** jour ».
- parent = **l'année** (cadre fixe) → `absolu` : « mois **de l'année** » (`mars`),
  « semaine **de l'année** », « jour **de l'année** ».

Comportement au roulement (§ 8) : `relatifPresent` roule ; `absolu` est fixe ;
`relatifParent` ne roule pas par lui-même (il suit son parent).

## 3. Niveaux et identifiants

| Niveau | `relatifPresent` *(ancre, roule)* | `relatifParent` *(complément)* | `absolu` *(ancre, fixe — futur)* |
|---|---|---|---|
| 1 — Mois | `this_month - 1`, `this_month`, `next_month` (=`this_month + 1`) | — | `mars` (mois de l'année) |
| 2 — Semaine | `this_week - 1`, `this_week`, `next_week` (=+1), `following_week` (=+2) | `semaine1..N` **du mois** *(prévu)* | `semaine N` **de l'année** |
| 3 — Jour | `today - 1`, `today`, `tomorrow` (=`today + 1`) | `lundi`…`vendredi` (**de la** semaine) | `jour N` **de l'année** |
| 4 — Heure | — | `matin`, `aprem` (**du** jour) | — |

- `tomorrow` est l'**alias** de `today + 1`, comme `next_week` = `this_week + 1` et
  `following_week` = `this_week + 2`.
- **Période précédente** : `today - 1` (la veille), `this_week - 1` (la semaine précédente), `this_month - 1` (le
  mois précédent). C'est un créneau comme un autre (ni corbeille, ni créneau spécial) ; il est produit par le
  roulement (§ 8) et peut être saisi. Usage : le matin, après « Démarrer Jour », les tâches `today` de la veille sont
  en `today - 1` ; on les voit comme telles, puis on les réaffecte ou on les supprime.
- Une ancre `absolu` peut elle aussi porter des compléments `relatifParent`
  (`mars semaine1 lundi` = le 1ᵉʳ lundi de mars).

## 4. Ossature d'une expression

> **Exactement UNE ancre en tête** (`relatifPresent` ou `absolu`), au niveau du grain
> le plus grossier que l'on veut localiser, **suivie de 0..n compléments
> `relatifParent`** aux niveaux plus fins, dans l'ordre des niveaux croissants.

- `multi` (plusieurs valeurs au même niveau) autorisé **à tout rang** : ancres
  (`this_week next_week`) comme compléments (`this_week mardi jeudi`, `this_week today mardi`).
- `today`/`tomorrow` (`relatifPresent` niveau jour) sont des **feuilles localisées** sous
  l'ancre courante : `this_month this_week today` (et non une racine autonome). Dans le
  slot-picker ils se comportent comme un weekday (raffinage de `this_week`, multi avec
  `mardi`). `branchComplete` localise déjà une forme nue `today` → `this_month this_week today`.
- `every N` (récurrence) porté par **l'ancre**, à **tout niveau**.
- `+ n` (shift) porté par **l'ancre** `relatifPresent`.

### Représentation AST (`slot-branch.js`)

- `branch` = `{ value:[anchorId, ...compléments], shift?, repetition?, flags? }`
- `multi` = `{ type:'multi', value:[branch, …] }`
- `anchorId` = chaîne en tête ; compléments = chaînes ou sous-`branch`/`multi`.

## 5. Règles de validité (complétude)

1. **Une seule ancre**, en tête. Jamais deux ancres dans une même branche linéaire
   (interdit : `this_week today`).
2. **Un complément `relatifParent` n'est jamais seul** : il exige au-dessus un slot
   localisé du niveau parent, en chaîne descendante contiguë.
   - `mardi` seul est **incomplet** → normalisé en préfixant l'ancre courante
     (`branchComplete` : `mardi` → `this_week mardi`).
3. **Pas de saut de niveau** dans la chaîne de compléments.
4. **`multi` homogène** *au sein d'une branche* : un `multi` complément regroupe des
   éléments de **même niveau**. `today`/`tomorrow` (`relatifPresent` jour) peuvent figurer
   dans le `multi` niveau jour aux côtés des weekdays `relatifParent` (`this_week today mardi`) :
   c'est l'unique cas toléré de feuille `relatifPresent` en position de complément.
5. `+ n` et `every N` **uniquement sur l'ancre**.
6. **Pas d'alternatives imbriquées** : dans une tâche multiple, aucun créneau ne contient un autre (ni ne le
   répète). Affiner une tâche **remplace** son créneau, sans mémoire du créneau précédent : la seule expression
   valide est `this_week mercredi`. Un créneau A est **englobant** s'il contient un autre créneau B de la même
   tâche (B égal à A ou plus précis sur le même chemin : `this_week` englobe `this_week vendredi`) ;
   `this_week lundi` et `this_week mardi` sont disjoints. `this_week | this_week mercredi` est **hors limite** et
   n'est jamais enregistré :
   - le sélecteur de créneau et le glisser-déposer d'une tâche sur une case (`slotExprAdd`) ne peuvent pas le
     produire : leur arbre de créneaux ne représente pas un créneau englobant ;
   - la saisie libre (fenêtre de la tâche, création ou modification) reste permise, mais l'expression est
     normalisée à l'enregistrement en ne gardant que les créneaux les plus précis (`slotExprRemoveContaining`,
     `slot-expr.js`) : `this_week | this_week mercredi` est enregistrée `this_month this_week mercredi`. Les
     créneaux désactivés ne sont pas concernés.

   Les traitements qui lisent les créneaux d'une tâche (vues, table, prochain créneau…) n'ont donc pas à gérer ce
   cas. Une tâche ancienne enregistrée sous cette forme est corrigée dès qu'on la rouvre et qu'on valide.

   ÉCART CONNU : la normalisation ignore la répétition. Si le créneau englobant porte `every`, il est retiré et la
   répétition est perdue (`every 1 this_week | this_week mercredi` est enregistrée `this_month this_week mercredi`).
   Une répétition dans la chaîne d'un créneau unique n'est pas concernée (`every 2 this_month this_week mercredi`
   est conservée). Non corrigé tant que l'usage n'a pas montré que ce cas se produit ; correction envisagée :
   exclure les créneaux répétés de la normalisation, comme les créneaux désactivés.

## 6. Shift et alias

| Ancre | Shift | Alias |
|---|---|---|
| `this_month` | `this_month + n` | `next_month` = `this_month + 1` |
| `this_week` | `this_week + n` | `next_week` = +1, `following_week` = +2 |
| `today` | `today + n` | `tomorrow` = `today + 1` |

- **Décalage négatif** : toute forme `± n` est lisible, il n'y a pas d'expression invalide (`tomorrow - 1` = `today`,
  `next_week - 1` = `this_week`). Forme unique : un décalage positif est porté par la dernière ancre nommée
  (`today + 2` → `tomorrow + 1`), un décalage négatif par la première (`tomorrow - 2` → `today - 1`).
- Seul `- 1` a un sens produit (la période précédente, § 3) ; aucune règle ne produit `- 2`.

- Les ancres `relatifPresent` sont routées par le **chemin shift** (offset ouvert),
  **pas** par un cycle fermé. En particulier `today`/`tomorrow` **ne sont pas** dans
  `SLOTIDS_BY_LEVEL['3']` (qui reste le cycle des 5 jours) ; sinon `next(tomorrow)`
  renverrait `lundi`.
- Les compléments `relatifParent` sont des **cycles fermés** indexés (`lundi..vendredi`
  = 1..5 ; `matin/aprem` = 1..2 ; à venir `semaine1..N`).

## 7. Récurrence (`every N`)

- Portée par l'ancre, sens « toutes les N périodes du niveau de l'ancre » :
  `every 2 today` (2 jours), `every 2 this_week` (2 semaines), `every 2 this_month`
  (2 mois).
- Combinée à un complément, répète **le motif complet** :
  - `every 1 this_week mardi` = chaque mardi
  - `every 2 this_week vendredi` = un vendredi sur deux
  - `every 1 this_month semaine1 lundi` = le 1ᵉʳ lundi de chaque mois *(futur)*

## 8. Roulement — « Démarrer Mois / Semaine / Jour »

Chaque niveau possède un **snapDate** (date calendaire concrète de son ancre
`relatifPresent` courante) et un déclencheur de roulement explicite.

| Déclencheur | Effet sur les ancres `relatifPresent` du niveau | snapDate | Autres |
|---|---|---|---|
| Démarrer Mois | `next_month`→`this_month`, `this_month + n`→`+ (n-1)`, `this_month`→`this_month - 1`, `this_month - 1` reste (plancher) | mois + 1 | inchangés |
| Démarrer Semaine | `next_week`→`this_week`, `following_week`→`next_week`, … `this_week`→`this_week - 1`, `this_week - 1` reste (plancher) | semaine + 7 j | inchangés |
| Démarrer Jour | `tomorrow`→`today`, `today + n`→`+ (n-1)`, `today`→`today - 1`, `today - 1` reste (plancher) | jour + 1 j | inchangés |

**Règle clé — `branchShift` conscient de la famille** : un roulement de niveau L roule
uniquement les ancres **`relatifPresent`** de niveau L. Il **ne touche jamais** les
compléments `relatifParent` ni les ancres `absolu`, même de même niveau. En
particulier « Démarrer Jour » roule `today`/`tomorrow` mais laisse `lundi..vendredi`
**fixes** (sinon `mardi`→`lundi` casserait « chaque mardi »).

**Période précédente et plancher** : au roulement de son niveau, l'ancre courante passe en `- 1` (la période
précédente, § 3), qui ne recule plus : le plancher redate à la période précédente les tâches plus anciennes, comme
`today` les redatait au jour courant avant la période précédente.

- **Suite du chemin gardée** : seule l'ancre du niveau roulé change, tout ce qui suit est gardé tel quel, ancres plus
  fines comprises — `today aprem` → `today - 1 aprem`, `this_week mardi` → `this_week - 1 mardi`,
  `this_week today` → `this_week - 1 today`, `this_month this_week mardi` → `this_month - 1 this_week mardi`.
  L'emboîtement des créneaux (une ancre plus fine qui suit le présent sous une période passée) n'est pas géré à ce
  stade.
- **Répétitions** : `every N today`, `every N this_week`, `every N this_month` et `chaque …` gardent leur
  comportement (§ 7) ; ils ne passent jamais en `- 1`. La répétition vaut pour toute la suite de sa branche : dans
  `chaque this_month this_week lundi`, le `this_week` reste au roulement semaine. Dans une tâche multiple, seule la
  branche non répétée passe en `- 1` (`today every 1 this_week jeudi` → `today - 1 every 1 this_week jeudi`).
- **Tâches faites** : elles roulent aussi, comme les autres.

### Roulement de plusieurs crans

Après un week-end ou des vacances, un seul « Démarrer » roule le niveau de **N crans**.

- **Sens** : rouler de N crans = rouler N fois de suite d'un cran. Une ancre `relatifPresent` du niveau décalée de k
  recule à `max(k − N, −1)` (`today + 5` avec N = 3 → `today + 2` ; `tomorrow` avec N = 3 → `today - 1`) ; le
  plancher `- 1` est inchangé. Les répétitions (`every N`, `chaque`) donnent le résultat de N roulements successifs.
  Le snapDate avance de N périodes (N jours, N × 7 jours, N mois).
- **Tous les niveaux** : jour, semaine et mois. Une action roule un seul niveau (pas d'enchaînement jour + semaine +
  mois).
- **Unité du jour** : le jour calendaire, week-end compris : d'un snapDate vendredi à un lundi, N = 3. Une tâche
  `tomorrow` posée un vendredi devient donc `today - 1` le lundi.
- **N proposé** : l'écart entre le snapDate du niveau et la date réelle, modifiable par l'utilisateur :
  - jour : nombre de jours du snapDate à la date réelle ;
  - semaine : nombre de semaines du lundi du snapDate au lundi de la semaine réelle ;
  - mois : nombre de mois du mois du snapDate au mois réel.
  Si l'écart est nul ou négatif (déjà démarré, snapDate dans le futur), N proposé = 1. N est proposé à l'ouverture
  de la boîte et au changement de niveau, avec la date cible correspondante.
- **Boîte « Démarrer Créneau »** : la date de départ (snapDate du niveau, dernier démarrage) est en lecture seule ; la
  date cible (le snapDate après validation) et N sont modifiables et se recalculent l'un l'autre :
  - changer la date cible recalcule N = écart entre la date de départ et la date cible (mêmes unités que N
    proposé) ; la date saisie est ramenée à sa période (le lundi de sa semaine, son mois) ; une date cible égale ou
    antérieure à la date de départ donne N = 0, la date saisie est gardée ;
  - changer N recalcule la date cible = date de départ + N périodes ; N = 0 garde la date cible saisie ; une saisie
    de N vide ou négative vaut 0 ;
  - un libellé explique N = 0 : « 0 : enregistre la date cible sans décaler les tâches ».
- **Validation** : le snapDate enregistré est la date cible affichée. N ≥ 1 : les tâches roulent de N crans.
  N = 0 : aucune tâche n'est écrite (correction du snapDate sans décalage, y compris vers une date antérieure).
- **snapDate absent** : comportement existant gardé : la validation enregistre la date par défaut (la période
  courante), affichée comme date cible non modifiable, sans tenir compte de N.
- **Aperçu** : la boîte de confirmation montre, pour chaque tâche modifiée, le créneau avant et le créneau après les
  N crans (pas les étapes intermédiaires). L'aperçu est toujours affiché, à hauteur fixe avec défilement (« Aucune
  tâche à décaler » s'il est vide), et le message réserve deux lignes : la boîte, centrée, ne change pas de hauteur
  quand N ou la date cible changent.
- **Écritures** : le résultat final est calculé avant tout appel : une écriture par tâche dont le créneau final
  diffère du créneau initial (une tâche qui revient à son créneau de départ, comme `every 2 today` sur 2 crans,
  n'est pas écrite), et une seule écriture du snapDate, quel que soit N. Roulé de N crans à la main, c'était N fois
  ces écritures.
- **Réalisation** : `branchShiftTimes` enchaîne N fois `branchShift` sur l'arbre ; `taskShiftFilter`,
  `getSnapDateToSave` / `shiftDate` reçoivent le nombre de crans ; `getShiftCountProposal` calcule N proposé ; dans
  la boîte, `getShiftCountForTarget` (N depuis la date cible), `getTargetDateForCount` (date cible depuis N),
  `normalizePeriodDate` (date ramenée à sa période) et `parseShiftCount` (saisie de N), sur `getPeriodGap` (écart
  en périodes).
  Condition : un roulement ne produit jamais de `shift: 0` (`tomorrow + 1` → `tomorrow`, sans décalage), sinon le
  cran suivant sur l'arbre ne reculerait plus ; un test vérifie que N crans donnent le même résultat que N roulements
  successifs relus depuis l'expression.
- **Limites connues** (comportement existant gardé) : une écriture par tâche (pas d'appel groupé) ; pas
  d'atomicité : si l'écriture d'une tâche échoue, le snapDate est quand même enregistré.
- **Règles écartées** : jours ouvrés (le week-end compte, une tâche `tomorrow` d'un vendredi n'est pas lue comme
  « lundi ») ; enchaîner jour, semaine et mois en une seule action.
- **Hors périmètre** : regrouper les écritures en un appel (upsert en tableau ou RPC), l'atomicité du roulement.

## 9. Projection entre familles (via snapDate)

Le snapDate de niveau est le **pont** : connaissant la date concrète de
`today`/`this_week`/`this_month`, on projette une ancre `relatifPresent` vers son nom
calendaire (`today` → `mercredi`, `this_month` → `janvier`) et réciproquement. C'est un
**service d'affichage** ; il ne modifie pas le stockage.

**Invariant — les compléments `relatifParent` n'ont pas de snapDate propre.**
`lundi`…`vendredi` (niveau 3) dérivent leur date concrète du snapDate `this_week` :
`lundi` = lundi de `this_week`, `mardi` = `this_week` + 1 j, etc. Il n'existe pas de
ligne `{slotid:'lundi'}` en DB. Seules les **ancres `relatifPresent`** ont une entrée
dans `SnapDates` (`this_month`, `this_week`, `today`). C'est cohérent avec le fait que
le roulement ne porte que sur les ancres (§ 8).

**Date de la période précédente** : `today - 1` est la veille du `today` stocké, `this_week - 1` le lundi de la
semaine précédant `this_week`, `this_month - 1` le mois précédant `this_month`. Une période précédente n'a pas de
prochain créneau (elle est passée) : la colonne « Prochain créneau » de la table reste vide.

> L'affichage des familles dans chaque vue (arbre / liste) et l'UI de sélection
> (relatifPresent vs relatifParent vs absolu) font l'objet d'une spec séparée —
> **à concevoir**.

## 10. Ordre des créneaux (tri)

Le tri compare deux expressions **niveau par niveau**, du plus grossier au plus fin
(`branchCompare`, `slot-branch++.js`). Deux règles le complètent.

**Règle de famille — le `relatifPresent` ouvre le niveau.** À niveau égal, la famille
tranche **avant** le poids (`getSlotIdFamilyRank`, `slot-id.js`) :

| Rang | Famille | Niveau 3 |
|---|---|---|
| 0 | joker | `day` |
| 1 | `relatifPresent` | `today - 1` < `today` < `tomorrow` |
| 2 | `relatifParent` | `lundi` < … < `vendredi` |

Elle est **nécessaire** au niveau jour : les deux familles y partagent l'échelle de
`weight` (`today` = `lundi` = 1), donc le poids seul ne les départage pas. Les tâches
roulantes — les plus urgentes — ouvrent ainsi la liste :

```
today - 1 matin < today - 1 aprem < today - 1
  < today matin < today aprem < today
    < tomorrow matin < tomorrow aprem < tomorrow
      < lundi matin < … < vendredi
```

`today` **n'est pas converti** en son weekday réel : aucune lecture de `snapDates`, donc
l'ordre est déterministe et ne se réorganise pas au « Démarrer Jour » (§ 8). C'est le
corollaire de l'invariant § 1 (pas de réduction d'une famille vers une autre) et du refus
de la projection pour l'affichage.

> Aux niveaux 1, 2 et 4, une seule famille est en jeu (ou le joker face à une ancre) :
> la règle y est neutre et l'ordre reste celui de `weight`, décalage compris : `this_week - 1` < `this_week`,
> `this_month - 1` < `this_month`.

**Règle de profondeur — le précis passe avant l'imprécis.** À poids égal, la branche qui
se prolonge d'un niveau vient en premier :

| | Ordre |
|---|---|
| niveau 4 | `today matin` < `today aprem` < `today` |
| niveau 3 | `this_week lundi` < … < `this_week vendredi` < `this_week` |
| niveau 2 | `this_month this_week` < `this_month` |

Lecture : **un slot sans complément est dû avant la fin de son conteneur**, donc son
échéance est plus tardive que celle de n'importe quel complément — il *ferme* son bloc.
La formulation vaut aux quatre niveaux et pour les deux familles.

> Le besoin de mettre en avant les tâches **non encore placées** (`today` sans heure)
> relève d'un **filtre** (« tâche imprécise »), pas du tri.

**Slots exclus du tri** : un slot `disable` est renvoyé en dernier ; un `multi` est trié
sur un seul de ses slots (le slot courant s'il en fait partie, sinon le premier).

## 11. Exemples canoniques

| Expression | Ancre | Compléments | Sens |
|---|---|---|---|
| `this_month` | this_month *(relPresent)* | — | ce mois |
| `next_month` | this_month +1 | — | le mois prochain |
| `this_week` | this_week | — | cette semaine |
| `this_week mardi` | this_week | mardi *(relParent)* | mardi de cette semaine |
| `this_week mardi jeudi` | this_week | multi(mardi, jeudi) | mardi et jeudi |
| `this_week mardi matin` | this_week | mardi, matin | mardi matin |
| `today` | today | — | aujourd'hui (roulant) |
| `tomorrow` | today +1 | — | demain (roulant) |
| `today matin` | today | matin | matin du jour roulant |
| `today tomorrow` | multi(today, today+1) | — | aujourd'hui et demain |
| `every 1 this_week mardi` | this_week (×1) | mardi | chaque mardi |
| `every 2 today` | today (×2) | — | tous les 2 jours |
| `this_month semaine1 lundi` *(futur)* | this_month | semaine1, lundi | 1ᵉʳ lundi du mois |
| `mars semaine1 lundi` *(futur)* | mars *(absolu)* | semaine1, lundi | 1ᵉʳ lundi de mars |

## 12. Périmètre d'implémentation

**Build immédiat — ancre jour `relatifPresent` `today`/`tomorrow`** :
- `slot-id.js` : `today`/`tomorrow` niveau 3, routés chemin **shift** (hors cycle des
  weekdays) ; `weight` ; `getSlotIdCurrent(3)` conscient de la famille.
- `slot-branch.js` : `_branchAlias` → `today + 1` ⇒ `tomorrow`.
- `slot-date.js` : **snapDate jour** (`getDefaultDates`, `getDate` niveau 3,
  `shiftDate('day')`).
- `slot-branch++.js` / `action-shift.jsx` : `branchShift` **conscient de la famille**
  + **« Démarrer Jour »** (3ᵉ option).
- TDD : shift/alias/récurrence sur `today`, snapDate jour, roulement jour ;
  **non-régression** des formes `relatifParent` (multi, `every N this_week mardi`).

**Période précédente — limites et règles écartées** :
- jours de week-end, dont `today - 1` un lundi : avec le filtre `today`, la veille (un dimanche) n'a pas de case en
  vue ligne et « Voir autour » ne la montre pas ;
- une règle propre aux heures de la veille (`today - 1 aprem` → `today - 1`) a été écartée : pas de règle tant que
  l'usage ne l'a pas montrée ;
- emboîtement des créneaux : non géré (§ 8, `this_week today` → `this_week - 1 today`).

**Hors périmètre de cette spec** : représentation dans les vues + UI du sélecteur.

## Voir aussi

- `docs/slot-view-spec.md` — affichage des slots (vues arbre / liste)
- `docs/next-slot.md` — calcul du prochain créneau (`getSlotNextPrev`)
