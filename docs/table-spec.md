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
  comparé sur le premier créneau d'une tâche multiple). Deux tâches sans créneau sont de même créneau.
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
- Si le déplacement n'aurait aucun effet visible, aucune écriture n'est faite.

### Retour visuel

- Pendant le glissement, une ligne survolée est surlignée si, et seulement si, y lâcher la poignée
  réordonnerait la tâche.
- Une ligne qui n'est pas une cible valide (autre créneau, autre groupe, la ligne déplacée) n'est
  pas surlignée.

### Limites connues

- Plusieurs tâches d'un même créneau sans `order` valent toutes 999 : il n'y a pas de place entre
  elles, les réordonner entre elles est ignoré. Les tâches créées dans l'application reçoivent un
  `order` distinct (nombre de tâches + 1) ; seules des données anciennes sont concernées.
- Les cases de la vue par créneau (`slot.jsx`) trient par `order` brut, alors que la table traite
  un `order` nul comme 999 : un `order` nul s'y place en tête de la case. Incohérence à harmoniser.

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
| Cible et voisin ex aequo | aucun (pas de place entre deux valeurs égales) |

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
- **04/12/2026** — correctif : deux créneaux vides ou désactivés sont ex aequo, les tâches sans
  créneau se trient donc par `order`.

---

## Couverture de test

| Règle | Niveau |
|---|---|
| Calcul de l'`order` (monter, descendre, bords, 0, nul, ex aequo) | unitaire — `getTaskMoveOrder` |
| Autre créneau, hors zone de tri, soi-même : ignoré | unitaire — `getTaskMoveOrder` |
| Tâches sans créneau, créneaux vides ou `disable` | unitaire — `slotCompare`, `taskCompare` |
| Monter / descendre avec le geste réel | E2E — `11-reordonner-table.pw.test.ts` |
| Surlignage des cibles valides | visuel uniquement |
| Réordonnancement avec regroupement actif | unitaire uniquement (pas d'E2E) |
