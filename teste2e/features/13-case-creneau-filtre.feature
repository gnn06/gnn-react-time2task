# language: fr
Fonctionnalité: Vue ligne — case du créneau filtré
  En tant qu'utilisateur qui affine sa journée
  Je veux voir les tâches sans heure au-dessus des heures
  Afin de respecter l'axe vertical, du niveau le plus large en haut au plus fin en bas

  Contexte:
    Étant donné que today stocké est un mercredi, la fusion today active
    Et que la vue ligne est filtrée sur today, au niveau Hour

  Plan du scénario: Tâche sans heure dans la case « Sans heure »
    Étant donné une tâche today sans heure et une tâche today matin
    Et « Voir autour » <option>
    Alors la case « Sans heure » est repliée, une puce qui compte une tâche
    Quand je la déplie
    Alors la tâche sans heure est dans la case « Sans heure », au-dessus des cases matin et aprem
    Et la tâche du matin est dans la case matin
    Et la zone « Autres créneaux » ne contient pas la tâche sans heure

    Exemples:
      | option     |
      | désactivé  |
      | activé     |
