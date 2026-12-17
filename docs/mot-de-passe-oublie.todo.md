# Mot de passe oublié — idéation

Statut : idéation en cours (pas de spec, pas de commit tant qu'elle n'est pas déclarée aboutie).

## Contexte

- Backlog Notion : carte « compléter login » (amélioration UI, valeur ajoutée 1, À faire, sans contenu).
- Existant : `src/components/login.jsx` (formulaire email + mot de passe, réutilisé pour `#/signup/`),
  `src/features/auth-thunk.js` (`signInWithPassword`, puis stockage du token et de l'utilisateur, puis chargement de la conf).
- Aucun appel à `resetPasswordForEmail` / `updateUser`, aucun traitement de l'événement `PASSWORD_RECOVERY`.

## Parcours envisagé

1. Sur l'écran de login, lien « Mot de passe oublié ? ».
2. Écran de demande : saisie de l'email, puis `supabase.auth.resetPasswordForEmail(email, { redirectTo })`, puis message de confirmation.
3. L'utilisateur clique sur le lien reçu par mail et revient dans l'application avec une session de récupération (`PASSWORD_RECOVERY`).
4. Écran « nouveau mot de passe » : `supabase.auth.updateUser({ password })`.
5. Fin du parcours (cf. question Q4).

## Questions à trancher (sens produit)

(toutes tranchées)

## Décisions

- **Q1 — Point d'entrée** : lien « Mot de passe oublié ? » uniquement sur l'écran de login, pas sur `#/signup/`.
- **Q2 — Message après la demande** : neutre (« si un compte existe pour cet email, un mail a été envoyé »).
- **Q3 — Saisie du nouveau mot de passe** : deux champs, mot de passe et confirmation ; ils doivent être identiques.
- **Q4 — Après le changement** : entrée directe dans l'application (session de récupération déjà ouverte).
- **Q5 — Lien expiré ou déjà utilisé** : message, puis retour à l'écran de demande.

- **Q6 — Périmètre** : le changement de mot de passe une fois connecté (entrée de menu) est hors périmètre.
  L'écran « nouveau mot de passe » est conçu pour pouvoir être appelé plus tard depuis le menu, sans réécriture.
  À noter alors : si l'option Supabase « Secure password change » est active, une session de plus de 24 h demande une réauthentification.

## Points techniques relevés

- **HashRouter et retour du mail** : l'application utilise `createHashRouter`. Avec le flux Supabase par défaut (implicit),
  les jetons reviennent dans le fragment `#access_token=…`, ce qui entre en conflit avec le routage par hash.
  Piste : passer le client en `flowType: 'pkce'` (retour en `?code=…`, hors fragment), à valider.
- **Sortie de session de récupération** : l'entrée dans l'application doit réutiliser la séquence de `loginThunk`
  (token, utilisateur, conf) sans la dupliquer (principe : une règle = un seul point d'application).
- **Configuration Supabase (dev et prod)** : ajouter l'URL de retour aux « Redirect URLs » et vérifier le modèle de mail « Reset password ».
  Le SMTP par défaut de Supabase est très limité (quelques mails par heure, et seulement vers les membres de l'équipe du projet) :
  pour de vrais utilisateurs, il faudra un SMTP personnalisé.
- **Tests E2E** : lire le mail ou générer le lien demande la clé `service_role`, interdite dans le dépôt. Les E2E se limiteraient donc
  à l'affichage du lien, de l'écran de demande et du message ; le reste serait couvert par les tests unitaires (client Supabase mocké).

## Découpage proposé (résultat visuel au plus tôt)

1. Lien « Mot de passe oublié ? » plus écran de demande (formulaire seul, visible).
2. Appel `resetPasswordForEmail` et message de confirmation.
3. Détection du retour par le lien du mail et affichage de l'écran « nouveau mot de passe ».
4. `updateUser` et fin de parcours (selon Q4).
5. Cas d'erreur (lien expiré, mot de passe refusé par Supabase).

## Historique
