# Spécifications fonctionnelles — Vue des slots

Deux vues présentent les mêmes tâches sous deux dispositions : le **mode arbre** (hiérarchie mois > semaine > jour > heure) et le **mode liste** (grille temporelle Past / Present / Future).

Le **vocabulaire** ci-dessous définit les termes du modèle (sans trancher de choix). La **table de loi** énonce ensuite les décisions, une règle atomique par ligne — chaque règle peut être violée par une implémentation, donc testée. Le **détail** en donne les justifications. En cas de doute, la table de loi fait foi.

> Les alternatives conçues puis écartées (partition par famille, projection des weekdays) sont archivées dans `docs/slot-view-spec-dormant.md`.
>
> L'architecture du calcul (pipeline normaliser → grille → placer → mettre en page) est décrite dans `docs/vue-refactor.md`.

---

## Vocabulaire

> Définitions du modèle. Elles clarifient, elles ne décident pas — on ne peut que les comprendre, pas y désobéir.

- **Famille du jour** : un créneau jour est soit **relatifParent** (`lundi`..`vendredi`, relatif à sa semaine), soit **relatifPresent** (`today`/`tomorrow`, relatif au présent).
- **Créneau mixte** : un créneau portant les deux familles à la fois (ex. `today jeudi`).
- **Fusion today** : réglage qui rend `today`/`tomorrow` équivalents au weekday de même jour réel dans la semaine courante (`today` stocké un mercredi : `today` ≡ `mercredi`, `tomorrow` ≡ `jeudi`). L'équivalence est calculée depuis les dates stockées (**table d'équivalence**) et appliquée au moment de comparer deux créneaux ; elle ne réécrit rien. Un **jour fusionné** est un jour réel couvert par cette table.
- **Tâche imprécise** : dont le créneau est exactement le slot affiché (pas de sous-niveau plus précis). **Tâche remontée** : dont le créneau pointe vers un slot plus profond, non visible dans la vue courante.
- **Grille de la vue liste** : lignes = niveaux (mois, semaine, jour), colonnes = **Past** (slot précédent), **Present** (slot courant), **Future** (slots futurs).

---

## Table de loi

### Vérité unique

- Le filtre courant seul décide quelles tâches sont visibles.
- Le panneau des créneaux et le panneau des tâches affichent le même ensemble.
- La configuration de vue décide la disposition, jamais la présence d'une tâche.
- Le tri des tâches se fait dans le filtre, pas dans la vue.

### Familles du jour

- Sans fusion today, les deux familles ne fusionnent jamais : un même jour réel reste deux créneaux distincts.
- Avec la fusion today, `today`/`tomorrow` et leur weekday équivalent sont traités comme un même créneau, au filtre comme à l'affichage (voir Fusion today).
- Dans tous les cas, le créneau d'une tâche n'est jamais réécrit.
- `today`/`tomorrow` sont ancrés sur le `today` stocké, pas sur l'horloge.
- Une tâche mixte apparaît sous chaque famille, une seule fois par jour réel quand la fusion le couvre (sauf filtre créneau actif : voir Placement).

### Fusion today

- La fusion est un réglage unique, global à l'application : il commande ensemble le filtre créneau et l'affichage des deux vues.
- Le réglage est activé par défaut et persisté dans la configuration de vue ; une configuration enregistrée sans ce réglage restaure la fusion activée.
- L'équivalence ne vaut que dans la semaine courante (`today` ≡ le weekday de `this_week`, jamais celui de `next_week`).
- Un jour roulant sans weekday équivalent n'est pas fusionné : `today` un samedi ou un dimanche, `tomorrow` un vendredi (samedi), ou un `today` stocké hors de la semaine courante.
- Filtre créneau : filtrer `today` montre aussi les tâches de son weekday, et inversement. La barre de recherche n'applique pas la fusion.
- Les jours décalés (`tomorrow + 1`, aussi écrit `today + 2`) sont fusionnés avec le weekday où ils tombent, comme `today` et `tomorrow` (un mercredi : `tomorrow + 1` ≡ `vendredi`) ; un jour décalé qui tombe le week-end ou la semaine suivante n'a pas d'équivalent. Dans l'arbre et la liste, leurs tâches vont dans la case du weekday.
- La veille `today - 1` est fusionnée avec le weekday de la veille (un mercredi : `today - 1` ≡ `mardi`) ; un lundi, la veille tombe un dimanche et n'a pas d'équivalent. Titre `today - 1/mardi`. Dans l'arbre, ses tâches vont dans la case `mardi` ; dans la liste, celles de `mardi` vont dans la case `today - 1`. Le sélecteur du filtre ne propose pas `today - 1` : `mardi` y reste `mardi`.
- L'équivalence porte sur le jour : `today matin` ≡ `mercredi matin`.
- Le sélecteur du filtre créneau fonctionne en deux modes, que la fusion soit active ou non. **Clic simple** : un seul créneau, il remplace le filtre ; rechoisir le créneau filtré (ou son équivalent sous fusion : `today` quand `mercredi` est filtré) retire le filtre, ou le laisse seul s'il y en avait deux. **Ctrl+clic** (Cmd+clic sur Mac) : ajoute un second créneau (review de planning en fin de journée : `today` + `tomorrow`), deux au plus ; un créneau déjà filtré (ou son équivalent) est retiré, un troisième choix remplace le plus ancien. Le popper rappelle le Ctrl+clic. L'icône cible d'une case reste à un seul créneau : elle remplace tout le filtre. **Limite connue** : l'application n'est pas responsive à ce stade ; sur mobile ou tablette, sans touche Ctrl/Cmd, on ne peut pas ajouter de second créneau. Une alternative tactile (interrupteur « Ajouter un créneau » dans le popper) est à prévoir avec le chantier responsive.
- Affichage : un jour fusionné n'a qu'une case par vue. La liste garde la case `today`/`tomorrow` (`rollingDays`), l'arbre garde la case weekday (`weekDays`).
- Une case jour fusionnée s'intitule « jour roulant/weekday » (`today/mercredi`, `tomorrow/jeudi`, `tomorrow + 1/vendredi`), dans les deux vues ; les cases heure gardent leur titre.
- L'action « Todo » agit sur ce que voit l'utilisateur : elle applique la même équivalence.
- L'affectation n'applique jamais la fusion : le sélecteur d'affectation propose et affiche les créneaux réels.
- Le sélecteur du filtre créneau ne propose un jour fusionné qu'une fois, sous sa carte jour roulant intitulée `today/mercredi` et placée à la place du weekday équivalent de la semaine courante (ordre du calendrier : `lundi`, `mardi`, `today/mercredi`, `tomorrow/jeudi`, `vendredi`) ; un jour roulant sans équivalent (`tomorrow` un vendredi) va en fin de semaine. Le filtre enregistré est donc le jour roulant, qui suit le jour courant d'une session à l'autre.
- Un filtre enregistré sur le weekday équivalent (ancien filtre, icône cible d'une case) met en évidence la carte du jour roulant.

### Placement

- Une tâche s'affiche au slot le plus précis qui la contient et qui est visible.
- Si ce slot n'est pas visible, la tâche remonte au parent visible le plus proche.
- Le placement ne réécrit jamais le créneau de la tâche.
- Avec la fusion today, toutes les cases (mois, semaine, jour, heure) appliquent l'équivalence : une tâche `today` va dans la case de son weekday et quitte les cases parentes, comme une tâche `this_week mercredi`.
- Quand un filtre créneau est actif, une tâche multiple n'apparaît qu'aux slots du créneau filtré, donc une seule fois ; ses autres créneaux ne la montrent plus. Sans filtre créneau, elle apparaît à chacun de ses slots.
- Une tâche multiple est placée créneau par créneau : chacun de ses créneaux va dans son propre slot (`this_week lundi | next_week` apparaît dans `lundi` et dans `next_week`). Elle n'apparaît qu'une fois par slot, même si plusieurs de ses créneaux y remontent.
- Un créneau désactivé (`disable`) d'une tâche multiple n'est pas placé tant qu'il reste à la tâche un créneau actif (`this_week lundi | disable this_week jeudi` n'apparaît que dans `lundi`). Une tâche entièrement désactivée est placée comme une tâche active (`disable this_week mardi` apparaît dans `mardi`).

### Distinction imprécis / remonté

- Les tâches imprécises et remontées sont distinguables visuellement.
- Une tâche est imprécise dans une case quand elle est **posée** sur cette case (l'un de ses créneaux est égal à la
  case), par opposition à une tâche remontée d'une sous-case. La comparaison porte sur les créneaux tels que la vue les
  place : fusion today appliquée (une tâche `today` est posée sur la case `mercredi` quand today = mercredi), créneau
  désactivé d'une tâche entièrement désactivée compris (`disable lundi` est posée sur `lundi`).
- Le marqueur d'imprécision n'apparaît que sous `this_month`, hors niveau heure.
- Calcul en amont, une fois, à partir du placement (`impreciseTasksAt`, `src/data/view-placement.ts`).

### Date affichée

- Dans les vues arbre et liste et dans les sélecteurs de créneaux (affectation d'une tâche, filtre créneau), un slot de niveau mois ou semaine affiche sa date réelle en clair à côté de son nom ; un slot de niveau jour l'affiche dans une infobulle au survol de son nom ; un slot de niveau heure n'affiche aucune date.
- La date d'un jour est celle de sa position dans le calendrier : un weekday (`lundi`..`vendredi`) est daté depuis le lundi de la semaine de son chemin (le `mardi` de `next_week` est le mardi de la semaine suivante), `today`/`tomorrow`/`today - 1` depuis le `today` stocké (`today - 1` = la veille).
- Une période précédente est datée de la période précédant son ancre : `this_week - 1` par le lundi de la semaine précédente, `this_month - 1` par le mois précédent.
- Formats : mois `MM/AAAA` ; semaine et jour `JJ/MM/AAAA` (une semaine est datée par son lundi).

### Construction

- La vue part d'une vue par défaut des slots proches.
- Un slot absent de la vue par défaut et requis par une tâche est injecté, au plus jusqu'au niveau semaine (`following_week + 1`, `next_month + 1`) ; la tâche plus précise s'y affiche par remontée.
- Une période précédente injectée (`this_week - 1`, `this_month - 1`) se range **avant** son ancre (`this_week - 1` avant `this_week`, `this_month - 1` avant `this_month`) ; elle n'existe que si une tâche la porte.
- Le repli et le niveau max l'emportent sur l'injection : sous un slot replié ou au niveau max, aucun slot n'est injecté, la tâche reste dans ce slot (`next_week mardi` et `next_week jeudi` s'affichent dans `next_week` repliée). Le mode liste ne connaît que le niveau max (voir Mode liste).

### Mode arbre

- Les colonnes jour sont les weekdays `lundi`..`vendredi`.
- `today`/`tomorrow` s'affichent dans une ligne `rollingDays` séparée, sous la semaine courante seulement.
- `today - 1` s'affiche sur la ligne `rollingDays`, dans la colonne de la veille, seulement s'il porte une tâche ; un lundi, la veille tombe un dimanche et va dans la colonne de débordement, comme `tomorrow` un vendredi. Ses heures vont sur la ligne `rollingHours`.
- Avec la fusion today, la ligne `rollingDays` perd les cases des jours fusionnés : leurs tâches vont dans la case weekday équivalente. La ligne n'apparaît que si une case restante porte une tâche (en semaine, elle disparaît ; un vendredi, il ne reste que `tomorrow`).
- Sans fusion, une tâche mixte est affichée deux fois : sous son weekday et sous `today` (sauf filtre créneau actif : voir Placement). Avec la fusion, `today mercredi` n'apparaît qu'une fois, dans la case `mercredi`.
- La semaine courante repliée n'a ni jours ni ligne `rollingDays` : ses tâches, `today`/`tomorrow` compris, restent dans la case semaine.

### Mode liste

- Chaque case Past/Future réunit tous les slots de son côté (passés pour Past, futurs pour Future), empilés.
- Chaque ligne n'affiche que les slots de son parent courant. Exemple : la ligne hour ne montre que les créneaux (`matin`/`aprem`) de `today`. Une ligne relativeParent comme weekDays ou hour n'affiche que les tâches de son parent (this_week ou today).
- Le bubbling s'effectue quand une ligne est masquée par le levelMax
- Au niveau jour, deux lignes parallèles `rollingDays` et `weekDays` s'affichent (`weekDays` seulement si nécessaire, voir ci-dessous)
- `weekDays` : le jour de `today` → Present (sans fusion) ; les weekdays de la semaine **après** `today` → Future (empilés) ; les weekdays **avant** `today` → Past (empilés).
- `rollingDays` : `today - 1` → Past, seulement s'il porte une tâche (comme un weekday passé) ; ses tâches heure restent dans sa case jour, comme pour `tomorrow`.
- Lignes semaine et mois : `this_week - 1` et `this_month - 1` vont en Past, seulement s'ils portent une tâche.
- En liste, un slot `weekDays` (famille secondaire) en Past ou Future n'est affiché que s'il porte une tâche ; sans fusion, le Present est toujours affiché (aligné sur le `today` de `rollingDays`). Un jour passé ou futur vide est masqué.
- Avec la fusion today, la liste retire de `weekDays` les jours fusionnés (le Present `mercredi` et le `jeudi` du Future) ; leurs tâches vont dans `today`/`tomorrow`. La ligne `weekDays` n'apparaît que si un jour Past/Future restant porte une tâche, et la ligne `weekHours` disparaît avec le Present.
- Les lignes du type principal (weekDay ou rollingDay) sont toujours visibles. Celles du type secondaire ne sont visibles que si nécessaire.
- Le mode liste ignore le repli : ses cases n'ont pas de bouton de repli (le repli n'existe qu'en mode arbre).

### Autres créneaux (fallback)

- Les vues arbre et liste ont la zone **« Autres créneaux »** de la vue ligne, avec les **mêmes règles**
  (`docs/line-view-spec.md`, sections Autres créneaux et Disposition) : toute tâche qui passe le filtre et n'est dans
  aucune case affichée y va ; zone toujours affichée, même vide ; en bas, sous toutes les lignes ; une cellule par
  colonne (arbre : les colonnes jour ; liste : Past, Present, Future), tâches réparties en boucle dans l'ordre ; cellules
  sans fond de case ; chaque carte affiche son créneau ; pas une cible de dépôt ; puce « Autres créneaux · n » avec
  info-bulle, en tête de la zone, sur toute la largeur.
- Dans ces vues, la remontée et l'injection placent toute tâche lisible : la zone reçoit en pratique les tâches **sans
  créneau** ou au **créneau illisible**.
- La colonne des titres de ligne reste vide pour la zone : la puce la nomme.
- Calcul commun aux trois vues (`layoutOthers`, `src/data/view-placement.ts`).

### Mise en forme (secondaire)

> Règles de présentation pure : elles règlent l'agencement visuel, jamais la visibilité d'une tâche ni sa position temporelle/hiérarchique.

- La colonne de titre matérialise la profondeur du niveau par des chevrons cumulés.
- Dans le tree, il n'y a pas de séparateur entre `weekDays` et `rollingDays` ; leurs en-têtes suffisent à distinguer les deux sections.
- Dans le tree, `today` est aligné sur la colonne de son jour stocké et `tomorrow` sur le lendemain — repère visuel, jamais une projection (sans fusion, ou pour un jour non fusionné).
- L'interrupteur « Fusion today » se trouve dans la barre du panneau des créneaux, à droite du choix Tree/List.
- Dans le tree au week-end, une cellule rolling sans colonne weekday va dans une colonne overflow en fin de ligne ; si `today` et `tomorrow` y tombent tous deux, ils sont empilés.
- En liste, les lignes vont du plus profond (heure, en haut) au plus superficiel (mois, en bas).
- En liste, les sections `rollingDays`/`weekDays` sont entrelacées par niveau (`rollingDays` puis `weekDays`), ce qui aligne verticalement le même jour réel sous ses deux familles quand la fusion est désactivée.
- En liste, une cellule `rollingDays` ne contient qu'un seul slot (ni empilement, ni overflow) ; une cellule `weekDays` (Past/Future) peut empiler plusieurs jours, comme la case Future de la ligne semaine empile ses slots.
- En liste, la colonne Past ordonne ses slots empilés de bas en haut (le plus récent en tête), pour rapprocher visuellement les slots proches du présent.

---

## Historique

> Journal des décisions datées. Chaque règle en vigueur vit dans la Table de loi ; cette liste ne fait que tracer quand elle a été introduite.

- **08/12/2026** — fusion today étendue aux jours décalés (`tomorrow + n` ≡ le weekday où il tombe) ; titre `tomorrow + 1/vendredi`.
- **07/07/2026** — les tâches this_week/vendredi passent en case Future (fin du bubbling vers this_week).
- **11/07/2026** — chaque weekday a sa case en vue liste (Past/Present/Future), plus aucun bubbling de weekday vers this_week ; comportement week-end défini.
- **16/07/2026** — ligne hour restreinte au parent today ; ordre et entrelacement des lignes jour/heure fixés ; type principal toujours visible, type secondaire seulement si nécessaire.
- **17/07/2026** — colonne Past ordonnée de bas en haut ; masquage des slots weekDays vides en Past/Future.
- **26/11/2026** — filtre créneau actif : une tâche multiple n'apparaît qu'aux slots du créneau filtré (une seule fois).
- **27/11/2026** — date des slots : un jour est daté dans la semaine de son chemin (correction du `mardi` de `next_week`) ; aucune date au niveau heure.
- **27/11/2026** — le sélecteur d'affectation d'une tâche affiche la date de chaque créneau (hors niveau heure).
- **28/11/2026** — la date des slots passe dans une infobulle au survol du nom, dans les vues comme dans les sélecteurs, y compris celui du filtre créneau.
- **30/11/2026** — fusion today au filtre créneau : filtrer `today` montre aussi son weekday, et inversement ; le filtre créneau repasse à un seul créneau à la fois.
- **30/11/2026** — fusion today à l'affichage : une seule case par jour fusionné (liste : `today`/`tomorrow` ; arbre : weekday) ; la règle de séparation des familles devient conditionnelle.
- **30/11/2026** — interrupteur « Fusion today », activé par défaut et persisté dans la configuration de vue ; titre « today/mercredi » sur les cases jour fusionnées.
- **01/12/2026** — sélecteur du filtre sous fusion : un jour fusionné n'y est proposé qu'une fois (carte jour roulant), le filtre enregistré suit le jour courant.
- **02/12/2026** — la date des mois et des semaines s'affiche en clair à côté de leur nom ; les jours la gardent en infobulle ; format `JJ/MM/AAAA` (`MM/AAAA` pour le mois).
- **04/12/2026** — le sélecteur du filtre créneau accepte à nouveau deux créneaux (remplacement du plus ancien au 3e choix, retrait d'un créneau rechoisi, équivalence today comprise). Motif : faire la review de planning en fin de journée en voyant aujourd'hui (`today`) et demain (`tomorrow`) ensemble, que la fusion today ne permettait plus depuis le 30/11. Le second créneau s'ajoute par Ctrl+clic (Cmd+clic sur Mac) ; le clic simple reste à un seul créneau, comme avant, pour ne pas multiplier les filtres par inadvertance. L'icône cible des cases reste à un seul créneau.
- **04/12/2026** — refonte du calcul du mode arbre (cf. `docs/vue-refactor.md`) : le repli et le niveau max l'emportent sur l'injection (le bouton de repli replie enfin la semaine), injection limitée au niveau semaine, tâche multiple placée créneau par créneau, créneau désactivé non placé tant que la tâche en a un actif.
- **05/12/2026** — refonte du calcul du mode liste sur le même pipeline que le mode arbre : tâche multiple placée créneau par créneau et créneau désactivé non placé tant que la tâche en a un actif, comme en mode arbre. Le mode liste continue d'ignorer le repli (écart connu).
- **05/12/2026** — tâche multiple dont un créneau contient un autre (`this_week | this_week mardi`) : expression hors limite, normalisée à l'enregistrement (cf. `docs/slot-model-spec.md`, règle 6) ; les vues n'ont pas à la gérer.
- **05/12/2026** — le mode liste n'affiche plus le bouton de repli, qu'il ignorait (le bouton n'avait aucun effet).
- **05/12/2026** — « aussi sur : … » ne cite plus les créneaux désactivés d'une tâche qui en garde un actif (ils ne sont affichés nulle part).
- **13/12/2026** — zone « Autres créneaux » de la vue ligne étendue aux vues arbre et liste, avec les mêmes règles :
  les tâches sans créneau ou au créneau illisible, absentes jusqu'ici du panneau des créneaux, y sont visibles.
- **17/12/2026** — période précédente : `today - 1` (ligne `rollingDays`, colonne de la veille en arbre, Past en liste, fusionné avec le weekday de la veille) ; `this_week - 1` et `this_month - 1` (avant leur ancre en arbre, Past en liste), affichés seulement s'ils portent une tâche ; dates de la période précédente.
- **13/12/2026** — marqueur d'imprécision calculé à partir du placement (tâches posées sur la case) : FIX une tâche
  `today` dans la case de son weekday fusionné, et une tâche entièrement désactivée, n'avaient pas le marqueur.

---

## Détail et justifications

### Vérité unique

Le **filtre courant est la seule source de vérité**. Le panneau des créneaux montre le même ensemble que le panneau des tâches — tous deux affichent le résultat du même filtre. La configuration de vue (mode, profondeur, nœuds réduits ou masqués) ne règle que la **disposition**, jamais la présence d'une tâche.

Le tri (par famille de jour, par répétition, par créneau) se fait donc **en amont**, dans le filtre. Les anciennes options de vue qui filtraient (inclure les weekdays, afficher les répétitions, créneau strict) ont été retirées : elles violaient cet invariant.

### Familles du jour

- **relatifParent** : `lundi`..`vendredi`, relatifs à la semaine qui les contient.
- **relatifPresent** : `today`/`tomorrow`, relatifs à l'instant présent, ancrés sur le `today` **stocké** (pas l'horloge — sinon décalage si les jours ont été roulés manuellement).

Sans fusion, les familles restent distinctes même quand elles désignent le même jour réel : `today` stocké un mercredi ≠ le mercredi de la semaine courante. Une tâche mixte apparaît sous chaque famille (voir chaque vue). Avec la fusion today (cas par défaut), elles sont traitées comme un même créneau, sans jamais être réécrites (voir ci-dessous).

### Fusion today

Objectif : ne plus avoir à choisir deux créneaux pour filtrer une seule journée (les deux créneaux sont désormais réservés à deux jours ou périodes différents, ex. aujourd'hui et demain), voir ensemble les tâches `today` et `this_week mercredi`, et pouvoir les trier à la journée dans une même case.

Rien n'est réécrit ni stocké : une table d'équivalence (`{ today: 'mercredi', tomorrow: 'jeudi' }`) est calculée depuis les dates stockées, jamais depuis l'horloge, et appliquée au moment de comparer deux créneaux. Elle est vide quand la fusion est désactivée, le week-end ou si les dates sont incohérentes : le comportement est alors celui des familles séparées. L'équivalence est symétrique et limitée à la semaine courante.

Un seul réglage commande le filtre et l'affichage : s'ils divergeaient, la case `today` pourrait montrer une tâche `mercredi` que le filtre `today` ne garderait pas. Il est persisté dans la configuration de vue, comme le choix Tree/List.

À l'affichage, chaque vue garde sa famille principale : `rollingDays` en liste, `weekDays` en arbre. Les cases en double de l'autre famille sont retirées, et toutes les cases appliquent l'équivalence au placement, de sorte que la remontée reste exacte (une tâche `today` captée par `mercredi` ne remonte pas à `this_week`). Une tâche décalée (`tomorrow + 1`), sans équivalent, remonte à `this_week` quand sa case disparaît. Si l'utilisateur replie `this_week` ou retire un jour, les tâches fusionnées remontent comme les autres.

L'affectation ne transforme rien : on voit et on affecte des créneaux réels. Le sélecteur du filtre, lui, suit la liste : il garde le jour roulant et retire le weekday équivalent. Ce choix fixe le chemin enregistré : un filtre `today` persisté vise le bon jour le lendemain, alors qu'un filtre `this_week mercredi` resterait sur mercredi. Le choix de la famille conservée par vue est reporté (page « À trancher plus tard » de l'évolution Fusion today).

### Placement — remontée (bubbling)

Une tâche s'affiche au slot S si son créneau est égal à S ou contenu dans S, et n'est contenu dans aucun sous-slot visible de S. Si le sous-slot d'accueil n'est pas visible (niveau trop profond ou nœud réduit), la tâche remonte au parent visible le plus proche. Le placement ne réécrit **jamais** le créneau : une tâche sans colonne dédiée remonte, elle n'est pas projetée ailleurs.

Pour une tâche multiple, la règle s'applique à chacun de ses créneaux séparément. Auparavant, elle s'appliquait à la tâche entière : un slot excluait la tâche dès qu'un de ses sous-slots captait l'un de ses créneaux, si bien qu'un créneau pouvait n'être affiché nulle part. Les modes arbre et liste appliquent la nouvelle règle (cf. `docs/vue-refactor.md`).

Une expression dont un créneau contient un autre (`this_week | this_week mardi`) est hors limite et n'est jamais enregistrée (cf. `docs/slot-model-spec.md`, règle 6) : la vue n'a pas à la gérer.

Un créneau désactivé n'est pas un créneau où la tâche est prévue : une tâche multiple ne s'affiche donc pas sur ses créneaux désactivés tant qu'elle en a un actif. Une tâche entièrement désactivée, en revanche, ne peut pas disparaître de la vue : le filtre courant décide seul de sa présence (vérité unique ; le filtre `isDisable` permet de la masquer). Elle s'affiche alors sur ses créneaux comme une tâche active. Auparavant, une tâche désactivée remontait dans la case mois, et un créneau désactivé d'une tâche multiple pouvait faire disparaître la tâche de ses autres slots.

### Tâche multiple et filtre créneau

Une tâche multiple (plusieurs créneaux) apparaît normalement à chacun de ses slots. Quand on se concentre sur un créneau (filtre créneau actif), cette répétition est perturbante : la tâche ne s'affiche alors qu'aux slots du créneau filtré. C'est une règle de **placement**, pas de filtrage : le filtre courant décide toujours seul de la présence de la tâche, la vue n'en règle que la disposition. Les autres créneaux de la tâche sont signalés sur sa carte (icône « multi », infobulle « aussi sur : … ») ; ce sont les créneaux où la vue l'afficherait sans filtre : pas de créneau désactivé d'une tâche qui en garde un actif.

Périmètre : le filtre du sélecteur de créneau uniquement, pas les créneaux saisis dans la barre de recherche. Avec la fusion today, un créneau filtré couvre aussi son équivalent : une tâche `today vendredi` filtrée sur `mercredi` reste visible sur `today`, sans `today` dans « aussi sur ». Le filtre porte sur deux créneaux au plus ; la règle vaut pour chacun, une tâche multiple n'apparaît qu'aux slots de l'un ou l'autre. Reste inchangé : une tâche sur plusieurs sous-slots du créneau filtré (`mardi matin` et `mardi aprem` sous `mardi`).

### Distinction imprécis / remonté

Distinguer visuellement ces deux catégories permet de repérer les tâches pas encore assez précisément planifiées. Le marqueur d'imprécision ne concerne que la branche `this_month` (mois courant, `this_week` et ses jours) : le manque de précision n'est pas un problème pour des slots non actionnables à court terme. Le niveau heure est exclu.

### Date affichée

Un slot est daté par sa position réelle dans le calendrier, pas par son seul identifiant : `mardi` désigne un jour différent selon la semaine qui le contient. La date d'un weekday se calcule donc depuis le lundi de la semaine de son chemin (`this_week`, `next_week`, `following_week` et ses décalages), sans jamais retomber sur la semaine courante. Les ancres `today`/`tomorrow` restent ancrées sur le `today` stocké. Le niveau heure n'affiche pas de date : la plage horaire du slot suffit, et son jour porte déjà la date. Mois et semaine ont la place d'afficher leur date à côté du nom ; la case jour, trop étroite, la garde en infobulle, qui sert aussi de nom accessible. Limite connue : sur appareil tactile, sans survol, la date d'un jour n'est pas consultable.

La règle vaut pour toutes les vues et tous les sélecteurs de créneaux (affectation d'une tâche et filtre créneau). Les dates s'affichent sans attendre les dates d'ancrage : tant qu'elles ne sont pas chargées, elles sont calculées depuis les valeurs par défaut.

### Construction — injection dynamique

La vue par défaut couvre les slots courants et proches (mois en cours, semaines en cours et suivantes, jours proches), mais pas tous les slots possibles. Un slot requis par une tâche et absent de la vue par défaut est injecté — slots ordinaires (`following_week`) comme shiftés (`following_week+1`, `next_month+1`).

L'injection s'arrête au niveau semaine et ne passe jamais outre un repli ni le niveau max. Auparavant, le mode arbre injectait le chemin complet de chaque tâche, y compris sous une semaine repliée : replier `next_week` laissait visibles les jours porteurs de tâches, et le bouton de repli semblait sans effet. Le repli et le niveau max sont des choix de disposition de l'utilisateur ; une tâche trop précise pour eux remonte, comme partout ailleurs.

### Mode arbre — section `rollingDays`

`today`/`tomorrow` n'ont pas de colonne weekday. Plutôt que de les projeter ou de les laisser remonter à la semaine, ils occupent une section `rollingDays` séparée, sous la semaine courante uniquement, avec ses sous-lignes Jour / Matin / Aprem.

La cellule `today` est positionnée dans la colonne du jour du `today` stocké, `tomorrow` dans celle du lendemain. C'est un positionnement de colonne, pas une projection : le pire cas d'une incohérence est un décalage cosmétique, jamais une tâche perdue.

Avec la fusion today, les cellules `today`/`tomorrow` des jours fusionnés sont retirées : leurs tâches rejoignent la case weekday de leur colonne, intitulée `today/mercredi`. La section n'apparaît donc plus en semaine ; elle reste pour un jour sans équivalent (le week-end, `tomorrow` un vendredi).

Débordement week-end (app ouverte le week-end) : un jour hors `lundi`..`vendredi` va dans une colonne overflow dédiée en fin de ligne. `today` un vendredi → `tomorrow` (samedi) déborde seul ; `today` un samedi/dimanche → les deux débordent et sont empilés. Une tâche mixte (`today jeudi`) est placée dans la colonne `jeudi` **et** dans la cellule `today` → deux fois.

Présentation : pas de séparateur entre `weekDays` et `rollingDays` ; la colonne de titre distingue les sections par leurs libellés et matérialise la profondeur par des chevrons cumulés (`› Mois`, `›› Semaine`, `››› weekDays`/`rollingDays`, `›››› Matin`/`Aprem`).

### Mode liste — sections `rollingDays` / `weekDays`

Miroir de la section `rollingDays` du tree, adapté à l'axe temporel. Les colonnes étant déjà temporelles, today/tomorrow y tombent naturellement ; une seconde ligne accueille les weekdays. Deux sections parallèles partagent les colonnes Past/Present/Future :

- `rollingDays` : `today` → Present, `tomorrow` → Future.
- `weekDays` : le jour de `today` → Present (sans fusion) ; les weekdays postérieurs à `today` dans la semaine → Future (empilés) ; les weekdays antérieurs → Past (empilés). Aucun weekday ne remonte à `this_week`.

L'ordre entrelacé par niveau (`rollingDays Matin`, `weekDays Matin`, puis Aprem, puis jour) fait lire **le même jour réel sous ses deux familles** verticalement, puisque les sections partagent les colonnes. Pas de projection ; sans fusion today, pas de fusion non plus. Une cellule `rollingDays` = un seul slot ; une cellule `weekDays` (Past/Future) empile les jours concernés, à l'image de la case Future de la ligne semaine. Puisque chaque weekday a désormais sa cellule, `this_week`/Present ne reçoit plus que les tâches réellement imprécises (assignées à `this_week` sans jour), ce qui rend le marqueur d'imprécision exact. `weekDays` étant la famille **secondaire** en liste (symétrique du tree, où elle est principale et `rollingDays` secondaire), un slot Past/Future ne s'affiche **que s'il porte une tâche** — un jour passé ou futur vide est du bruit qu'on masque ; le Present reste toujours affiché. Même logique que la ligne heure secondaire (`weekHours`), émise seulement si elle porte des tâches. Bord week-end : une cellule `weekDays` hors `lundi`..`vendredi` est vide, et la ligne `weekDays` est omise si ses trois cellules le sont.

Avec la fusion today, la case Present `mercredi` et le `jeudi` du Future sont retirés ; leurs tâches vont dans `today`/`tomorrow`, intitulées `today/mercredi` et `tomorrow/jeudi`. Le Present n'étant plus forcé, la ligne `weekDays` n'apparaît que si un jour Past/Future restant porte une tâche. La ligne `weekHours` disparaît avec le Present : `mercredi matin` rejoint `today matin`.

---

## Exemples — mode liste

### Semaine courante, today stocké = mercredi (→ tomorrow = jeudi)

| Niveau | Past | Present | Future |
| --- | --- | --- | --- |
| rollingDays | — | today | tomorrow |
| weekDays | mardi | mercredi | vendredi |
| semaine | — | this_week | next_week · following_week |
| mois | — | this_month | next_month · next_month+1 |

Fusion today active (cas par défaut) :

| Niveau | Past | Present | Future |
| --- | --- | --- | --- |
| rollingDays | — | today/mercredi | tomorrow/jeudi |
| weekDays | mardi | — | vendredi |
| semaine | — | this_week | next_week · following_week |
| mois | — | this_month | next_month · next_month+1 |

Les tâches `this_week mercredi` et `this_week jeudi` s'affichent dans `today/mercredi` et `tomorrow/jeudi`. Sans tâche sur `lundi`, `mardi` ou `vendredi`, la ligne `weekDays` est absente.

Fusion désactivée (tableau du début de section) : avec une tâche sur `mardi` (passé) et une sur `vendredi` (futur), les autres jours vides : `weekDays` étant secondaire, seuls les jours Past/Future porteurs de tâche apparaissent — lundi et jeudi (vides) sont masqués ; `mercredi` (Present) reste affiché même vide. Sans aucune tâche weekday, la ligne se réduit à `— | mercredi | —`. Aucun weekday ne remonte à `this_week`. Matin/Aprem s'ajoutent au-dessus quand des tâches les occupent, dans l'ordre entrelacé.

### Affichage limité au niveau mois

Seule la ligne mois est affichée ; les sous-slots sont absents → toutes les tâches d'un mois remontent à ce mois.

| Niveau | Past | Present | Future |
| --- | --- | --- | --- |
| mois | — | this_month (↑ this_week, next_week, following_week) | next_month · next_month+1 |
