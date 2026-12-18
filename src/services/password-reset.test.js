import { vi, describe, test, expect, beforeEach } from 'vitest';

vi.mock('./supabase', () => ({
    supabase: { auth: { resetPasswordForEmail: vi.fn(), verifyOtp: vi.fn(), updateUser: vi.fn() } }
}));

import { supabase } from './supabase';
import { buildResetRedirectUrl, requestPasswordReset, verifyRecoveryToken, updatePassword } from './password-reset';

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

describe('verifyRecoveryToken', () => {
    beforeEach(() => vi.clearAllMocks());

    test('C1 : vérifie le jeton du lien auprès de Supabase et renvoie la session', async () => {
        const session = { access_token: 'at', user: { id: 'u1', email: 'user@test.com' } };
        supabase.auth.verifyOtp.mockResolvedValue({ data: { session, user: session.user }, error: null });
        await expect(verifyRecoveryToken('hash123')).resolves.toBe(session);
        expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({ token_hash: 'hash123', type: 'recovery' });
    });

    test('C3 : jeton expiré ou déjà utilisé → lève l\'erreur de Supabase', async () => {
        supabase.auth.verifyOtp.mockResolvedValue({ data: { session: null, user: null }, error: new Error('Email link is invalid or has expired') });
        await expect(verifyRecoveryToken('hash123')).rejects.toThrow('Email link is invalid or has expired');
    });

    test('C3 : jeton absent → lève une erreur sans appeler Supabase', async () => {
        await expect(verifyRecoveryToken(null)).rejects.toThrow();
        expect(supabase.auth.verifyOtp).not.toHaveBeenCalled();
    });
});

describe('updatePassword', () => {
    beforeEach(() => vi.clearAllMocks());

    test('D2 : envoie le nouveau mot de passe à Supabase', async () => {
        supabase.auth.updateUser.mockResolvedValue({ data: { user: {} }, error: null });
        await updatePassword('nouveau-secret');
        expect(supabase.auth.updateUser).toHaveBeenCalledWith({ password: 'nouveau-secret' });
    });

    test('D3 : lève l\'erreur renvoyée par Supabase', async () => {
        supabase.auth.updateUser.mockResolvedValue({ data: { user: null }, error: new Error('Password should be at least 6 characters.') });
        await expect(updatePassword('abc')).rejects.toThrow('Password should be at least 6 characters.');
    });
});
