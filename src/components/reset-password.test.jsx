import { StrictMode } from 'react';
import { vi, describe, test, expect, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';

vi.mock('../services/password-reset', () => ({
    requestPasswordReset: vi.fn(),
    verifyRecoveryToken: vi.fn(),
}));

import { verifyRecoveryToken } from '../services/password-reset';
import ResetPassword from './reset-password';
import ForgotPassword from './forgot-password';

const EXPIRED = "Le lien a expiré ou a déjà été utilisé. Saisis ton email pour en recevoir un nouveau.";
const SESSION = { access_token: 'at', user: { id: 'u1', email: 'user@test.com' } };

describe('ResetPassword', () => {

    beforeEach(() => vi.clearAllMocks());

    function renderAt(url, { strict = false } = {}) {
        const tree = (
            <MemoryRouter initialEntries={[url]}>
                <Routes>
                    <Route path="/reset-password/" element={<ResetPassword />} />
                    <Route path="/forgot-password/" element={<ForgotPassword />} />
                </Routes>
            </MemoryRouter>
        );
        render(strict ? <StrictMode>{tree}</StrictMode> : tree);
    }

    test('C1 : le jeton du lien est vérifié, avec un indicateur pendant la vérification', async () => {
        let resolve;
        verifyRecoveryToken.mockReturnValue(new Promise(r => { resolve = r; }));
        renderAt('/reset-password/?token_hash=hash123&type=recovery');
        expect(verifyRecoveryToken).toHaveBeenCalledWith('hash123');
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByLabelText('Nouveau mot de passe')).not.toBeInTheDocument();
        await act(async () => { resolve(SESSION); });
    });

    test('C1 : en StrictMode, le jeton (à usage unique) n\'est vérifié qu\'une fois', async () => {
        verifyRecoveryToken.mockResolvedValue(SESSION);
        renderAt('/reset-password/?token_hash=hash123&type=recovery', { strict: true });
        expect(await screen.findByLabelText('Nouveau mot de passe')).toBeInTheDocument();
        expect(verifyRecoveryToken).toHaveBeenCalledTimes(1);
    });

    test('C2 : jeton valide → formulaire nouveau mot de passe, confirmation, Enregistrer', async () => {
        verifyRecoveryToken.mockResolvedValue(SESSION);
        renderAt('/reset-password/?token_hash=hash123&type=recovery');
        const password = await screen.findByLabelText('Nouveau mot de passe');
        const confirmation = screen.getByLabelText('Confirmation');
        expect(password).toHaveAttribute('type', 'password');
        expect(password).toBeRequired();
        expect(confirmation).toHaveAttribute('type', 'password');
        expect(confirmation).toBeRequired();
        expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeInTheDocument();
    });

    test('C3 : jeton expiré ou déjà utilisé → écran de demande précédé du message', async () => {
        verifyRecoveryToken.mockRejectedValue(new Error('Email link is invalid or has expired'));
        renderAt('/reset-password/?token_hash=hash123&type=recovery');
        expect(await screen.findByText(EXPIRED)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Envoyer le lien' })).toBeInTheDocument();
    });

    test('C3 : jeton absent → écran de demande précédé du message', async () => {
        verifyRecoveryToken.mockRejectedValue(new Error('Lien de récupération sans jeton'));
        renderAt('/reset-password/');
        expect(await screen.findByText(EXPIRED)).toBeInTheDocument();
        expect(verifyRecoveryToken).toHaveBeenCalledWith(null);
    });

});
