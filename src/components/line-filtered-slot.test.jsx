import { vi, describe, test, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// SortedTaskList dépend de Redux/api : stub. On teste le repli de la case du créneau filtré (cf. docs/line-view-spec.md).
vi.mock('./sorted-task-list', () => ({
    SortedTaskList: ({ tasks }) => <span data-testid="tasks">{tasks.map(t => t.id).join(',')}</span>,
}));

import LineFilteredSlot from './line-filtered-slot';

const FILTERED = { slot: { id: 'today', path: 'this_month this_week today', inner: [] }, title: 'Sans heure', tasks: [{ id: 'a', order: 2 }, { id: 'b', order: 1 }] };

afterEach(() => cleanup());

describe('LineFilteredSlot — case du créneau filtré, repliable', () => {
    test('repliée par défaut : puce « Sans heure » avec le nombre de tâches, tâches masquées', () => {
        render(<LineFilteredSlot filtered={FILTERED} />);
        expect(screen.getByTestId('around-crumb-line-filtered')).toHaveTextContent('Sans heure');
        expect(screen.getByTestId('around-count-line-filtered')).toHaveTextContent('2');
        expect(screen.queryByTestId('tasks')).not.toBeInTheDocument();
    });

    test('dépliée : la case, avec ses tâches triées ; repliée de nouveau', async () => {
        render(<LineFilteredSlot filtered={FILTERED} />);
        await userEvent.click(screen.getByLabelText('expand-line-filtered'));
        expect(screen.getByTestId('line-filtered')).toHaveTextContent('Sans heure');
        expect(screen.getByTestId('tasks')).toHaveTextContent('b,a');
        expect(screen.queryByTestId('around-count-line-filtered')).not.toBeInTheDocument();
        await userEvent.click(screen.getByLabelText('collapse-line-filtered'));
        expect(screen.getByTestId('around-count-line-filtered')).toHaveTextContent('2');
    });

    test('vide : présente, compteur à 0', () => {
        render(<LineFilteredSlot filtered={{ ...FILTERED, tasks: [] }} />);
        expect(screen.getByTestId('around-count-line-filtered')).toHaveTextContent('0');
    });

    test('fil d\'Ariane : la puce donnée en préfixe, un séparateur, puis la puce « Sans heure »', () => {
        render(<LineFilteredSlot filtered={FILTERED} crumbPrefix={<span data-testid="prefix">today/mercredi</span>} />);
        const prefix = screen.getByTestId('prefix');
        const crumb = screen.getByTestId('around-crumb-line-filtered');
        expect(prefix.parentElement).toBe(crumb.parentElement);
        expect(prefix.compareDocumentPosition(crumb) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(screen.getByTestId('crumb-separator')).toBeInTheDocument();
    });

    test('sans préfixe : pas de séparateur', () => {
        render(<LineFilteredSlot filtered={FILTERED} />);
        expect(screen.queryByTestId('crumb-separator')).not.toBeInTheDocument();
    });
});
