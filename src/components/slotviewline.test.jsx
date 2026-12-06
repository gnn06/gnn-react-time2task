import { vi, describe, test, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

// Slot dépend de Redux/dnd/api : stub. On teste la seule responsabilité de SlotViewLine, la mise en forme des lignes
// calculées (créneaux affichés et placement couverts au niveau data, line-view.test.js).
vi.mock('./slot', () => ({
    default: ({ slot, placedTasks }) => (
        <span data-testid="slot" data-path={slot.path} data-tasks={placedTasks.map(t => t.id).join(',')}>{slot.path}</span>
    )
}));

import SlotViewLine from './slotviewline';

const paths = () => screen.getAllByTestId('slot').map(el => el.getAttribute('data-path'));
const tasksOf = (path) => screen.getAllByTestId('slot').find(el => el.getAttribute('data-path') === path)?.getAttribute('data-tasks');

afterEach(() => cleanup());

describe('SlotViewLine', () => {
    test('filtre this_week : une case par jour, ligne weekDays', () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} />);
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

    test('fusion today : today remplace mercredi sur la ligne weekDays, pas de ligne rollingDays', () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays', 'rollingDays'] }}
            snapDates={SNAP_WED} dayEquivalence={{ today: 'mercredi', tomorrow: 'jeudi' }} />);
        expect(screen.queryByText(/rollingDays/)).not.toBeInTheDocument();
        expect(paths()).toEqual(['this_month this_week lundi', 'this_month this_week mardi', 'this_month this_week today',
            'this_month this_week tomorrow', 'this_month this_week vendredi']);
    });

    test('aucune case pour les familles cochées : un message le dit', () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month next_week']} conf={{ levelMaxIncluded: 3, families: ['rollingDays'] }} snapDates={SNAP_WED} />);
        expect(screen.queryAllByTestId('slot')).toHaveLength(0);
        expect(screen.getByText(/Aucun créneau/)).toBeInTheDocument();
    });

    test('sans filtre créneau : un message invite à en choisir un', () => {
        render(<SlotViewLine tasks={[]} filterSlots={[]} />);
        expect(screen.queryAllByTestId('slot')).toHaveLength(0);
        expect(screen.getByText(/Choisir un créneau/)).toBeInTheDocument();
    });
});
