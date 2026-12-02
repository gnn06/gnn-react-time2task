---
description: Analyse de structure d'une partie du code (couches de corrections, couplages, pipeline proposé), sans modifier le code
argument-hint: <partie du code et point d'entrée, ex. « vue list : src/components/slotviewlist.jsx »>
---

Analyse de structure (sans modifier le code) : $ARGUMENTS

Si aucun point d'entrée n'est précisé, identifie d'abord les fichiers et fonctions d'entrée de cette partie du code.

Remonte toute la chaîne d'appels, des données jusqu'au rendu, puis établis un diagnostic sur ces axes :
1. Couches de corrections : des fonctions qui retouchent ou défont le résultat d'une étape précédente (troncatures, injections puis retraits, recoupes).
2. Couplages implicites : une structure modifiée pour obtenir un effet ailleurs (ex. la forme d'un arbre qui décide d'un placement).
3. Calculs dupliqués ou répétés : la même règle évaluée à plusieurs endroits, ou recalculée à chaque rendu (parsing, comparaisons).
4. Règles dispersées : une même règle métier appliquée à plusieurs endroits ou dans plusieurs sens.
5. Logique dans les composants : calculs métier ou de mise en page mélangés au JSX.

Cite chaque constat avec le fichier et la fonction concernés.

Propose ensuite un pipeline d'étapes pures, avec des objets intermédiaires explicites (nom, forme, responsabilité de chaque étape). Montre quelle règle de la spec relève de quelle étape, et ce que chaque fonction actuelle devient : supprimée, déplacée ou fusionnée.

Termine par les points à trancher avant de coder : périmètre et ordre de migration, tests de non-régression à poser d'abord, mise à jour de la spec.

Ne code rien. Réponds en français, de façon concise. Exemple d'analyse déjà menée : docs/vue-refactor.md.
