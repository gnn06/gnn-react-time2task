# Spécifications fonctionnelles — Vue table des tâches

La **vue table** liste les tâches du panneau de droite, une ligne par tâche. Elle présente le
même ensemble de tâches que les vues par créneau (cf. `slot-view-spec.md`, « Vérité unique »)
et n'en change que la disposition.

La **table de loi** énonce les décisions, une règle atomique par ligne — chaque règle peut être
violée par une implémentation, donc testée. Le **détail** en donne les justifications. En cas de
doute, la table de loi fait foi.

---

## Vocabulaire

> Définitions du modèle. Elles clarifient, elles ne décident pas.

- **Poignée** : l'icône ⋮⋮ en début de ligne. C'est le seul point d'attache du glisser-déposer.
- **Cible de dépôt** : l'endroit où la poignée est lâchée. Deux familles : un **créneau** du panneau
  des créneaux, ou une **ligne** de la table.
- **Zone de tri** : l'ensemble des lignes entre lesquelles une tâche peut être réordonnée. Sans
  regroupement, c'est toute la table ; avec un regroupement, c'est le groupe de la ligne.
- **Même créneau** : deux tâches dont les créneaux sont ex aequo pour le tri (`slotCompare` = 0,
  comparé, pour une tâche multiple, sur son créneau représentatif : celui qui contient le présent, sinon le
  premier, créneaux désactivés exclus). Le même créneau
  représentatif sert au regroupement par niveau. Deux tâches sans créneau sont de même créneau.
- **Order** : nombre qui départage les tâches d'un même créneau. Une tâche sans `order` vaut 999
  pour le tri, ce qui la range en fin de son créneau.

---

## Table de loi

### Ordre d'affichage

- Les lignes sont triées par créneau, puis par `order` croissant à l'intérieur d'un même créneau.
- Une tâche sans `order` vaut 999 : elle passe après les tâches qui en ont un.
- Les tâches sans créneau sont triées par `order` comme les autres.
- Deux créneaux vides, ou deux créneaux désactivés (`disable`), sont ex aequo.

### Glisser-déposer : deux cibles pour une poignée

- Lâcher la poignée sur un créneau du panneau des créneaux affecte ce créneau à la tâche
  (comportement existant, inchangé).
- Lâcher la poignée sur une ligne de la table réordonne la tâche.
- Le choix entre les deux ne dépend que de la cible : il n'y a pas de mode à activer.

### Réordonnancement

- Une tâche ne se réordonne qu'avec une tâche de même créneau : lâcher sur une ligne d'un autre
  créneau est ignoré, rien ne change.
- Avec un regroupement (Mois, Semaine, Jour, Heure, Activité), le réordonnancement n'a lieu qu'à
  l'intérieur du groupe : lâcher sur une ligne d'un autre groupe est ignoré.
- En descendant (la cible est après la tâche), la tâche se place juste après la cible.
- En montant (la cible est avant la tâche), la tâche se place juste avant la cible.
- Lâcher une tâche sur elle-même ne change rien.
- Le réordonnancement ne modifie que l'`order` de la tâche déplacée ; son créneau n'est jamais touché.
- Quand il y a de la place entre la cible et son voisin dans le créneau (ou que la cible est en bout
  de créneau), seule la tâche déplacée est écrite.
- Quand le voisin est ex aequo avec la cible (typiquement plusieurs tâches sans `order`), il n'y a pas
  de valeur entre les deux : les tâches du créneau, dans la zone de tri, sont renumérotées 1..n dans
  l'ordre obtenu après le déplacement, et seules celles dont l'`order` change sont écrites.

### Retour visuel

- Pendant le glissement, une ligne survolée est surlignée si, et seulement si, y lâcher la poignée
  réordonnerait la tâche.
- Une ligne qui n'est pas une cible valide (autre créneau, autre groupe, la ligne déplacée) n'est
  pas surlignée.

### Limites connues

- La renumérotation ne porte que sur la zone de tri : avec un regroupement, les tâches du même créneau
  rangées dans un autre groupe ne sont pas renumérotées. Leur `order` peut alors coïncider avec celui
  d'une tâche renumérotée, ce qui n'a d'effet que dans les cases de la vue par créneau, qui réunissent
  les groupes.

---

## Détail et justifications

### Pourquoi limiter le tri au même créneau

Le tri se fait d'abord par créneau, puis par `order`. Changer l'`order` d'une tâche par rapport à
une tâche d'un autre créneau ne changerait donc rien à l'affichage : le créneau domine. Déposer sur
une ligne d'un autre créneau pourrait en revanche être compris comme « mets-la dans ce créneau »,
mais ce serait mélanger deux actions. L'affectation de créneau a déjà sa cible dédiée : le panneau
des créneaux.

### Pourquoi une seule poignée

Deux gestes distincts auraient demandé une colonne de plus ou une seconde poignée. Les deux cibles
sont de natures différentes (un créneau, une tâche) et se distinguent sans ambiguïté : l'identifiant
déposé est celui d'une tâche de la table, ou un chemin de créneau.

### Calcul du nouvel `order`

L'`order` est un nombre réel : une tâche s'insère entre deux voisines en prenant la moyenne de leurs
`order`, sans renuméroter les autres. Le voisin se cherche parmi les tâches de même créneau de la
zone de tri, jamais parmi toutes les lignes affichées.

| Situation | Nouvel `order` |
|---|---|
| Entre la cible et son voisin | moyenne des deux |
| En descendant, cible en dernier de son créneau | `order` de la cible + 1 |
| En montant, cible en premier de son créneau | `order` de la cible − 1 |
| Voisin ex aequo avec la cible | renumérotation 1..n des tâches du créneau (voir ci-dessous) |

Entre deux valeurs égales il n'existe pas de moyenne qui les départage. C'est le cas des tâches
anciennes sans `order` (toutes à 999) : le déplacement renumérote alors les tâches du créneau dans
l'ordre obtenu, et n'écrit que celles dont l'`order` change. Les ordres sont ensuite tous distincts,
et les déplacements suivants retombent sur le cas d'une seule écriture. En bout de créneau il n'y a
pas de voisin : une tâche sans `order` placée en dernier ou en premier prend `999 ± 1`, sans renumérotation.

`order` = 0 est un ordre ordinaire, pas une absence : monter en tête donne `cible − 1`, qui reste
correct avec 0 ou des valeurs négatives.

### Zone de tri et regroupement

La zone de tri est fournie par la table à chaque ligne et voyage avec la cible de dépôt. Le
surlignage et le dépôt s'appuient donc sur la même liste : ce qui est surligné est exactement ce
qui est accepté.

---

## Historique

> Journal des décisions datées. Chaque règle en vigueur vit dans la Table de loi.

- **04/12/2026** — la table se réordonne par glisser-déposer : même poignée que l'affectation de
  créneau, tri limité au même créneau et à la zone de tri (groupe), surlignage des cibles valides.
- **04/12/2026** — tâches sans `order` (ou à `order` identiques) réordonnables : renumérotation du
  créneau quand il n'y a pas de place entre la cible et son voisin.
- **04/12/2026** — les cases de la vue par créneau et la table partagent la même règle d'ordre
  (`taskCompareOrder`) : une tâche sans `order` passe après les autres, aussi dans les cases.
- **04/12/2026** — correctif : deux créneaux vides ou désactivés sont ex aequo, les tâches sans
  créneau se trient donc par `order`.

---

## Couverture de test

| Règle | Niveau |
|---|---|
| Calcul de l'`order` (monter, descendre, bords, 0, nul) | unitaire — `getTaskMovePatches` |
| Renumérotation en cas d'ex aequo, écriture des seules tâches modifiées | unitaire — `getTaskMovePatches` |
| Autre créneau, hors zone de tri, soi-même : ignoré | unitaire — `getTaskMovePatches` |
| Tâches sans créneau, créneaux vides ou `disable` | unitaire — `slotCompare`, `taskCompare` |
| Monter / descendre avec le geste réel | E2E — `11-reordonner-table.pw.test.ts` |
| Tâches sans `order`, nouvel ordre conservé après rechargement | E2E — `11-reordonner-table.pw.test.ts` |
| Surlignage des cibles valides | visuel uniquement |
| Réordonnancement avec regroupement actif | unitaire uniquement (pas d'E2E) |
