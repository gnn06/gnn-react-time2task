import { vi, describe, test, expect, beforeEach } from 'vitest';

vi.mock('./supabase', () => ({
    supabase: { auth: { resetPasswordForEmail: vi.fn() } }
}));

import { supabase } from './supabase';
import { buildResetRedirectUrl, requestPasswordReset } from './password-reset';

describe('buildResetRedirectUrl', () => {
    test('B2 : origine + chemin de l\'application + route de réinitialisation', () => {
        expect(buildResetRedirectUrl({ origin: 'https://app.example.com', pathname: '/time2task/' }))
            .toBe('https://app.example.com/time2task/#/reset-password/');
    });

    test('B2 : application servie à la racine', () => {
        expect(buildResetRedirectUrl({ origin: 'http://localhost:5173', pathname: '/' }))
            .toBe('http://localhost:5173/#/reset-password/');
    });
});

describe('requestPasswordReset', () => {
    beforeEach(() => vi.clearAllMocks());

    test('B2 : envoie l\'email à Supabase avec l\'adresse de retour de l\'application en cours', async () => {
        supabase.auth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
        await requestPasswordReset('user@test.com');
        expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith('user@test.com', {
            redirectTo: buildResetRedirectUrl(window.location),
        });
    });

    test('B5 : lève l\'erreur renvoyée par Supabase', async () => {
        supabase.auth.resetPasswordForEmail.mockResolvedValue({ data: null, error: new Error('email rate limit exceeded') });
        await expect(requestPasswordReset('user@test.com')).rejects.toThrow('email rate limit exceeded');
    });
});
