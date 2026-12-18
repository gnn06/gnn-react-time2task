import { vi, describe, test, expect, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';

vi.mock('../services/password-reset', () => ({
    requestPasswordReset: vi.fn(),
}));

import { requestPasswordReset } from '../services/password-reset';
import ForgotPassword from './forgot-password';

const CONFIRMATION = "Si un compte existe pour cet email, un mail contenant un lien de réinitialisation vient d'être envoyé.";

describe('ForgotPassword', () => {

    beforeEach(() => vi.clearAllMocks());

    function renderForgotPassword() {
        render(
            <MemoryRouter>
                <ForgotPassword />
            </MemoryRouter>
        );
    }

    async function submit(email = 'user@test.com') {
        const user = userEvent.setup();
        await user.type(screen.getByRole('textbox', { name: 'email' }), email);
        await user.click(screen.getByRole('button', { name: 'Envoyer le lien' }));
    }

    test('B1 : champ email obligatoire', () => {
        renderForgotPassword();
        const email = screen.getByRole('textbox', { name: 'email' });
        expect(email).toBeRequired();
        expect(email).toHaveAttribute('type', 'email');
    });

    test('B1 : bouton « Envoyer le lien »', () => {
        renderForgotPassword();
        expect(screen.getByRole('button', { name: 'Envoyer le lien' })).toBeInTheDocument();
    });

    test('B1 : lien « Retour à la connexion » vers l\'écran de connexion', () => {
        renderForgotPassword();
        expect(screen.getByRole('link', { name: 'Retour à la connexion' })).toHaveAttribute('href', '/');
    });

    test('C3 : le message transmis par la navigation précède le formulaire', () => {
        render(
            <MemoryRouter initialEntries={[{ pathname: '/', state: { notice: 'Le lien a expiré.' } }]}>
                <ForgotPassword />
            </MemoryRouter>
        );
        expect(screen.getByText('Le lien a expiré.')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Envoyer le lien' })).toBeInTheDocument();
    });

    test('B2 : la demande est envoyée avec l\'email saisi', async () => {
        requestPasswordReset.mockResolvedValue();
        renderForgotPassword();
        await submit('user@test.com');
        expect(requestPasswordReset).toHaveBeenCalledWith('user@test.com');
    });

    test('B3 : demande acceptée → le formulaire est remplacé par le message, le lien de retour reste', async () => {
        requestPasswordReset.mockResolvedValue();
        renderForgotPassword();
        await submit();
        expect(await screen.findByText(CONFIRMATION)).toBeInTheDocument();
        expect(screen.queryByRole('textbox', { name: 'email' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Envoyer le lien' })).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Retour à la connexion' })).toBeInTheDocument();
    });

    test('B5 : demande refusée → l\'erreur est affichée et le formulaire reste', async () => {
        requestPasswordReset.mockRejectedValue(new Error('email rate limit exceeded'));
        renderForgotPassword();
        await submit();
        expect(await screen.findByText('email rate limit exceeded')).toBeInTheDocument();
        expect(screen.getByRole('textbox', { name: 'email' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Envoyer le lien' })).toBeEnabled();
        expect(screen.queryByText(CONFIRMATION)).not.toBeInTheDocument();
    });

    test('B6 : le bouton est désactivé pendant l\'envoi', async () => {
        let resolve;
        requestPasswordReset.mockReturnValue(new Promise(r => { resolve = r; }));
        renderForgotPassword();
        await submit();
        await waitFor(() => expect(screen.getByRole('button', { name: 'Envoyer le lien' })).toBeDisabled());
        await act(async () => { resolve(); });
    });

});
