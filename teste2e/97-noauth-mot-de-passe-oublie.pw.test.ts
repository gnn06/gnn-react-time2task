import { test, expect } from '@playwright/test';

// Mot de passe oublié (docs/auth-spec.md). L'appel à Supabase est intercepté : aucun mail n'est envoyé.
test.describe('Mot de passe oublié', () => {

    test('A1 : le lien de l\'écran de connexion mène à l\'écran de demande', async ({ page }) => {
        await page.goto('');
        await page.getByRole('link', { name: 'Mot de passe oublié ?' }).click();
        await expect(page.getByRole('button', { name: 'Envoyer le lien' })).toBeVisible();
    });

    test('A2 : l\'écran d\'inscription n\'affiche pas le lien', async ({ page }) => {
        await page.goto('#/signup/');
        await expect(page.getByRole('button', { name: 'Sign up' })).toBeVisible();
        await expect(page.getByRole('link', { name: 'Mot de passe oublié ?' })).toHaveCount(0);
    });

    test('B1 : « Retour à la connexion » ramène à l\'écran de connexion', async ({ page }) => {
        await page.goto('#/forgot-password/');
        await page.getByRole('link', { name: 'Retour à la connexion' }).click();
        await expect(page.getByRole('button', { name: 'Login' })).toBeVisible();
    });

    test('B2-B3 : demande envoyée avec l\'adresse de retour, puis message neutre', async ({ page }) => {
        let recoverRequest: { url: string, body: any } | null = null;
        await page.route('**/auth/v1/recover**', async route => {
            recoverRequest = { url: route.request().url(), body: route.request().postDataJSON() };
            await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
        });
        await page.goto('#/forgot-password/');
        await page.getByRole('textbox', { name: 'email' }).fill('inconnu@example.com');
        await page.getByRole('button', { name: 'Envoyer le lien' }).click();
        await expect(page.getByText('Si un compte existe pour cet email, un mail contenant un lien de réinitialisation vient d\'être envoyé.')).toBeVisible();
        await expect(page.getByRole('link', { name: 'Retour à la connexion' })).toBeVisible();
        expect(recoverRequest!.body.email).toBe('inconnu@example.com');
        const appUrl = new URL(page.url());
        expect(new URL(recoverRequest!.url).searchParams.get('redirect_to'))
            .toBe(appUrl.origin + appUrl.pathname + '#/reset-password/');
    });

    test('B5 : demande refusée → l\'erreur est affichée', async ({ page }) => {
        await page.route('**/auth/v1/recover**', route => route.fulfill({
            status: 429, contentType: 'application/json',
            body: JSON.stringify({ code: 429, error_code: 'over_email_send_rate_limit', msg: 'email rate limit exceeded' }),
        }));
        await page.goto('#/forgot-password/');
        await page.getByRole('textbox', { name: 'email' }).fill('user@example.com');
        await page.getByRole('button', { name: 'Envoyer le lien' }).click();
        await expect(page.getByText('email rate limit exceeded')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Envoyer le lien' })).toBeEnabled();
    });

    const EXPIRED = 'Le lien a expiré ou a déjà été utilisé. Saisis ton email pour en recevoir un nouveau.';

    test('C3 : jeton invalide (vérifié par la base dev) → écran de demande précédé du message', async ({ page }) => {
        await page.goto('#/reset-password/?token_hash=jeton-invalide&type=recovery');
        await expect(page.getByText(EXPIRED)).toBeVisible();
        await expect(page.getByRole('button', { name: 'Envoyer le lien' })).toBeVisible();
    });

    test('C3 : lien sans jeton → écran de demande précédé du message', async ({ page }) => {
        await page.goto('#/reset-password/');
        await expect(page.getByText(EXPIRED)).toBeVisible();
    });

    test('C1-C2 : jeton valide (réponse simulée) → formulaire nouveau mot de passe', async ({ page }) => {
        let verifyBody: any = null;
        await page.route('**/auth/v1/verify**', async route => {
            verifyBody = route.request().postDataJSON();
            const now = Math.floor(Date.now() / 1000);
            await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
                access_token: 'fake-access-token', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600,
                refresh_token: 'fake-refresh-token',
                user: { id: '00000000-0000-0000-0000-000000000000', aud: 'authenticated', email: 'user@example.com',
                        app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
            }) });
        });
        await page.goto('#/reset-password/?token_hash=jeton-simule&type=recovery');
        await expect(page.getByLabel('Nouveau mot de passe')).toBeVisible();
        await expect(page.getByLabel('Confirmation')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Enregistrer' })).toBeVisible();
        expect(verifyBody).toMatchObject({ token_hash: 'jeton-simule', type: 'recovery' });
    });
});
