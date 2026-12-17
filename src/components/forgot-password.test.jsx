import { describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

import ForgotPassword from './forgot-password';

describe('ForgotPassword', () => {

    function renderForgotPassword() {
        render(
            <MemoryRouter>
                <ForgotPassword />
            </MemoryRouter>
        );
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

});
