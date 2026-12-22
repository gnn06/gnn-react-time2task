import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';

import ShiftAction from './action-shift';
import tasksReducer from '../features/taskSlice';

// données et écritures de l'API, réglables test par test (par défaut : aucun snapDate, aucune tâche)
const api = vi.hoisted(() => ({ snapDates: [], tasks: [], updateTask: null, updateSnapDate: null }));

vi.mock('../features/apiSlice.js', () => ({
    useGetSnapDatesQuery: () => ({ data: api.snapDates, isSuccess: true }),
    useUpdateSnapDateMutation: () => [api.updateSnapDate ?? (() => {}), { isLoading: false, error: null }],
    useUpdateTaskMutation: () => [api.updateTask ?? (() => {}), { error: null }],
    useGetTasksQuery: () => ({ data: api.tasks }),
    useGetActivitiesQuery: () => ({ data: [] }),
}));

const createMockStore = () => configureStore({
    reducer: { tasks: tasksReducer },
    preloadedState: {
        tasks: {
            user: { id: 'user123' },
            currentActivity: 'activity1',
            currentFilter: { slots: [] }, // lu par TaskInSlot (icône « aussi sur »)
        },
    },
});

const wrapper = ({ children }) => (
    <Provider store={createMockStore()}>{children}</Provider>
);

describe('ShiftAction', () => {
    it('affiche un libellé de bouton générique valable pour tous les niveaux (jour/semaine/mois)', () => {
        render(<ShiftAction />, { wrapper });

        expect(screen.getByRole('button', { name: /Démarrer Créneau/i })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Démarrer Semaine/i })).not.toBeInTheDocument();
    });

    it("propose le niveau 'day' comme sélection par défaut à l'ouverture du dialog", () => {
        render(<ShiftAction />, { wrapper });

        fireEvent.click(screen.getByRole('button', { name: /Démarrer Créneau/i }));

        const dialog = screen.getByTestId('confirm-dialog');
        expect(within(dialog).getByText('day')).toBeInTheDocument();
    });

    it("ne mentionne plus de vocabulaire propre au niveau semaine (next/following) dans le texte explicatif", () => {
        render(<ShiftAction />, { wrapper });

        fireEvent.click(screen.getByRole('button', { name: /Démarrer Créneau/i }));

        const dialog = screen.getByTestId('confirm-dialog');
        expect(within(dialog).queryByText(/following devient next/i)).not.toBeInTheDocument();
    });
});

/**
 * Boîte « Démarrer Créneau » : N proposé, date cible et N liés, 0 cran, validation.
 * Cf. docs/slot-model-spec.md § 8, « Roulement de plusieurs crans ».
 * Date réelle : lundi 13/01/2025 ; today stocké : mercredi 08/01/2025.
 */
describe('ShiftAction — date cible et nombre de crans', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] })
        vi.setSystemTime(new Date(2025, 0, 13, 9, 0))
        api.snapDates = [
            { slotid: 'this_month', date: '2025-01-01' },
            { slotid: 'this_week', date: '2025-01-06' },
            { slotid: 'today', date: '2025-01-08' },
        ]
        api.tasks = [
            { id: 1, title: 'tâche demain', slotExpr: 'tomorrow' },
            { id: 2, title: 'tâche loin', slotExpr: 'tomorrow + 3' },
            { id: 3, title: 'tâche veille', slotExpr: 'today - 1' },
        ]
        api.updateTask = vi.fn()
        api.updateSnapDate = vi.fn()
    })
    afterEach(() => {
        vi.useRealTimers()
        api.snapDates = []
        api.tasks = []
        api.updateTask = null
        api.updateSnapDate = null
    })

    function openDialog() {
        render(<ShiftAction />, { wrapper });
        fireEvent.click(screen.getByRole('button', { name: /Démarrer Créneau/i }));
        return screen.getByTestId('confirm-dialog');
    }
    const countField  = (dialog) => within(dialog).getByLabelText('Nombre de crans');
    const targetField = (dialog) => within(dialog).getByLabelText(/Date cible/);
    const change = (field, value) => fireEvent.change(field, { target: { value } });

    it('ouverture : N proposé = écart du mercredi stocké au lundi réel (5), date cible = lundi', () => {
        const dialog = openDialog();
        expect(countField(dialog)).toHaveValue(5);
        expect(targetField(dialog)).toHaveValue('2025-01-13');
    });

    it('date de départ en lecture seule ; libellé de 0 affiché', () => {
        const dialog = openDialog();
        expect(within(dialog).getByLabelText(/Dernier démarrage/)).toHaveAttribute('readonly');
        expect(within(dialog).getByLabelText(/Dernier démarrage/)).toHaveValue('2025-01-08');
        expect(dialog).toHaveTextContent('0 : enregistre la date cible sans décaler les tâches');
    });

    it('date cible → N ; N → date cible', () => {
        const dialog = openDialog();
        change(targetField(dialog), '2025-01-10');
        expect(countField(dialog)).toHaveValue(2);
        change(countField(dialog), '3');
        expect(targetField(dialog)).toHaveValue('2025-01-11');
    });

    it('aperçu sur 3 crans : tomorrow → today - 1, tomorrow + 3 → tomorrow, today - 1 non annoncé', () => {
        const dialog = openDialog();
        change(countField(dialog), '3');
        expect(dialog).toHaveTextContent('tâche demain');
        expect(dialog).toHaveTextContent('tâche loin');
        expect(dialog).not.toHaveTextContent('tâche veille');
        const cells = [...dialog.querySelectorAll('.grid.grid-cols-3 > div')].map(el => el.textContent);
        expect(cells).toEqual(['tâche demain', 'tomorrow', 'today - 1', 'tâche loin', 'tomorrow + 3', 'tomorrow']);
    });

    it('date cible antérieure au départ → N = 0, date saisie gardée, aucune tâche annoncée', () => {
        const dialog = openDialog();
        change(targetField(dialog), '2025-01-06');
        expect(countField(dialog)).toHaveValue(0);
        expect(targetField(dialog)).toHaveValue('2025-01-06');
        expect(dialog).toHaveTextContent('Aucune tâche ne sera décalée');
        expect(dialog).toHaveTextContent('Aucune tâche à décaler');
        expect(dialog).not.toHaveTextContent('tâche demain');
    });

    it('0 saisi : la date cible saisie est gardée ; saisie vide → 0', () => {
        const dialog = openDialog();
        change(targetField(dialog), '2025-01-10');
        change(countField(dialog), '0');
        expect(targetField(dialog)).toHaveValue('2025-01-10');
        change(countField(dialog), '');
        expect(countField(dialog)).toHaveValue(0);
        expect(targetField(dialog)).toHaveValue('2025-01-10');
    });

    it('niveau semaine : date cible ramenée au lundi de sa semaine', () => {
        const dialog = openDialog();
        fireEvent.mouseDown(within(dialog).getByRole('combobox'));
        fireEvent.click(screen.getByRole('option', { name: 'week' }));
        expect(within(dialog).getByLabelText(/Dernier démarrage/)).toHaveValue('2025-01-06');
        change(targetField(dialog), '2025-01-23');
        expect(targetField(dialog)).toHaveValue('2025-01-20');
        expect(countField(dialog)).toHaveValue(2);
    });

    it('validation, 2 crans : une écriture par tâche modifiée, snapDate = date cible', () => {
        const dialog = openDialog();
        change(countField(dialog), '2');
        fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmer' }));
        expect(api.updateTask).toHaveBeenCalledTimes(2);
        expect(api.updateTask).toHaveBeenCalledWith({ id: 1, slotExpr: 'today - 1' });
        expect(api.updateTask).toHaveBeenCalledWith({ id: 2, slotExpr: 'tomorrow + 1' });
        expect(api.updateSnapDate).toHaveBeenCalledTimes(1);
        expect(api.updateSnapDate).toHaveBeenCalledWith({ id: 'today', slotid: 'today', date: '2025-01-10' });
    });

    it('validation, 0 cran : aucune tâche écrite, snapDate = date cible antérieure saisie', () => {
        const dialog = openDialog();
        change(targetField(dialog), '2025-01-06');
        fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmer' }));
        expect(api.updateTask).not.toHaveBeenCalled();
        expect(api.updateSnapDate).toHaveBeenCalledWith({ id: 'today', slotid: 'today', date: '2025-01-06' });
    });

    it('sans snapDate : date cible non modifiable', () => {
        api.snapDates = []
        const dialog = openDialog();
        expect(targetField(dialog)).toBeDisabled();
    });
});
