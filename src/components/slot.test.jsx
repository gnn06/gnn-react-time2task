import { vi, describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { DndContext } from '@dnd-kit/core';

import { configureTestStorePreloaded } from '../features/test-store';
import { setFilterSlot } from '../features/taskSlice';

// snapDates : this_week = lundi 2024-12-30 ; next_week = 2025-01-06 ; today = 2025-01-03
vi.mock('../features/apiSlice', async (importOriginal) => ({
    ...(await importOriginal()),
    useGetSnapDatesQuery: () => ({
        data: [
            { slotid: 'this_month', date: '2025-01' },
            { slotid: 'this_week',  date: '2024-12-30' },
            { slotid: 'today',      date: '2025-01-03' },
        ],
        isSuccess: true,
    }),
}));

import Slot from './slot';

const renderSlot = (slot, tasks = [], props = {}) => render(
    <Provider store={configureTestStorePreloaded({ user: { id: 12 } })}>
        <DndContext><Slot slot={slot} placedTasks={tasks} {...props} /></DndContext>
    </Provider>
);

describe('Slot — date du titre (dd/mm/yyyy)', () => {
    test.each([
        ['mois courant',     { id: 'this_month', path: 'this_month' },                     '01/2025'],
        ['mois suivant',     { id: 'next_month', path: 'next_month' },                     '02/2025'],
        ['semaine courante', { id: 'this_week',  path: 'this_month this_week' },           '30/12/2024'],
        ['semaine suivante', { id: 'next_week',  path: 'this_month next_week' },           '06/01/2025'],
    ])('%s : date affichée en clair', (_, slot, expected) => {
        renderSlot({ ...slot, inner: [] });
        expect(screen.getByText(expected)).toBeInTheDocument();
    });

    test('jour de la semaine courante : date de cette semaine', () => {
        renderSlot({ id: 'mardi', path: 'this_month this_week mardi', inner: [] });
        expect(screen.getByLabelText('31/12/2024')).toBeInTheDocument();
    });

    test('jour de next_week : date de la semaine suivante (et non celle de la semaine courante)', () => {
        renderSlot({ id: 'mardi', path: 'this_month next_week mardi', inner: [] });
        expect(screen.getByLabelText('07/01/2025')).toBeInTheDocument();
        expect(screen.queryByLabelText('31/12/2024')).not.toBeInTheDocument();
    });

    test('jour de following_week + 1', () => {
        renderSlot({ id: 'lundi', path: 'this_month following_week + 1 lundi', inner: [] });
        expect(screen.getByLabelText('20/01/2025')).toBeInTheDocument();
    });

    test('niveau heure : aucune date', () => {
        renderSlot({ id: 'matin', path: 'this_month next_week mardi matin', inner: [] });
        expect(screen.queryByLabelText(/\d{2}\/\d{4}/)).not.toBeInTheDocument();
    });
});

// today stocké = vendredi 2025-01-03 → table de fusion 'vendredi'
describe('Slot — fusion today (placement par la table)', () => {
    const TASKS = [
        { id: 1, title: 'tache-today', slotExpr: 'today', order: 1 },
        { id: 2, title: 'tache-vendredi', slotExpr: 'this_week vendredi', order: 2 },
    ];
    const TODAY = { id: 'today', path: 'today', inner: [] };

    test('la case today reçoit aussi les tâches de son weekday équivalent', () => {
        renderSlot(TODAY, TASKS);
        expect(screen.getByText('tache-today')).toBeInTheDocument();
        expect(screen.getByText('tache-vendredi')).toBeInTheDocument();
    });
});

// today stocké = vendredi 2025-01-03 → table de fusion 'vendredi' (fusion activée par défaut)
describe('Slot — titre des cases jour fusionnées', () => {
    test('case today : titre « today/vendredi », date conservée en infobulle', () => {
        renderSlot({ id: 'today', path: 'today', inner: [] });
        expect(screen.getByText('today/vendredi')).toBeInTheDocument();
        expect(screen.getByLabelText('03/01/2025')).toBeInTheDocument();
    });
    test('case vendredi de la semaine courante (arbre) : même titre', () => {
        renderSlot({ id: 'vendredi', path: 'this_month this_week vendredi', inner: [] });
        expect(screen.getByText('today/vendredi')).toBeInTheDocument();
    });
    test('case non fusionnée : titre inchangé (id)', () => {
        renderSlot({ id: 'mardi', path: 'this_month this_week mardi', inner: [] });
        expect(screen.getByText('mardi')).toBeInTheDocument();
    });
});

describe('Slot — icône cible du filtre créneau', () => {
    const renderFiltered = (filterPath, slot) => {
        const store = configureTestStorePreloaded({ user: { id: 12 } });
        store.dispatch(setFilterSlot(filterPath));
        render(<Provider store={store}><DndContext><Slot slot={{ ...slot, inner: [] }} placedTasks={[]} /></DndContext></Provider>);
    };
    const targetButton = () => screen.getByTestId('AdsClickIcon').closest('button');

    test('filtre sous forme courte (today), case au chemin localisé : icône active', () => {
        renderFiltered('today', { id: 'today', path: 'this_month this_week today' });
        expect(targetButton().className).toMatch(/(^|\s)visible(\s|$)/);
    });

    test('filtre au chemin localisé, case sous forme courte : icône active', () => {
        renderFiltered('this_month this_week today', { id: 'today', path: 'today' });
        expect(targetButton().className).toMatch(/(^|\s)visible(\s|$)/);
    });

    test('autre créneau filtré : icône inactive', () => {
        renderFiltered('this_month this_week mardi', { id: 'today', path: 'this_month this_week today' });
        expect(targetButton().className).toMatch(/invisible/);
    });
});

describe('Slot — lecture seule (aperçu sans filtre de la vue ligne)', () => {
    const slot = { id: 'mardi', path: 'this_month this_week mardi', inner: [] };

    test('par défaut : bouton cible et zone de dépôt', () => {
        renderSlot(slot);
        expect(screen.getByRole('button')).toBeInTheDocument();
        expect(screen.getByText('Déposer ici !')).toBeInTheDocument();
    });

    test('readOnly : ni bouton cible, ni zone de dépôt', () => {
        renderSlot(slot, [], { readOnly: true });
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
        expect(screen.queryByText('Déposer ici !')).not.toBeInTheDocument();
    });
});

describe('Slot — marqueur d\'imprécision : les tâches données par impreciseTasks (calculées au placement)', () => {
    const slot = { id: 'mercredi', path: 'this_month this_week mercredi', inner: [] };
    const task = (id, slotExpr) => ({ id, title: id, slotExpr, status: 'A faire', order: 1 });
    const icons = () => screen.queryAllByTestId('FileDownloadOffIcon');

    test('tâche today posée sur la case mercredi fusionnée : marqueur', () => {
        const today = task('td', 'today');
        renderSlot(slot, [today], { impreciseTasks: [today] });
        expect(icons()).toHaveLength(1);
    });

    test('tâche remontée (absente de impreciseTasks) : pas de marqueur, même si son créneau égale la case', () => {
        renderSlot(slot, [task('me', 'this_week mercredi')], { impreciseTasks: [] });
        expect(icons()).toHaveLength(0);
    });
});
