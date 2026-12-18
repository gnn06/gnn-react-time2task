import { StrictMode } from 'react';
import { vi, describe, test, expect, beforeEach } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';

import taskReducer from '../features/taskSlice';

vi.mock('../services/password-reset', () => ({
    requestPasswordReset: vi.fn(),
    verifyRecoveryToken: vi.fn(),
    updatePassword: vi.fn(),
}));

vi.mock('../features/auth-thunk', () => ({
    openSessionThunk: vi.fn(),
}));

import { verifyRecoveryToken, updatePassword } from '../services/password-reset';
import { openSessionThunk } from '../features/auth-thunk';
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
                    <Route path="/" element={<div>Application principale</div>} />
                </Routes>
            </MemoryRouter>
        );
        const withStore = <Provider store={configureStore({ reducer: { tasks: taskReducer } })}>{tree}</Provider>;
        render(strict ? <StrictMode>{withStore}</StrictMode> : withStore);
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

    describe('enregistrement du nouveau mot de passe', () => {

        const MISMATCH = 'Les deux mots de passe ne correspondent pas.';

        async function fillAndSubmit(password, confirmation) {
            verifyRecoveryToken.mockResolvedValue(SESSION);
            renderAt('/reset-password/?token_hash=hash123&type=recovery');
            const user = userEvent.setup();
            await user.type(await screen.findByLabelText('Nouveau mot de passe'), password);
            await user.type(screen.getByLabelText('Confirmation'), confirmation);
            await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
        }

        test('D1 : champs différents → message, rien n\'est envoyé', async () => {
            await fillAndSubmit('secret-1', 'secret-2');
            expect(await screen.findByText(MISMATCH)).toBeInTheDocument();
            expect(updatePassword).not.toHaveBeenCalled();
            expect(openSessionThunk).not.toHaveBeenCalled();
        });

        test('D2 : champs identiques → le nouveau mot de passe est envoyé', async () => {
            updatePassword.mockResolvedValue();
            openSessionThunk.mockReturnValue(() => Promise.resolve());
            await fillAndSubmit('secret-1', 'secret-1');
            await waitFor(() => expect(updatePassword).toHaveBeenCalledWith('secret-1'));
        });

        test('D3 : mot de passe refusé → erreur affichée, formulaire en place, pas d\'ouverture de session', async () => {
            updatePassword.mockRejectedValue(new Error('Password should be at least 6 characters.'));
            await fillAndSubmit('abc', 'abc');
            expect(await screen.findByText('Password should be at least 6 characters.')).toBeInTheDocument();
            expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeEnabled();
            expect(openSessionThunk).not.toHaveBeenCalled();
        });

        test('D3 : après une non-correspondance, le message disparaît à l\'envoi suivant', async () => {
            updatePassword.mockRejectedValue(new Error('Password should be at least 6 characters.'));
            await fillAndSubmit('abc', 'abd');
            expect(await screen.findByText(MISMATCH)).toBeInTheDocument();
            const user = userEvent.setup();
            await user.clear(screen.getByLabelText('Confirmation'));
            await user.type(screen.getByLabelText('Confirmation'), 'abc');
            await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
            expect(await screen.findByText('Password should be at least 6 characters.')).toBeInTheDocument();
            expect(screen.queryByText(MISMATCH)).not.toBeInTheDocument();
        });

        test('D4 : mot de passe accepté → ouverture de session avec la session du lien, puis application principale', async () => {
            updatePassword.mockResolvedValue();
            openSessionThunk.mockReturnValue(() => Promise.resolve());
            await fillAndSubmit('secret-1', 'secret-1');
            expect(await screen.findByText('Application principale')).toBeInTheDocument();
            expect(openSessionThunk).toHaveBeenCalledWith(SESSION);
        });

        test('D5 : le bouton est désactivé pendant l\'envoi', async () => {
            let resolve;
            updatePassword.mockReturnValue(new Promise(r => { resolve = r; }));
            openSessionThunk.mockReturnValue(() => Promise.resolve());
            await fillAndSubmit('secret-1', 'secret-1');
            await waitFor(() => expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled());
            await act(async () => { resolve(); });
        });
    });

});
