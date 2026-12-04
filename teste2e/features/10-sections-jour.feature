# language: fr
Fonctionnalité: Sections jour rollingDays / weekDays des deux vues
  En tant qu'utilisateur connecté
  Je veux voir mes tâches réparties dans les sections rollingDays et weekDays
  Afin de distinguer les jours relatifs au présent (today/tomorrow) des jours de la semaine

  # Ces scénarios dépendent du `today` STOCKÉ (SnapDates), pas de l'horloge : chaque
  # scénario le fixe explicitement pour un rendu déterministe, puis le restaure.
  #
  # Fusion today (cas nominal) : l'interrupteur « Fusion today » est activé par défaut. today et
  # tomorrow sont alors traités comme leur weekday équivalent de la semaine courante (today
  # stocké un mercredi : today ≡ mercredi, tomorrow ≡ jeudi), au filtre comme à l'affichage :
  # une seule case par jour, intitulée « today/mercredi ». La liste garde la case today
  # (rollingDays), l'arbre garde la case mercredi (weekDays). Le week-end, today/tomorrow n'ont
  # pas d'équivalent : pas de fusion. Un scénario dédié couvre la fusion désactivée.

  Contexte:
    Étant donné que je suis connecté et sur la page principale

  # --- Vue LISTE : axe Past / Present / Future ---

  Scénario: Liste, today mercredi — une seule case par jour fusionné
    Étant donné que le today stocké est un mercredi
    Et qu'aucune tâche n'est affectée à un weekday
    Et que je suis en vue liste
    Alors la ligne "rollingDays" affiche "today" en Present, intitulée "today/mercredi"
    Et la ligne "rollingDays" affiche "tomorrow" en Future, intitulée "tomorrow/jeudi"
    Et la ligne "weekDays" n'est pas affichée

  Scénario: Liste, weekDays — seuls les jours Past/Future porteurs de tâche s'affichent
    Étant donné que le today stocké est un mercredi
    Et qu'une tâche est affectée au créneau "mardi"
    Et qu'une tâche est affectée au créneau "vendredi"
    Et que je suis en vue liste
    Alors la ligne "weekDays" affiche "mardi" en Past et "vendredi" en Future
    Et "lundi" (vide) n'est pas affiché
    Et "jeudi" n'est pas affiché (fusionné avec tomorrow)

  Scénario: Liste, week-end — la ligne weekDays est omise, rollingDays reste
    Étant donné que le today stocké est un samedi
    Et qu'aucune tâche n'est affectée à un weekday
    Et que je suis en vue liste
    Alors la ligne "rollingDays" est affichée
    Et la ligne "weekDays" n'est pas affichée

  Scénario: Liste, ligne heure — une tâche sur today matin s'affiche au niveau heure
    Étant donné que le today stocké est un mercredi
    Et qu'une tâche est affectée au créneau "today matin"
    Et que je suis en vue liste
    Alors la ligne heure rollingDays est affichée et porte la tâche
    Et la tâche n'est pas dupliquée dans la case jour de today (placée au slot le plus précis)

  # --- Vue ARBRE : colonnes weekday (+ section rollingDays pour les jours sans équivalent) ---

  Scénario: Arbre, today mercredi — today et tomorrow rejoignent la case de leur weekday
    Étant donné que le today stocké est un mercredi
    Et qu'une tâche est affectée au créneau "today"
    Et qu'une tâche est affectée au créneau "tomorrow"
    Et que je suis en vue arbre
    Alors la tâche "today" apparaît dans la case "mercredi" de la ligne weekDays, intitulée "today/mercredi"
    Et la tâche "tomorrow" apparaît dans la case "jeudi" de la ligne weekDays, intitulée "tomorrow/jeudi"
    Et la ligne "rollingDays" n'est pas affichée

  Scénario: Arbre, tâche mixte (jours différents) — affichée dans la case de chacun de ses jours
    Étant donné que le today stocké est un mercredi
    Et qu'une tâche est affectée au créneau mixte "today jeudi"
    Et que je suis en vue arbre
    Alors la tâche apparaît dans la case "mercredi" de la ligne weekDays
    Et la tâche apparaît aussi dans la case "jeudi" de la ligne weekDays

  Scénario: Arbre, tâche mixte sur le même jour réel — une seule occurrence
    Étant donné que le today stocké est un mercredi
    Et qu'une tâche est affectée au créneau mixte "today mercredi"
    Et que je suis en vue arbre
    Alors la tâche apparaît une seule fois, dans la case "mercredi" de la ligne weekDays

  Scénario: Arbre, week-end — today et tomorrow empilés dans la colonne overflow (pas de fusion)
    Étant donné que le today stocké est un samedi
    Et qu'une tâche est affectée au créneau "today"
    Et qu'une tâche est affectée au créneau "tomorrow"
    Et que je suis en vue arbre
    Alors "today" et "tomorrow" sont empilés dans la colonne overflow en fin de ligne

  # --- Vérité unique : le filtre courant pilote AUSSI la vue (SlotPanel ≡ TaskPanel) ---
  # Un filtre étranger aux créneaux (statut) doit réduire le contenu de la vue comme
  # celui de la liste des tâches : les deux panneaux affichent le même ensemble.
  # vendredi plutôt que jeudi : avec la fusion today (today = mercredi), jeudi rejoint tomorrow en liste.

  Scénario: Liste, vérité unique — le filtre statut masque la tâche dans la vue
    Étant donné que le today stocké est un mercredi
    Et qu'une tâche "en cours" est affectée au créneau "mardi"
    Et qu'une tâche "à faire" est affectée au créneau "vendredi"
    Et que je suis en vue liste
    Quand je filtre sur le statut "en cours"
    Alors la tâche "mardi" reste visible dans la vue et dans la liste des tâches
    Et la tâche "vendredi" disparaît de la vue et de la liste des tâches

  Scénario: Arbre, vérité unique — le filtre statut masque la tâche dans la vue
    Étant donné que le today stocké est un mercredi
    Et qu'une tâche "en cours" est affectée au créneau "mardi"
    Et qu'une tâche "à faire" est affectée au créneau "vendredi"
    Et que je suis en vue arbre
    Quand je filtre sur le statut "en cours"
    Alors la tâche "mardi" reste visible dans la vue et dans la liste des tâches
    Et la tâche "vendredi" disparaît de la vue et de la liste des tâches

  # --- Filtrage par slot avec la fusion today ---
  # Clic simple : un seul créneau filtré. Ctrl+clic : ajout d'un second créneau, deux au plus
  # (review de fin de journée : today + tomorrow). Avec la fusion, today et son weekday (mercredi) sont
  # équivalents : filtrer l'un montre les tâches des deux.

  Scénario: Fusion today — filtrer today montre aussi les tâches de son weekday
    Étant donné que le today stocké est un mercredi
    Et qu'une tâche est affectée au créneau "today"
    Et qu'une tâche est affectée au créneau "mercredi"
    Et qu'une tâche témoin est affectée au créneau "jeudi"
    Quand je filtre sur le créneau "today"
    Alors la tâche "today" et la tâche "mercredi" restent visibles dans la vue et dans la liste des tâches
    Et la tâche témoin "jeudi" disparaît de la vue et de la liste des tâches

  Scénario: Deux créneaux filtrés — today puis tomorrow montrent aujourd'hui et demain
    Étant donné que le today stocké est un mercredi
    Et qu'une tâche est affectée au créneau "today"
    Et qu'une tâche est affectée au créneau "mercredi"
    Et qu'une tâche est affectée au créneau "jeudi"
    Quand je filtre sur le créneau "today" puis, avec Ctrl, sur le créneau "tomorrow"
    Alors le filtre porte sur "today" et "tomorrow"
    Et les trois tâches sont visibles dans la vue et dans la liste des tâches

  Scénario: Clic simple — un seul créneau filtré
    Étant donné que le today stocké est un mercredi
    Quand je filtre sur le créneau "today" puis sur le créneau "tomorrow" sans Ctrl
    Alors le filtre ne porte que sur "tomorrow"

  Scénario: Troisième créneau filtré — le plus ancien est remplacé
    Étant donné que le today stocké est un mercredi
    Quand je filtre sur "vendredi", puis avec Ctrl "tomorrow", puis "today"
    Alors le filtre porte sur "tomorrow" et "today"

  Scénario: Créneau rechoisi — il est retiré du filtre
    Étant donné que le today stocké est un mercredi
    Quand je filtre sur "today", puis avec Ctrl "tomorrow", puis "today"
    Alors le filtre ne porte que sur "tomorrow"

  Scénario: Sélecteur du filtre sous fusion — today/mercredi proposé une seule fois
    Étant donné que le today stocké est un mercredi
    Quand j'ouvre le sélecteur du filtre créneau
    Alors la carte "today" s'intitule "today/mercredi" et la carte "tomorrow" "tomorrow/jeudi"
    Et les cartes "mercredi" et "jeudi" de la semaine courante ne sont pas proposées
    Et les autres jours de la semaine (ex. "mardi") restent proposés

  # --- Filtrage par slot : une tâche multiple n'apparaît qu'au créneau filtré ---

  Scénario: Arbre, filtre créneau — une tâche multiple n'apparaît plus qu'une fois, au créneau filtré
    Étant donné que le today stocké est un mercredi
    Et qu'une tâche est affectée au créneau multiple "mardi jeudi"
    Et que je suis en vue arbre
    Alors la tâche apparaît sous "mardi" et sous "jeudi"
    Quand je filtre sur le créneau "mardi"
    Alors la tâche n'apparaît plus que sous "mardi", avec l'icône « aussi sur : jeudi »
    Et la tâche reste visible dans la liste des tâches

  # --- Fusion today désactivée : retour aux familles séparées ---
  # Scénario volontairement léger : les cas principaux seulement, et la persistance du réglage.

  Scénario: Fusion désactivée — today et mercredi retrouvent chacun leur case
    Étant donné que le today stocké est un mercredi
    Et qu'une tâche est affectée au créneau "today"
    Et qu'une tâche est affectée au créneau "mercredi"
    Et que je suis en vue liste
    Quand je désactive l'interrupteur "Fusion today"
    Alors la ligne "weekDays" affiche "mercredi" en Present, avec la tâche "mercredi"
    Et la case "today" ne contient que la tâche "today", intitulée "today"
    Quand je passe en vue arbre
    Alors la ligne "rollingDays" affiche la tâche "today" sous la colonne "mercredi"
    Quand je recharge la page
    Alors l'interrupteur "Fusion today" est toujours désactivé

  # --- Bubbling : réduire le niveau max fait remonter la tâche (elle reste visible) ---
  # Une tâche affectée à un slot plus profond que le niveau affiché ne disparaît pas :
  # elle remonte au parent visible le plus proche.

  Scénario: Liste, bubbling — réduire le niveau max au niveau semaine fait remonter la tâche
    Étant donné que le today stocké est un mercredi
    Et qu'une tâche est affectée au créneau "mardi"
    Et que je suis en vue liste
    Alors la tâche apparaît au niveau jour, sous "mardi"
    Quand je règle le niveau le plus profond sur "semaine"
    Alors la ligne jour n'est plus affichée
    Et la tâche remonte sous "this_week" et reste visible

  Scénario: Arbre, bubbling — réduire le niveau max au niveau semaine fait remonter la tâche
    Étant donné que le today stocké est un mercredi
    Et qu'une tâche est affectée au créneau "mardi"
    Et que je suis en vue arbre
    Alors la tâche apparaît au niveau jour, sous "mardi"
    Quand je règle le niveau le plus profond sur "semaine"
    Alors la ligne jour n'est plus affichée
    Et la tâche remonte sous "this_week" et reste visible
