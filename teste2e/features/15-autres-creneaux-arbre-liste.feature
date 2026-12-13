# language: fr
Fonctionnalité: Zone « Autres créneaux » dans les vues arbre et liste
  En tant qu'utilisateur
  Je veux voir dans le panneau des créneaux toutes les tâches du filtre
  Afin de ne perdre aucune tâche, même sans créneau

  Contexte:
    Étant donné qu'une tâche n'a pas de créneau, sans filtre créneau

  Plan du scénario: La tâche sans créneau est dans la zone « Autres créneaux », en bas
    Quand je choisis la vue <vue>
    Alors la zone « Autres créneaux » est en bas, nommée par sa puce
    Et la tâche sans créneau y est visible

    Exemples:
      | vue  |
      | Tree |
      | List |
