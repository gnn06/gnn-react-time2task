# language: fr
Fonctionnalité: Vue ligne — aperçu sans filtre créneau
  En tant qu'utilisateur qui ouvre la vue ligne sans filtre créneau
  Je veux voir un aperçu de ce que la vue affiche avec un filtre
  Afin de comprendre son intérêt plutôt que de voir un écran vide

  Contexte:
    Étant donné que today stocké est un mercredi
    Et que la vue ligne est choisie, sans filtre créneau, fusion today et « Voir autour » coupés

  Scénario: Aperçu grisé de la vue today, réglages figés, sans tâche
    Alors un message au centre, par-dessus l'aperçu, invite à choisir un créneau
    Et l'aperçu montre les parents this_month et this_week, mardi, today/mercredi et tomorrow/jeudi, dépliés
    Et la tâche posée sur mardi n'apparaît pas dans l'aperçu
    Et les menus Niveau et Familles, et les interrupteurs Fusion today et Voir autour sont grisés
