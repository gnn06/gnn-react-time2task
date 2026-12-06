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

    test('sans filtre créneau : un message invite à en choisir un', () => {
        render(<SlotViewLine tasks={[]} filterSlots={[]} />);
        expect(screen.queryAllByTestId('slot')).toHaveLength(0);
        expect(screen.getByText(/Choisir un créneau/)).toBeInTheDocument();
    });
});
