# Spécifications fonctionnelles — Authentification : mot de passe oublié

Un utilisateur qui ne connaît plus son mot de passe en demande un nouveau par mail, depuis l'écran
de connexion, sans être connecté. Le lien reçu l'amène sur un écran où il choisit son nouveau mot
de passe ; il entre ensuite directement dans l'application.

La **table de loi** énonce les décisions, une règle atomique par ligne. Le **détail** en donne les
justifications. En cas de doute, la table de loi fait foi.

Hors périmètre : le changement de mot de passe d'un utilisateur connecté (entrée de menu), et
l'inscription (`#/signup/`).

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

### Ouverture de session (E1, D4)

`loginThunk` enchaîne aujourd'hui l'authentification et l'ouverture de session. La réinitialisation
a besoin de la seconde partie seule. Elle est extraite dans un thunk qui reçoit la session
(`openSessionThunk(session)` ou équivalent), appelé par `loginThunk` et par l'écran de réinitialisation.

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
- E2E (base dev) : A1, A2, B1, B3 (appel `recover` intercepté par Playwright, pour ne pas envoyer de mail),
  C3 (jeton invalide). Le parcours complet avec un vrai mail n'est pas testable sans clé `service_role`.
