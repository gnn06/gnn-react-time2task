import { describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import SlotTitle from './slot-title';

const slot = { id: 'mardi', title: '', path: 'this_month this_week mardi' };

describe('SlotTitle', () => {
    test('affiche l\'id du slot', () => {
        render(<SlotTitle slot={slot} date="2024-12-31" />);
        expect(screen.getByText('mardi')).toBeInTheDocument();
    });

    test('la date n\'est pas affichée dans le texte du titre (interface allégée)', () => {
        render(<SlotTitle slot={slot} date="2024-12-31" />);
        expect(screen.queryByText(/2024-12-31/)).not.toBeInTheDocument();
    });

    test('la date est accessible (nom accessible) et apparaît dans une infobulle au survol', async () => {
        render(<SlotTitle slot={slot} date="2024-12-31" />);
        const id = screen.getByLabelText('2024-12-31');
        expect(id).toHaveTextContent('mardi');

        await userEvent.hover(id);
        expect(await screen.findByRole('tooltip')).toHaveTextContent('2024-12-31');
    });

    test('sans date : aucune infobulle ni nom accessible de date', async () => {
        render(<SlotTitle slot={slot} />);
        expect(screen.getByText('mardi')).toBeInTheDocument();
        expect(screen.queryByLabelText(/\d{4}-\d{2}/)).not.toBeInTheDocument();

        await userEvent.hover(screen.getByText('mardi'));
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    test('un nom de slot qui porte une infobulle est souligné en pointillé (repère discret)', () => {
        render(<SlotTitle slot={slot} date="2024-12-31" />);
        const id = screen.getByLabelText('2024-12-31');
        expect(id).toHaveClass('underline', 'decoration-dotted');
    });

    test('sans date (pas d\'infobulle) : pas de soulignement', () => {
        render(<SlotTitle slot={slot} />);
        const id = screen.getByText('mardi');
        expect(id).not.toHaveClass('underline');
        expect(id).not.toHaveClass('decoration-dotted');
    });

    describe('dateInline : date affichée en clair à côté de l\'id (mois, semaine)', () => {
        const week = { id: 'next_week', title: '', path: 'this_month next_week' };

        test('la date est visible dans le titre', () => {
            render(<SlotTitle slot={week} date="06/01/2025" dateInline />);
            expect(screen.getByText('next_week')).toBeInTheDocument();
            expect(screen.getByText('06/01/2025')).toBeInTheDocument();
        });

        test('pas d\'infobulle ni de soulignement', async () => {
            render(<SlotTitle slot={week} date="06/01/2025" dateInline />);
            const id = screen.getByText('next_week');
            expect(id).not.toHaveClass('underline');
            await userEvent.hover(id);
            expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
        });
    });
});
