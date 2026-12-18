import { supabase } from './supabase'

// Adresse de l'écran de réinitialisation de l'application en cours (docs/auth-spec.md, B2).
// Le modèle de mail Supabase « Reset password » y ajoute ?token_hash=…&type=recovery.
export function buildResetRedirectUrl({ origin, pathname }) {
    return origin + pathname + '#/reset-password/'
}

// Demande à Supabase l'envoi du mail de réinitialisation ; lève l'erreur renvoyée.
export async function requestPasswordReset(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: buildResetRedirectUrl(window.location),
    })
    if (error) throw error
}

// Vérifie le jeton du lien de récupération (docs/auth-spec.md, C1) et renvoie la session ouverte par Supabase.
// Lève une erreur si le jeton est absent, expiré ou déjà utilisé (C3).
export async function verifyRecoveryToken(tokenHash) {
    if (!tokenHash) throw new Error('Lien de récupération sans jeton')
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' })
    if (error) throw error
    return data.session
}

// Enregistre le nouveau mot de passe de l'utilisateur de la session en cours (docs/auth-spec.md, D2) ;
// lève l'erreur renvoyée (D3).
export async function updatePassword(password) {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw error
}
