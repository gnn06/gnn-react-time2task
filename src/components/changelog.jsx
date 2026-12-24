import { Link } from "react-router";
import Markdown from 'react-markdown'

export const RELEASE = '23/12/2026';

const text = `
23/12/2026
==========
- mise à jour technique des librairies (React Router 8, TypeScript 7, Vitest 5, motion 15, MUI 9.6, Supabase…) : aucun changement visible dans l'application
- correctif de sécurité : faille de la librairie parse5, utilisée par les tests

22/12/2026
==========
- Démarrer Créneau : un champ « Nombre de crans » décale le niveau choisi de plusieurs jours, semaines ou mois en une seule validation, avec le même résultat que plusieurs validations successives (tomorrow → today - 1 sur 3 jours ; une tâche déjà en - 1 ne recule plus). L'aperçu montre le créneau final de chaque tâche
- Démarrer Créneau : le nombre de crans proposé est l'écart entre le dernier démarrage et aujourd'hui (jours calendaires : 3 le lundi après un démarrage le vendredi ; semaines du lundi au lundi ; mois), 1 si le niveau est déjà démarré
- Démarrer Créneau : le dernier démarrage n'est plus modifiable ; on choisit la date cible, et date cible et nombre de crans se recalculent l'un l'autre (une date de semaine est ramenée à son lundi)
- Démarrer Créneau : 0 cran enregistre la date cible sans décaler les tâches, pour corriger la date de démarrage, y compris vers une date antérieure ; une date cible antérieure au dernier démarrage met le nombre de crans à 0
- Démarrer Créneau : champs MUI espacés, mêmes formats de date, et la boîte ne change plus de hauteur quand on modifie la date ou le nombre de crans

19/12/2026
==========
- nouveaux créneaux de la période précédente : today - 1 (la veille), this_week - 1 (la semaine précédente), this_month - 1 (le mois précédent). Ce sont des créneaux comme les autres, datés (infobulle ou titre), triés avant leur ancre, sans prochain créneau
- Démarrer Jour, Démarrer Semaine et Démarrer Mois : today, this_week et this_month passent en - 1 au lieu de rester tels quels ; une tâche déjà en - 1 ne recule plus. La suite du créneau est gardée (today aprem → today - 1 aprem, this_week mardi → this_week - 1 mardi) ; les répétitions (every, chaque) ne changent pas
- vues arbre, liste et ligne : la période précédente a sa case quand une tâche la porte, avant son ancre (arbre : la veille dans la colonne de son jour, débordement le lundi ; liste : colonne Past ; vue ligne : la veille et la semaine précédente, pas le mois)
- fusion today : today - 1 est fusionné avec le jour de la veille (today - 1/mardi un mercredi) ; en vue ligne, sa case remplace mardi, même vide
- vue ligne, « Voir autour » : la période précédente est le voisin de gauche (today - 1/mardi avec un filtre today, this_week - 1 avec this_week, this_month - 1 avec this_month)
- sélecteur de créneau d'une tâche : today - 1, this_week - 1 et this_month - 1 ne sont proposés qu'à une tâche qui les porte, cochés, avant leur ancre ; la flèche avant les fait passer à leur ancre
- FIX déposer une tâche tomorrow + 1 sur la case tomorrow ne faisait rien ; tomorrow s'ajoute maintenant à la tâche

18/12/2026
==========
- mot de passe oublié : un lien « Mot de passe oublié ? » sur l'écran de connexion permet de recevoir par mail un lien de réinitialisation. Le message de confirmation est le même que l'email corresponde ou non à un compte
- le lien du mail ouvre un écran où l'on saisit le nouveau mot de passe deux fois ; une fois enregistré, on entre directement dans l'application. Un lien expiré ou déjà utilisé ramène à la demande d'un nouveau lien

13/12/2026
==========
- FIX vues arbre, liste et ligne : l'icône « imprécise » manquait sur une tâche today rangée dans la case de son jour avec la fusion today (today/mercredi), et sur une tâche entièrement désactivée ; elle est maintenant calculée au placement des tâches
- vues arbre et liste : la zone « Autres créneaux » de la vue ligne arrive en bas des deux vues, avec les mêmes règles (puce avec compteur, toujours affichée, chaque tâche avec son créneau) ; les tâches sans créneau, jusqu'ici absentes du panneau des créneaux, y sont visibles
- FIX vue ligne : avec un filtre par expression, une tâche sans créneau n'apparaissait nulle part ; elle va maintenant dans la zone « Autres créneaux »
- vue ligne : la zone « Autres créneaux » est nommée par une puce grise « Autres créneaux » avec le nombre de ses tâches (info-bulle : ce qu'elle contient), toujours affichée, même vide
- vue ligne sans filtre créneau : au lieu du seul message « Choisir un créneau à filtrer », la vue montre un aperçu grisé de ce qu'elle affiche avec un filtre sur today (fil d'Ariane this_month › this_week, la veille, today, le lendemain, tout déplié, cases vides, dates réelles), avec au centre un message qui invite à choisir un créneau. Les menus Niveau et Familles et les interrupteurs Fusion today et Voir autour sont grisés tant qu'il n'y a pas de filtre
- vue ligne : avec un filtre sur plusieurs créneaux (Ctrl+clic dans le sélecteur), la vue affiche « La vue ligne n'affiche qu'un seul créneau : n'en garder qu'un dans le filtre. » au lieu de ne montrer que le premier créneau

12/12/2026
==========
- vue ligne : le menu « Familles » devient une liste à choix unique (Toutes les familles, Jours de la semaine, Jours glissants) au lieu de cases à cocher ; combiné à l'interrupteur « Fusion today », il donne toujours les six façons de voir les jours

11/12/2026
==========
- FIX vue ligne, « Voir autour » sans fusion today avec les deux familles : avec un filtre sur today, le jour d'avant (mardi) n'apparaissait pas. Les voisins sont maintenant les créneaux des colonnes d'à côté, un par famille : mardi avant, jeudi et tomorrow empilés après
- vue ligne, « Voir autour » sans fusion today avec les deux familles : dans la colonne du créneau filtré, chaque jour a sa puce puis son contenu (today en premier, avec son fil d'Ariane en haut, puis mercredi), comme les colonnes voisines, qui suivent le même ordre (tomorrow puis jeudi) ; plus de titres de famille ni d'espaces en trop
- vue ligne, « Voir autour » : toutes les puces dépliées ont le même bleu que la puce du créneau filtré
- vue ligne : plus d'en-têtes (ni « Créneau » en haut, ni titres de ligne à gauche comme weekDays, Au-dessus ou Autres créneaux), pour gagner de la place ; les cases et les puces portent le nom de leur créneau

10/12/2026
==========
- vue ligne : les tâches posées sur le créneau filtré sans être plus précises (une tâche « today » sans heure avec le niveau Hour, une tâche « this_week » sans jour avec le niveau Day) sont dans une case « Sans heure » / « Sans jour » au-dessus des cases, et non plus dans la zone « Autres créneaux » : du plus large en haut au plus fin en bas. La case est repliée par défaut (une puce avec le nombre de tâches, ▸ pour la déplier) et présente même vide ; on ne peut pas y déposer de tâche. Avec « Voir autour », sa puce suit celle du créneau filtré en fil d'Ariane (« today/mercredi › Sans heure »)
- vue ligne, « Voir autour » : on ne dépose plus une tâche sur une puce repliée ; on déplie le créneau et on dépose dans sa case

09/12/2026
==========
- vue ligne : interrupteur « Voir autour » (revue de début ou de fin de journée), conservé d'une session à l'autre. Avec un filtre sur un seul créneau, la vue montre aussi ses parents (fil d'Ariane « this_month › this_week ») et ses frères voisins (le jour d'avant et celui d'après), repliés : une puce avec le nombre de tâches. Un clic sur ▸ déplie le créneau (un frère s'ouvre en une case jour, avec les tâches de ses heures) ; le créneau filtré reste toujours déplié. On peut déposer une tâche de la table sur la puce d'un créneau replié. Seul le panneau des créneaux est élargi : la table garde le filtre. Interrupteur grisé hors vue ligne, sans filtre ou avec un filtre à plusieurs créneaux

08/12/2026
==========
- nouvelle vue « Ligne » (menu Vue du panneau des créneaux) : avec un filtre créneau, elle affiche les créneaux contenus dans le créneau filtré, au niveau du filtre ou au niveau suivant (menu Niveau), en lignes par famille (jours de la semaine, jours glissants) ; mêmes règles de placement des tâches que les vues tree et list
- vue ligne : menu « Familles » pour choisir les familles affichées (Toutes, jours de la semaine, jours glissants), conservé d'une session à l'autre ; grisé avec une info-bulle quand il n'a pas d'effet
- vue ligne : zone « Autres créneaux » en bas du tableau, pour les tâches du créneau filtré qui n'ont pas de case affichée (par exemple une tâche posée sur la semaine) ; chaque tâche y montre son créneau
- vue ligne : jours décalés (tomorrow + 1…) et semaines décalées (following_week + 1…) affichés quand une tâche y est placée
- fusion today étendue aux jours décalés : tomorrow + 1 est traité comme son jour de la semaine (jeudi quand on est mardi), dans toutes les vues et au filtre ; la case s'intitule « tomorrow + 1/jeudi ». En vue ligne, sous fusion, chaque jour glissant de la semaine remplace son jour de la semaine, même vide
- FIX : avec la fusion active et un filtre sur today, l'icône cible de la case today ne reconnaissait pas le créneau filtré

05/12/2026
==========
- fenêtre de la tâche : une expression saisie dont un créneau en contient un autre (this_week | this_week vendredi) est enregistrée sans le créneau englobant (this_week vendredi), comme le fait le sélecteur de créneau
- « aussi sur : … » ne cite plus les créneaux désactivés d'une tâche qui a encore un créneau actif
- vue list : le bouton de repli des cases est retiré ; il n'avait aucun effet dans cette vue (le repli ne s'applique qu'à la vue tree)
- vue list : une tâche à plusieurs créneaux apparaît dans la case de chacun d'eux, comme dans la vue tree
- vue list : un créneau désactivé (disable) d'une tâche à plusieurs créneaux n'est plus affiché si la tâche en a un actif ; une tâche entièrement désactivée s'affiche sur son créneau
- vue list : calcul de l'affichage réécrit, commun avec la vue tree (chaque tâche est lue une seule fois)

04/12/2026
==========
- filtre créneau : le sélecteur reste à un seul créneau par défaut ; Ctrl+clic (Cmd+clic sur Mac) ajoute un second créneau (par exemple today et tomorrow, pour la review de planning de fin de journée). Un troisième remplace le plus ancien ; rechoisir un créneau le retire. L'icône cible des cases reste à un seul créneau
- table des tâches : l'ordre des tâches se change par glisser-déposer. Glissez la poignée d'une tâche sur une autre ligne du même créneau : elle se place avant (en montant) ou après (en descendant) la ligne cible. La ligne cible se surligne quand le dépôt est possible ; sur un autre créneau, ou hors du groupe en cas de regroupement, il est ignoré. Déposer sur un créneau du panneau de gauche assigne toujours le créneau. Les tâches sans ordre (anciennes tâches) sont aussi réordonnables : les tâches du créneau reçoivent alors un ordre
- FIX : les tâches sans créneau ne respectaient pas leur ordre dans la table ; elles sont maintenant triées par ordre
- FIX : dans les cases des vues par créneau, une tâche sans ordre passait avant les autres ; elle passe maintenant après, comme dans la table
- FIX vue tree : le bouton de repli ne repliait pas une semaine (ou un mois) qui portait des tâches plus précises ; les jours restaient affichés. Les tâches restent maintenant dans la case repliée, comme avec le niveau max
- vue tree : une tâche à plusieurs créneaux apparaît dans la case de chacun d'eux, même quand l'un contient l'autre (this_week et this_week mardi) ; avant, un de ses créneaux pouvait n'être affiché nulle part
- vue tree : un créneau désactivé (disable) d'une tâche à plusieurs créneaux n'est plus affiché si la tâche en a un actif ; une tâche entièrement désactivée s'affiche sur son créneau (et non plus dans la case du mois)
- vue tree : calcul de l'affichage réécrit (plus rapide : chaque tâche est lue une seule fois)

02/12/2026
==========
- vues list et tree, sélecteurs de créneaux (filtre créneau, choix du créneau d'une tâche) : la date des mois (mm/aaaa) et des semaines (jj/mm/aaaa, date du lundi) est affichée en clair à côté de leur nom ; les jours gardent leur date en infobulle, désormais au format jj/mm/aaaa

01/12/2026
==========
- fusion today : aujourd'hui et demain sont traités comme leur jour de la semaine (today = mercredi, tomorrow = jeudi quand on est mercredi), au filtre comme dans les vues. Le créneau des tâches n'est jamais modifié
- filtre créneau : filtrer today montre aussi les tâches du jour de la semaine correspondant, et inversement. Un seul créneau est filtré à la fois : en choisir un autre remplace le précédent
- vue list : une seule case par jour, intitulée « today/mercredi » ; les tâches du jour de la semaine y rejoignent celles de today et peuvent être triées ensemble
- vue tree : today et tomorrow rejoignent la case de leur jour de la semaine, intitulée « today/mercredi » ; la ligne rollingDays n'apparaît plus en semaine
- interrupteur « Fusion today » dans le panneau des créneaux (activé par défaut, conservé d'une session à l'autre) pour revenir aux deux familles séparées
- sélecteur du filtre créneau : sous fusion, today/mercredi n'est proposé qu'une fois (carte « today/mercredi ») ; le filtre enregistré suit le jour courant le lendemain

27/11/2026
==========
- FIX : la date affichée sur un jour d'une semaine suivante (par exemple le mardi de la semaine prochaine) était celle de la semaine courante
- la date des créneaux (mois, semaine, jour) s'affiche dans une infobulle au survol de leur nom, dans les vues et dans les sélecteurs de créneaux (choix d'un créneau de tâche, filtre créneau) : interface allégée

26/11/2026
==========
- vues par créneau : quand un filtre créneau est actif, une tâche multiple n'apparaît plus qu'au créneau filtré (plus de doublon). Une icône sur la carte indique ses autres créneaux

25/11/2026
==========
- les filtres (créneau, texte de la barre de recherche, menu Filtres) sont conservés après un rafraîchissement ou une réouverture de l'application
- au démarrage, la vue et les filtres sont chargés en un seul appel et l'écran de chargement reste affiché jusqu'à leur restauration : plus de saut visuel

24/11/2026
==========
- nouveau filtre « aucune répétition » (menu Filtres › créneau) : n'affiche que les tâches non répétitives
- vues par créneau : une icône de répétition apparaît avant l'étoile sur les tâches répétitives

06/08/2026
==========
- FIX : le « prochain créneau » (fiche tâche) et la colonne « Prochain slot » de la liste affichaient une tâche de la semaine comme encore à venir même si déjà passée, quand consultés un samedi ou un dimanche

02/08/2026
==========
- possible d'activer la répétition (every N) sur les créneaux today/tomorrow, comme sur les autres créneaux

28/07/2026
==========
- nouveaux créneaux « today » et « tomorrow » : une tâche peut être posée sur aujourd'hui ou demain, et plus seulement sur un jour de la semaine. Les deux familles de jour cohabitent dans les vues, les jours de la semaine (weekDays) sur une ligne, aujourd'hui et demain (rollingDays) sur une autre
- chaque jour de la semaine a désormais sa propre case en vue list. Une tâche sur mercredi ne remonte plus à la semaine : this_week ne regroupe plus que les tâches réellement imprécises
- possible de filtrer deux créneaux (today et un jour de la semaine)
- les options « Voir les tâches du jour », « voir les répétitions » et « Slot strict » laissent place à des filtres
- vue tree : la colonne de titre marque la profondeur du niveau par des chevrons (› Mois, ›› Semaine, ››› jours, ›››› Matin / Aprem)
- édition d'une tâche : le menu contextuel de la ligne devient un bouton d'édition, la suppression passe dans le dialog
- FIX : un créneau décalé « today + N » ou « tomorrow + N » ne fait plus planter l'application

30/05/2026
==========
- add next_slot field (depends on status of task)
- add spinners
- fix : use of max level in slot view

29/04/2026
==========
- upgrade

16/04/2026
==========
- Todo action excludes 'terminé' and 'fait-à repositionner' tasks
- UI improvement in login page
- Dashed table in slot view tree
- UI add dashed border in task list

25/03/2026
==========
- tasks in 2 columns
- persist all configuration of slot view (show repeat, level, slot strit)

11/03/2026
==========
- move command with filter

08/03/2026
==========
- change 'list' slot view to grid
- change 'task' list UI (white background, dashed border)
- review app and filter toolbars, global UI improvement


26/02/2026
==========
- add filter menu

28/01/2026
==========
- add nextAction, url and favorite to table view

18/12/2025
==========
- add nextAction, url and favorite to task

07/12/2025
==========
- algn status in slot view
- can create activity directly from select.
- group table rows by activity

28/11/2025
==========
- sort task with mouse in slot view 

21/11/2025
==========
- add slot list view, 3 columns with arrows
- add status color in slot
- text filter ovverride slot filter

16/09/2025
==========
- compute date of nextr_week + 2
- text filtre override slot filter

10/03/2025
==========
- add contextual menu on row
- add sign up (hidden)
- UI lets show or hide repeat task in slot panel
- UI lets choice between strict or not slot filtering
- make slot and task panel scrollable keeping toolbar fixe

02/03/2025
==========
- Todo action limited to status != 'fait'
- add animation in shift dialog
- show repeated slot
- remove add and remove buttons in selection dialog
- filter by title without title:

18/02/2025
==========
- switch view
- add target button on slot to filter one slot and on task row to filter one task
- add drag&drop of task on slot
- add 'creer tâche' button
- remove slot expression field in task list and add 'choix créneau' button on row
- refact task detail dialog

03/02/2025
==========
- create status: filter ; FIX status 'fait-à repositinner' (wihout o)
- slot view conf can be change with json view
- drag and drop
- next_week as row
- add button to open slot selection in slot view
- filter persists over authentification expiration
- add CTRL-K to access filter field
- add collapse/expand in Slot view

09/01/2025
==========
- cleanup js console
- fix 401
- add reference date when shift

20/12/2024
==========
- FIX 'every this_week mardi disable jeudi' ; refactor parser

07/12/2024
==========
- new slot selection window, manage add, remove, repeat, disable, shift command, open with double click
- fix task with disable not showed 

15/10/2024
==========
- fix crash on error expression
- create text filter ERROR

07/10/2024
==========
- create isStatusARepo filter

25/09/2024
==========
- create isMulti filter and isDisable filter
- add 1, M, R for Unique, Multi Repear
- add choose of max level of slot view

29/07/2024
==========
- acitivty with color (except error et UT)
- migrate from create-react-app to vite & vitest + testing library with msw
- fix this_week disappearing when shift of 'every 1 this_week'

15/07/2024
==========
- task without order at end
- fix : crash when a task has no slot
- fix : order 0 not persisted

03/07/2024
==========
- fix : 'jeudi NONE' don't match 'week mardi jeudi' (multi)
- create filter EVERY1 (and rename EVERY2)
- 'every this_week' = 'every 1 this_week'
- fix : 'lundi NONE' matches 'week lundi'

27/06/2024
==========
- FIX : shift 'every 2 this_week' = 'every 2 next_week'
- fix : shift 'every 2 this_week lundi matin vendredi aprem' (parsing error)
- fix : group 'week' with 'this_week'
- fix : 'mercredi  NONE' don't match next_week

15/06/2024
==========
- introduces 'month', 'week' or 'day' ; 'chaque lundi' is deprecated, replace by 'week lundi'. Fix 'chaque lundi' invisible in slot view.

09/06/2024
==========
- fix 'every 2 this_week next_week', Refact Parser.

17/05/2024
==========
- 'every n', 'EVERY2' is deprecated

01/05/2024
==========
- create new task with last row of table

30/04/2024
==========
- create new task with last row of table

25/04/2024
==========
- manage next_(week|month) + 1, sort, filter, slot view, group, shift
- Can choose level to shift

13/04/2024
==========
- add an action to shift slots
- add an action to set task to 'to do'
- add an empty row to create new task

27/03/2024
==========
- when 'jeudi|(caret)', this_month is not automaticaly selected in the drpodown
- when 'title:something|(caret)' show all possible suggestions
- add icon on unique task
- add Group

20/03/2024
==========
- refactor typescript as devDependency
- fix crash when filter 'mardi mercredi' with error message
- fix 'this_month EVERY2 this_week jeudi' don't filtered by 'jeudi'
- unit test TaskFilter with testing-library ; add ID ; need keyCode refactor
- use status color in slot view
- add resizable panels
- better dropdown (filtering, showing)
- edit task in dialog
- enterNumpad

06/03/2024
==========
- create EVERY2 flag. Use it as 'EVERY2 this_week mardi'. At the end of week, change 'EVERY2 this_week' into 'EVERY2 following_week'. NOREPEAT manages EVERY2.
- bug fixes (crash filter 'mardi AND', 'this_month EVERY2 next_week jeudi', 'disable chaque lundi aprem this_week mercredi')
- refactoring

02/03/2024
==========
- create NOREPEAT filter for tasks which don't have 'chaque' (found bug parsing this_week chaque mardi aprem)
- make 'title:' filter case insensitive
- create NONE filter for exact slot equality ('mercredi NONE' doesn't match 'mercredi aprem')

26/02/2024
==========
- rajoute les slots manquants mercredi, jeudi et next_month
- fix parse many spaces
- fix empty slotExpr
- filter 'archivé' (don't use BDD view) with bdd "Etat" default value to 'A faire'
- add help on expression and methodo
- update order and title onBlur and enter key
- add help on expresion nito a dialog
- move methodo help into page, add react-router with error page, use hash  router for github pages
- add changelog page reachable from app menu, using react-markdown

21/02/2024
==========
- Switch to supabase.co with authenticated access
- Manage login with refresh token
- Store user into Redux store and sessionStorage
`

export default function Changelog() {
    return <div>
        <Link to={'/'}>Retour à l'application</Link>
        <Markdown>{text}</Markdown>
    </div>
}