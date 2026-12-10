# language: fr
Fonctionnalité: Vue ligne — Voir autour
  En tant qu'utilisateur qui fait la revue de sa journée
  Je veux voir, autour du créneau filtré, les tâches de ses parents et de ses frères voisins
  Afin de les réorganiser sans changer de filtre

  Contexte:
    Étant donné que today stocké est un mercredi, la fusion today active
    Et que la vue ligne est filtrée sur today, au niveau Hour, avec « Voir autour »

  Scénario: Parents et voisins repliés, dépliés au niveau direct
    Alors les parents this_month et this_week et les voisins mardi et tomorrow/jeudi sont des puces repliées
    Et le créneau filtré today/mercredi est déplié, sans compteur
    Quand je déplie mardi
    Alors mardi est une case jour qui contient la tâche de mardi après-midi
    Quand je déplie this_week
    Alors la tâche posée sur this_week est visible
    Et le panneau table ne montre que les tâches du créneau filtré

  Scénario: Déposer une tâche sur un voisin déplié, pas sur une puce
    Quand je glisse une tâche de la table sur la puce repliée de tomorrow/jeudi
    Alors le compteur de tomorrow/jeudi ne change pas
    Quand je déplie tomorrow/jeudi et j'y glisse la tâche
    Alors la tâche est dans la case tomorrow/jeudi

  Scénario: Interrupteur grisé hors vue ligne
    Étant donné que la vue est en arbre
    Alors l'interrupteur « Voir autour » est grisé
