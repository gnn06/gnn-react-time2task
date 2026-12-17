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
