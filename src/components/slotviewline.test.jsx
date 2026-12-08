import { vi, describe, test, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Slot dépend de Redux/dnd/api : stub. On teste la seule responsabilité de SlotViewLine, la mise en forme des lignes
// calculées (créneaux affichés et placement couverts au niveau data, line-view.test.js).
vi.mock('./slot', () => ({
    default: ({ slot, placedTasks }) => (
        <span data-testid="slot" data-path={slot.path} data-tasks={placedTasks.map(t => t.id).join(',')}>{slot.path}</span>
    )
}));

vi.mock('./task-in-slot', () => ({
    default: ({ task, showSlotExpr }) => <span data-testid="other-task" data-show-slot-expr={String(!!showSlotExpr)}>{task.id}</span>
}));

import SlotViewLine from './slotviewline';

const paths = () => screen.getAllByTestId('slot').map(el => el.getAttribute('data-path'));
const tasksOf = (path) => screen.getAllByTestId('slot').find(el => el.getAttribute('data-path') === path)?.getAttribute('data-tasks');

afterEach(() => cleanup());

describe('SlotViewLine', () => {
    test('filtre this_week : une case par jour, ligne weekDays', () => {
        // Famille fixée : sans snapDates, le jour courant viendrait de l'horloge (ligne rollingDays en semaine).
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: null, families: ['weekDays'] }} />);
        expect(paths()).toEqual([
            'this_month this_week lundi', 'this_month this_week mardi', 'this_month this_week mercredi',
            'this_month this_week jeudi', 'this_month this_week vendredi',
        ]);
        expect(screen.getByText(/weekDays/)).toBeInTheDocument();
    });

    test('les tâches placées sont passées à leur case', () => {
        const tasks = [{ id: 't1', slotExpr: 'this_month this_week mardi' }];
        render(<SlotViewLine tasks={tasks} filterSlots={['this_month this_week']} />);
        expect(tasksOf('this_month this_week mardi')).toBe('t1');
        expect(tasksOf('this_month this_week lundi')).toBe('');
    });

    test('niveau enregistré = semaine sous un filtre this_week : la seule case this_week', () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 2 }} />);
        expect(paths()).toEqual(['this_month this_week']);
        expect(screen.getByText(/Semaine/)).toBeInTheDocument();
    });

    // this_week = lundi 2023-12-18 ; today stocké = mercredi 2023-12-20.
    const SNAP_WED = [{ slotid: 'this_week', date: '2023-12-18' }, { slotid: 'today', date: '2023-12-20' }];

    test('deux familles, today stocké = mercredi : ligne rollingDays avec today sous mercredi', () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays', 'rollingDays'] }} snapDates={SNAP_WED} />);
        expect(screen.getByText(/rollingDays/)).toBeInTheDocument();
        expect(screen.getByTestId('line-rollingDays-2')).toHaveTextContent('this_month this_week today');
    });

    test('famille rollingDays seule : pas de ligne weekDays', () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['rollingDays'] }} snapDates={SNAP_WED} />);
        expect(screen.queryByText(/weekDays/)).not.toBeInTheDocument();
        expect(paths()).toEqual(['this_month this_week today', 'this_month this_week tomorrow']);
    });

    test('fusion today : today, tomorrow et tomorrow + 1 remplacent leur weekday sur la ligne weekDays, pas de ligne rollingDays', () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays', 'rollingDays'] }}
            snapDates={SNAP_WED} fusionWeekday={'mercredi'} />);
        expect(screen.queryByText(/rollingDays/)).not.toBeInTheDocument();
        expect(paths()).toEqual(['this_month this_week lundi', 'this_month this_week mardi', 'this_month this_week today',
            'this_month this_week tomorrow', 'this_month this_week tomorrow + 1']);
    });

    const zoneCells = () => screen.getAllByTestId(/^line-others-\d+$/);

    test('zone « Autres créneaux » : dernière ligne, une cellule par colonne, présente même vide', () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays'] }} />);
        expect(screen.getByText('Autres créneaux')).toBeInTheDocument();
        expect(zoneCells()).toHaveLength(5);
        expect(screen.getAllByTestId(/^line-\w+-\d+$/).at(-1)).toBe(zoneCells().at(-1));
    });

    test('zone « Autres créneaux » : texte en info-bulle sur le titre de ligne', async () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3 }} />);
        await userEvent.hover(screen.getByText('Autres créneaux'));
        expect(await screen.findByRole('tooltip')).toHaveTextContent('Tâches de this_week sans case affichée');
    });

    test('zone « Autres créneaux » : reçoit la tâche posée sur le créneau filtré, avec son créneau', () => {
        const tasks = [{ id: 't1', slotExpr: 'this_month this_week' }];
        render(<SlotViewLine tasks={tasks} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3 }} />);
        expect(screen.getByTestId('line-others-0')).toHaveTextContent('t1');
        expect(screen.getByTestId('other-task')).toHaveAttribute('data-show-slot-expr', 'true');
    });

    test('zone « Autres créneaux » : tâches réparties sur les colonnes, dans l\'ordre', () => {
        const tasks = [1, 2, 3, 4, 5, 6].map(order => ({ id: `t${order}`, slotExpr: 'this_month this_week', order }));
        render(<SlotViewLine tasks={tasks} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays'] }} />);
        expect(zoneCells().map(cell => cell.textContent)).toEqual(['t1t6', 't2', 't3', 't4', 't5']);
    });

    test('aucune case pour les familles cochées : tableau réduit à la zone, qui reçoit les tâches', () => {
        const tasks = [{ id: 't1', slotExpr: 'this_month next_week lundi' }];
        render(<SlotViewLine tasks={tasks} filterSlots={['this_month next_week']} conf={{ levelMaxIncluded: 3, families: ['rollingDays'] }} snapDates={SNAP_WED} />);
        expect(screen.queryAllByTestId('slot')).toHaveLength(0);
        expect(zoneCells()).toHaveLength(1);
        expect(screen.getByTestId('line-others-0')).toHaveTextContent('t1');
    });

    test('jour décalé tomorrow + 1 portant une tâche : case sous vendredi (today stocké = mercredi)', () => {
        const tasks = [{ id: 't1', slotExpr: 'today + 2' }];
        render(<SlotViewLine tasks={tasks} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays', 'rollingDays'] }} snapDates={SNAP_WED} />);
        expect(screen.getByTestId('line-rollingDays-4')).toHaveTextContent('this_month this_week tomorrow + 1');
    });

    test('semaine décalée portant une tâche : colonne après following_week (filtre this_month, niveau Week)', () => {
        const tasks = [{ id: 't1', slotExpr: 'this_week + 3' }];
        render(<SlotViewLine tasks={tasks} filterSlots={['this_month']} conf={{ levelMaxIncluded: 2 }} />);
        expect(paths().at(-1)).toBe('this_month following_week + 1');
    });

    test('sans filtre créneau : un message invite à en choisir un', () => {
        render(<SlotViewLine tasks={[]} filterSlots={[]} />);
        expect(screen.queryAllByTestId('slot')).toHaveLength(0);
        expect(screen.getByText(/Choisir un créneau/)).toBeInTheDocument();
    });
});
