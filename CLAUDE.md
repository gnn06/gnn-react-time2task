# Checklist de développement

## Idéation

- En début de session, lire les pages Notion « Use case », « Liste Fonctionnalités » et le backlog
- Noter les décisions et la feuille de route dans `docs/<sujet>.todo.md`
- Pas de commit ni de rédaction de spec tant que l'idéation n'est pas décidée comme aboutie
- Dès que l'idéation est déclarée aboutie, et avant de coder : créer ou modifier les specs `docs/*-spec.md` à partir des décisions (la feuille de route `docs/<sujet>.todo.md` ne remplace pas la spec)
- Le sens produit d'une notion se soumet toujours, même s'il paraît évident

## Principes de décision par défaut

Appliqués sans demander, et annoncés (« tranché selon le principe … ; dis-le si tu n'es pas d'accord ») :

- Pas de règle supplémentaire tant que l'usage ne l'a pas montrée
- Le comportement existant s'applique par défaut
- Aligner sur la règle symétrique existante (ex. `today - 1` comme `tomorrow`)
- Des étapes fines, une par résultat visible

## Phase de spécification

- Cohérence : les paragraphes ne se contredisent pas entre eux
- Complétude : tous les cas possibles ont une règle
- Ne pas commencer à coder avant que toutes les questions nécessaires au codage aient une réponse

## Design
- privilégier des modifications sur la couche data

## Garde-fous de structure (à vérifier à chaque évolution)

- **Pas de correction en aval** : si une nouvelle règle oblige à retoucher le résultat d'une étape existante (tronquer, retirer, recouper, refiltrer), modifier l'étape qui produit ce résultat ou créer un objet intermédiaire. Ne pas ajouter une fonction de correction après coup.
- **Pas d'effet de bord par la structure** : ne jamais modifier une structure (vider un `inner`, injecter un nœud) pour obtenir un effet ailleurs (placement, visibilité). Si l'effet est voulu, le rendre explicite là où il s'applique.
- **Une règle métier = un seul point d'application** : avant d'appliquer une règle (ex. fusion today, filtre créneau) à un deuxième endroit, la centraliser. Ne pas la dupliquer avec une variante.
- **Calculer en amont, une fois** : normaliser les données (parsing, règles transverses) avant les traitements. Les composants reçoivent des données prêtes : pas de calcul métier ni de recalcul par case dans le JSX.
- **Signal d'alerte** : quand une évolution ajoute un 3e paramètre optionnel ou cas particulier à une même chaîne de fonctions, ou nécessite un commentaire du type « sinon … disparaît » / « ÉCART CONNU », s'arrêter et proposer une restructuration (cf. `/analyse-structure`) avant de continuer.

## Pendant le développement

Le code doit toujours refléter la spécification — toute divergence est soit un bug, soit un signe que la spec doit être mise à jour.

- **TDD** : écrire un test qui échoue avant de toucher à l'implémentation — une règle de filtrage ou de partition doit être testée même si ses fonctions constitutives le sont déjà
- **Niveau de test** : tester au niveau le plus bas qui peut vérifier le comportement
  - règle de calcul ou de filtrage → test unitaire de la couche data ;
  - comportement d'un seul composant (champs liés, affichage conditionnel, valeurs proposées, appels d'écriture) →
    test de composant (`src/components/*.test.jsx`, API simulée par `vi.mock`) ; chercher d'abord le fichier de
    test existant du composant ;
  - E2E seulement pour ce que seuls le navigateur ou la vraie base peuvent vérifier : mise en page réelle,
    enchaînement de plusieurs écrans, persistance, authentification.
- **E2E par évolution** : un parcours nominal de bout en bout par fonctionnalité ; les variantes et cas limites vont
  en tests de composant ou unitaires. Annoncer chaque E2E ajouté avec ce qu'il vérifie qu'un test de composant ne
  peut pas vérifier.
- **Signal d'alerte E2E** : un E2E qui intercepte ses écritures (`page.route`), qui reste dans une seule boîte de
  dialogue, ou qui revérifie une règle déjà testée en unitaire, doit devenir un test de composant.
- **DRY** : explorer le code existant avant d'écrire du nouveau — la logique, la valeur ou le type cherché existe peut-être déjà (opérations sur un type, fonctions du domaine comme `getSlotIdCurrent`)
- **Responsabilité unique** : chaque fonction/composant a une seule responsabilité — scinder puis composer plutôt que mélanger
- **Encapsulation** : préférer une méthode de classe à une fonction standalone quand la logique opère sur un objet existant
- **Nommage** : nommer d'après ce que fait la fonction (comportement mécanique), pas d'après son usage contextuel
- **Incohérence** : quand une implémentation s'écarte d'un pattern existant ou d'un choix fait ailleurs dans le code, le signaler avant de coder et choisir ensemble entre aligner et garder. Si l'écart est gardé, le commenter dans le code (pourquoi, et ce qui serait à harmoniser). Ne concerne que les écarts entre parties du code : s'aligner sur la documentation officielle d'une librairie (import recommandé, option renommée) se décide et s'annonce.

## En cas de correction de bug

Une fois le bug corrigé et les tests unitaires adaptés :

- **Analyse de variantes (priorité 1)** : rechercher dans le code si le même pattern d'erreur existe ailleurs (même logique erronée, même hypothèse incorrecte, même structure de code copiée/adaptée) — corriger la classe de bug, pas seulement l'occurrence
- **Couverture de test (priorité 2)** : vérifier que le correctif et les cas voisins identifiés sont bien couverts par les tests
- Si un ou plusieurs variants sont trouvés, les traiter comme des bugs à part entière (même cycle : test → fix → vérification)

## Après chaque modification

- Compilation : `npx tsc --noEmit`
- Tests unitaires : `npx vitest run`
- proposer un test visuel de confirmation si l'étape change l'UI ; pour les étapes sans changement visible, un seul test visuel regroupé en fin de plan

## En fin d'évolution

Tous ces points se traitent sur la branche de l'évolution, **avant** la fusion dans `master` : la fusion n'est
proposée qu'une fois la liste entièrement traitée, fichier d'idéation compris. Aucun point de fin d'évolution ne se
traite après la fusion (ce qui obligerait à une seconde branche et une seconde fusion).

- Lancer `/audit-tests` et traiter ses propositions (couverture de la spec, mutants survivants, E2E à déplacer)
- Mettre à jour la spec si des décisions ont été prises pendant le développement
- Fichier d'idéation (`docs/<sujet>.todo.md`) : reporter dans la spec ce qui n'y figure pas encore (décisions, hors périmètre, contraintes techniques), puis supprimer le fichier ; l'historique git en garde la trace
- Lancer les tests E2E Playwright (suite complète) et en rapporter le résultat
- Mettre à jour `src/components/changelog.jsx`

# Plan
- privilégier un découpage du plan qui favorise des résultats visuels dans la UI au plus tôt. Cela pour avoir un feedback visuel au plus tôt. Des choix temporaires peuvent être faits, qui seront mis au propre quand le rendu aura été validé au niveau visuel.
- **Questions en amont** : avant la première étape, poser en une fois les questions dont dépend le plan (ex. version locale de Node et de npm pour une mise à jour de librairies), plutôt que de les découvrir en cours de route.
- **Plan validé = enchaînement autonome** : une fois le plan validé, enchaîner les étapes sans demander entre deux étapes. Une étape est terminée quand `npx tsc --noEmit` et `npx vitest run` sont verts (et les E2E concernés) : elle est alors commitée et la suivante démarre. Chaque décision prise en route est annoncée dans le compte rendu d'étape (« tranché selon … ; dis-le si tu n'es pas d'accord »).
- **Retour visuel** : seules les étapes qui changent l'UI attendent un retour visuel avant de continuer. Les étapes sans résultat visible (mise à jour de librairies, refactor, outillage, tests) s'enchaînent ; leurs tests visuels sont regroupés dans un bilan en fin de plan.
- **Décidé et annoncé, sans demander** : retirer une dépendance devenue inutile, s'aligner sur la documentation officielle d'une librairie, corriger un test dont l'erreur est démontrée (ex. URL de mock fausse), toute conséquence directe d'un changement déjà validé.
- **Cas d'arrêt** (s'arrêter et demander) : test en échec sans cause identifiée ; modification de code applicatif au-delà d'un alignement mécanique ; question de sens produit (cf. Idéation) ; signal d'alerte de structure (cf. Garde-fous) ; action irréversible ou hors branche (fusion dans `master`, suppression).
- **Fin de plan** : un seul bilan regroupant ce qui a été fait, les décisions prises, les tests visuels à faire et la fusion à valider.

# Règles de collaboration (valables en local et en cloud)

- **Commit** : committer librement à la fin de chaque étape validée (`npx tsc --noEmit` et `npx vitest run` verts), sans demander confirmation, et indiquer le message après coup ; message sur une seule ligne, sans corps ni liste de fichiers ; préfixe `claude:` pour les commits qui ne modifient que les règles de Claude (`CLAUDE.md`, commandes et skills de `.claude/`)
- **Push** : pousser librement sur toutes les branches sauf `master` (`develop`, `feat/…`, `fix/…`, `chore/…`…). Sur `master`, un seul type de push : la fusion normale (`git merge --no-ff`, message sur une seule ligne) d'une branche validée, fin d'évolution entièrement traitée (cf. « En fin d'évolution »), sur demande explicite de l'utilisateur ; jamais d'autre push direct. Pas de PR sauf demande explicite (développeur unique)
- **Après une fusion** : juste après le push de la fusion sur `master`, supprimer la branche en local et sur `origin`. Pas d'étiquette : l'historique de la branche est dans `master` et le commit de fusion la nomme. En session cloud, la suppression de branche distante est refusée : donner la commande à l'utilisateur
- **Commandes shell** : pas de `cd` en préfixe (casse le matching des permissions) ; ne jamais rediriger la sortie (`tee`, `>`) sauf demande explicite
- **Tests Playwright** : lancer automatiquement la suite complète en fin d'évolution, une fois `npx tsc --noEmit` et `npx vitest run` verts, sans demander confirmation ; toujours contre la base dev (cf. règle Supabase)
- **Tests Playwright pendant les itérations** : après chaque retour ou petite étape, ne lancer que les fichiers E2E concernés par le changement (ex. `npx playwright test teste2e/12-voir-autour.pw.test.ts`) ; la suite complète (environ 7 min) est réservée à la fin de l'évolution, avant la fusion
- **Plan** : ne pas marquer ✅ FAIT sans confirmation explicite
- **Fichiers todo** (`docs/*.todo.md`) : un point terminé est retiré de la liste ; une trace équivalente (quoi, date, branche) est ajoutée à la section « Historique » du même fichier
- **Docs** : ne les modifier que sur demande ou si une décision d'architecture change (les specs, elles, se mettent à jour à chaque évolution qui change une règle)
- **Supabase** : clé `anon` uniquement ; jamais de `service_role` dans le dépôt ni dans un `.env.*` ; les E2E ciblent la base dev (`icxyfpyfuamawldilhih`), jamais la prod
- **Spécifications** : source de vérité = les fichiers `docs/*-spec.md` du dépôt, versionnés avec le code (vue des slots : `docs/slot-view-spec.md` ; vue table : `docs/table-spec.md` ; drag and drop : `docs/drag-and-drop-spec.md` ; modèle des slots : `docs/slot-model-spec.md` ; authentification : `docs/auth-spec.md`). Pas de copie dans Notion (qui ne garde que le backlog) : les créer ou modifier dans le dépôt à la fin de l'idéation, puis les compléter en fin d'évolution des décisions prises pendant le développement
- **Spec ou backlog Notion** : la spec dit ce que le code fait aujourd'hui ; le backlog Notion garde ce qui est à faire ou à décider. Dans la spec : règles en vigueur, limites connues, écarts voulus, règles écartées (pour ne pas rouvrir la question), frontière « Hors périmètre » en une ligne. Dans une carte Notion : idées d'évolution, bugs à corriger, propositions et questions à trancher (même rédigées au format spec : elles reviennent dans la spec une fois décidées). Pas de lien entre les deux
