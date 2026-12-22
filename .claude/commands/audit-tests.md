---
description: Audit des tests d'une évolution (volume, couverture de la spec, qualité par mutation, répartition unitaires / composant / E2E), propositions sans modifier le code
argument-hint: <périmètre, ex. « branche courante » (défaut : diff avec le point de départ sur develop) ou « src/data/slot-date.js »>
---

Audit des tests : $ARGUMENTS

Périmètre par défaut : les commits de la branche courante depuis son point de départ sur `develop`
(`git merge-base HEAD origin/develop`). Ne modifie ni le code ni les tests pendant l'audit : termine par des propositions.

## 1. Volume
- Lignes ajoutées / retirées depuis le point de départ (`git diff --numstat`), par catégorie : code (`src/` hors
  `*.test.*`, changelog compté à part, c'est du texte), tests unitaires (`src/data`, `src/utils`, `src/hooks`…),
  tests de composant (`src/components/*.test.jsx`), tests E2E (`teste2e/`), docs. Nombre de cas de test ajoutés
  par fichier (`test(` / `it(`).
- Ratio lignes de test / lignes nettes de code, comparé au ratio du dépôt entier et aux repères usuels (≈ 1 projet
  testé, 1,5 à 3 en TDD sur de la logique dense). Rappeler que c'est un indicateur de volume, pas de qualité.

## 2. Couverture de la spec
Pour chaque règle de la spec concernée (`docs/*-spec.md`) : le ou les tests qui la vérifient (fichier, nom du test).
Lister les règles sans test, cas nominaux et cas limites.

## 3. Qualité : mutation testing (Stryker)
- Stryker n'est pas une dépendance du projet : l'installer sans toucher `package.json` ni le lockfile
  (`npm install --no-save @stryker-mutator/core@9 @stryker-mutator/vitest-runner@9`) et le signaler.
- Configuration et rapports dans le dossier de travail temporaire (pas dans le dépôt) : `testRunner: vitest`,
  `vitest.configFile: vite.config.mjs`, `coverageAnalysis: perTest`, `mutate` limité aux plages de lignes des
  fonctions modifiées (`fichier.js:début-fin`), reporters `clear-text`, `html`, `json`. Lancer en arrière-plan
  (plusieurs minutes).
- Donner le score par fichier, puis classer chaque mutant non tué (lire le rapport JSON, pas seulement la fin de la
  sortie) :
  - **vrai trou de test** dans le code de l'évolution : quelle règle n'est pas vérifiée, quel test l'ajouterait ;
  - **mutant équivalent** : sans effet observable (ex. `< 0` → `<= 0` quand 0 donne 0) ;
  - **préexistant** : code hors de l'évolution (à signaler, pas à traiter ici) ;
  - **code mort** (garde inatteignable) : proposer test ou retrait.
- Un test ajouté pour tuer un mutant se vérifie en réappliquant ce mutant à la main (puis restauration du fichier).

## 4. Répartition entre niveaux
- Nombre de cas par niveau (unitaires, composant, E2E) et parts, comparées à la pyramide (≈ 70 / 20 / 10, ordre de
  grandeur). Durée de la suite E2E.
- Trop peu d'E2E : un parcours utilisateur important sans E2E.
- Trop d'E2E : pour chaque E2E de l'évolution, un tableau « ce qu'il apporte → verdict » :
  - **garder en E2E** : ce que seul le navigateur ou la vraie base peut vérifier (mise en page réelle, horloge du
    navigateur, enchaînement de plusieurs écrans, persistance) ;
  - **passer en test de composant** : comportement d'un seul composant, API simulée (un E2E qui intercepte ses
    écritures ne teste plus l'intégration réelle) ; vérifier s'il existe déjà un `*.test.jsx` pour ce composant ;
  - **fusionner ou retirer** : règle déjà couverte par les tests unitaires.

## 5. Propositions
Liste courte et priorisée : tests à ajouter, à déplacer, à fusionner, code mort à retirer, avec le gain attendu.
Signaler ce qui est hors de l'évolution (à mettre dans le backlog Notion plutôt qu'à traiter).

Réponds en français, de façon concise, avec des tableaux. Exemple d'audit déjà mené : évolution « Démarrer Créneau
sur plusieurs crans » (déc. 2026) — 94 % de score de mutation, 6 E2E sur 8 passés en tests de composant.
