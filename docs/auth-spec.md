# Spécifications fonctionnelles — Authentification : mot de passe oublié

Un utilisateur qui ne connaît plus son mot de passe en demande un nouveau par mail, depuis l'écran
de connexion, sans être connecté. Le lien reçu l'amène sur un écran où il choisit son nouveau mot
de passe ; il entre ensuite directement dans l'application.

La **table de loi** énonce les décisions, une règle atomique par ligne. Le **détail** en donne les
justifications. En cas de doute, la table de loi fait foi.

Hors périmètre : le changement de mot de passe d'un utilisateur connecté (entrée de menu), et
l'inscription (`#/signup/`). L'écran de réinitialisation pourra servir au premier ; à noter alors : si
l'option Supabase « Secure password change » est active, une session ouverte depuis plus de 24 h doit se
réauthentifier (code envoyé par mail) avant `updateUser`.

Backlog Notion : carte « compléter login ».

---

## Vocabulaire

- **Écran de demande** : écran où l'utilisateur saisit son email pour recevoir le lien. Route `#/forgot-password/`.
- **Lien de récupération** : lien contenu dans le mail. Il porte un jeton à usage unique et à durée limitée (réglage Supabase, 1 h par défaut).
- **Écran de réinitialisation** : écran où l'utilisateur saisit son nouveau mot de passe. Route `#/reset-password/`, atteinte par le lien de récupération.
- **Ouverture de session** : la séquence qui suit toute authentification réussie : stocker le jeton et l'utilisateur (localStorage et store), puis charger la conf utilisateur. Aujourd'hui, c'est la fin de `loginThunk`.

---

## Table de loi

| # | Règle |
|---|---|
| A1 | L'écran de connexion affiche un lien « Mot de passe oublié ? » qui mène à l'écran de demande. |
| A2 | L'écran d'inscription (`#/signup/`) n'affiche pas ce lien. |
| B1 | L'écran de demande contient un champ email obligatoire, un bouton « Envoyer le lien » et un lien « Retour à la connexion ». |
| B2 | Valider l'écran de demande envoie la demande à Supabase, avec pour adresse de retour l'écran de réinitialisation de l'application en cours (même origine, même chemin). |
| B3 | Quand Supabase accepte la demande, le formulaire est remplacé par le message : « Si un compte existe pour cet email, un mail contenant un lien de réinitialisation vient d'être envoyé. » Le lien « Retour à la connexion » reste affiché. |
| B4 | Le message de B3 est le même que l'email corresponde ou non à un compte. |
| B5 | Quand Supabase refuse la demande (ex. trop de demandes), l'erreur renvoyée est affichée et le formulaire reste en place. |
| B6 | Pendant l'envoi, le bouton est désactivé et affiche un indicateur de chargement. |
| C1 | À l'arrivée sur l'écran de réinitialisation, l'application vérifie le jeton du lien auprès de Supabase avant d'afficher le formulaire. Pendant la vérification, un indicateur de chargement est affiché. |
| C2 | Si le jeton est valide, le formulaire s'affiche : champ « Nouveau mot de passe », champ « Confirmation », bouton « Enregistrer ». |
| C3 | Si le jeton est absent, expiré ou déjà utilisé, l'application affiche l'écran de demande, précédé du message : « Le lien a expiré ou a déjà été utilisé. Saisis ton email pour en recevoir un nouveau. » |
| D1 | Si les deux champs diffèrent, le message « Les deux mots de passe ne correspondent pas. » s'affiche et rien n'est envoyé à Supabase. |
| D2 | Si les deux champs sont identiques, le nouveau mot de passe est envoyé à Supabase. |
| D3 | Si Supabase refuse le mot de passe (ex. trop court), l'erreur renvoyée est affichée et le formulaire reste en place. |
| D4 | Si Supabase accepte, l'ouverture de session est exécutée avec la session issue du lien, puis l'application principale s'affiche. |
| D5 | Pendant l'envoi, le bouton est désactivé et affiche un indicateur de chargement. |
| E1 | L'ouverture de session a un seul point d'application, utilisé par la connexion et par la réinitialisation. |
| E2 | Si un utilisateur est déjà connecté dans le navigateur quand il ouvre un lien de récupération, le lien l'emporte : la session issue du lien remplace la précédente à l'étape D4. |

---

## Détail

### Mécanique du lien (choix technique)

Supabase propose trois façons de ramener l'utilisateur dans l'application :

| Mode | Forme du retour | Problème |
|---|---|---|
| Implicite (défaut actuel du client) | jetons dans le fragment : `…/#access_token=…&type=recovery` | Le routeur de l'application utilise le fragment (`createHashRouter`) : conflit. |
| PKCE (`flowType: 'pkce'`) | code dans la query : `…/?code=…` | Le lien ne fonctionne que dans le navigateur qui a fait la demande (le vérificateur est stocké dans son localStorage). Ouvrir le mail sur un autre appareil échoue. |
| **Jeton dans le mail + `verifyOtp`** | `…/#/reset-password/?token_hash=…&type=recovery` | Demande de modifier le modèle de mail « Reset password » dans Supabase (dev et prod). |

Choix : **jeton dans le mail + `verifyOtp`**. Il fonctionne depuis n'importe quel appareil,
ne touche pas au routeur, et c'est l'application qui vérifie explicitement le jeton (C1), ce qui
donne un point unique pour traiter le lien expiré (C3).

- Modèle de mail « Reset password » (à configurer dans chaque projet Supabase) :
  `<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery">Réinitialiser mon mot de passe</a>`
- Adresse de retour envoyée par l'application (B2) : `origine + chemin + #/reset-password/`. Utiliser
  `{{ .RedirectTo }}` plutôt que `{{ .SiteURL }}` permet au même modèle de servir en local, en dev et en prod.
- Les adresses de retour doivent être déclarées dans les « Redirect URLs » de chaque projet Supabase
  (ex. `http://localhost:5173/**`, l'URL de prod suivie de `/**`).
- Le client Supabase reste en mode implicite : un lien de cette forme ne contient ni `access_token` ni `code`,
  il n'est donc pas intercepté par la détection automatique de session du client.

### Vérification du lien (C1, C3)

- La vérification est faite une seule fois par affichage de l'écran : le jeton est à usage unique, et
  `React.StrictMode` exécute deux fois les effets en dev. La promesse de vérification est mémorisée
  (`useRef`) ; un second appel échouerait et afficherait à tort « lien expiré ».
- C3 navigue vers `#/forgot-password/` (en remplaçant l'entrée d'historique) en transmettant le message
  dans l'état de navigation ; l'écran de demande affiche ce message au-dessus du formulaire tant que la
  demande n'est pas envoyée.

### Ouverture de session (E1, D4)

`loginThunk` enchaînait l'authentification et l'ouverture de session. L'ouverture de session est extraite
dans `openSessionThunk(session)` (`src/features/auth-thunk.js`), appelé par `loginThunk` et par l'écran de
réinitialisation avec la session renvoyée par la vérification du lien. Après l'ouverture, l'écran de
réinitialisation navigue vers `#/` (application principale).

### Code

- `src/services/password-reset.js` : appels Supabase (`requestPasswordReset`, `verifyRecoveryToken`,
  `updatePassword`) et adresse de retour (`buildResetRedirectUrl`).
- `src/components/forgot-password.jsx` (règles B, message de C3), `src/components/reset-password.jsx` (C, D).

### Messages d'erreur

L'écran de connexion affiche ses erreurs par `alert`. Les nouveaux écrans affichent leurs messages
dans le formulaire (B3, B5, C3, D1, D3), comme le fait le bloc de référence de la Supabase UI Library.
Écart signalé : l'écran de connexion reste en `alert` (hors périmètre), à harmoniser plus tard.

### Configuration Supabase (hors code, à faire par le propriétaire)

- Modèle de mail « Reset password » et « Redirect URLs » : cf. ci-dessus, en dev puis en prod.
- SMTP : le service par défaut n'envoie qu'aux membres de l'équipe du projet, avec un très faible débit.
  Un SMTP personnalisé est nécessaire pour de vrais utilisateurs.

### Tests

- Unitaires (client Supabase simulé) : toutes les règles.
- E2E (base dev, `teste2e/97-noauth-mot-de-passe-oublie.pw.test.ts`) : A1, A2, B1, B2-B3 et B5 (appel `recover`
  intercepté, aucun mail envoyé), C3 (jeton invalide vérifié par la base dev, lien sans jeton), C1-C2, D1 et D2-D4.
  Pour C1-C2 et D, la vérification du lien est interceptée et renvoie une vraie session du compte E2E (connexion
  sur la base dev) ; le changement de mot de passe est intercepté pour ne pas modifier celui du compte E2E.
- Non couvert automatiquement : la réception et le contenu du vrai mail (modèle et « Redirect URLs » Supabase),
  à vérifier à la main après toute modification de la configuration Supabase.
