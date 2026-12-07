import { vi, describe, test, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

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

    test('fusion today : today remplace mercredi sur la ligne weekDays, pas de ligne rollingDays', () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays', 'rollingDays'] }}
            snapDates={SNAP_WED} dayEquivalence={{ today: 'mercredi', tomorrow: 'jeudi' }} />);
        expect(screen.queryByText(/rollingDays/)).not.toBeInTheDocument();
        expect(paths()).toEqual(['this_month this_week lundi', 'this_month this_week mardi', 'this_month this_week today',
            'this_month this_week tomorrow', 'this_month this_week vendredi']);
    });

    test('zone « Autres créneaux » : dernière ligne, présente même vide, avec le créneau filtré', () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3 }} />);
        const zone = screen.getByTestId('line-others');
        expect(zone).toHaveTextContent('Tâches de this_week sans case affichée');
        expect(screen.getByText('Autres créneaux')).toBeInTheDocument();
        expect(screen.getAllByTestId(/^line-(\w+-\d+|others)$/).at(-1)).toBe(zone);
    });

    test('zone « Autres créneaux » : reçoit la tâche posée sur le créneau filtré', () => {
        const tasks = [{ id: 't1', slotExpr: 'this_month this_week' }];
        render(<SlotViewLine tasks={tasks} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3 }} />);
        expect(screen.getByTestId('line-others')).toHaveTextContent('t1');
        expect(screen.getByTestId('other-task')).toHaveAttribute('data-show-slot-expr', 'true');
    });

    test('zone « Autres créneaux » : tâches sur une grille alignée sur les colonnes du tableau', () => {
        const tasks = [{ id: 't1', slotExpr: 'this_month this_week' }, { id: 't2', slotExpr: 'this_month this_week' }];
        render(<SlotViewLine tasks={tasks} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays'] }} />);
        // Sous-grille : la zone reprend les colonnes du tableau (même largeur exacte que les cases weekDays).
        const zone = screen.getByTestId('line-others');
        expect(zone.style.gridColumn).toBe('span 5');
        expect(zone.style.gridTemplateColumns).toBe('subgrid');
        expect(screen.getAllByTestId('line-others-task')).toHaveLength(2);
        // Aspect : encadré gris arrondi en retrait, posé derrière les cartes (hors sous-grille).
        expect(screen.getByTestId('line-others-bg')).toHaveClass('absolute', 'rounded', 'bg-gray-200');
        expect(zone).not.toHaveClass('bg-gray-200');
    });

    test('aucune case pour les familles cochées : tableau réduit à la zone, qui reçoit les tâches', () => {
        const tasks = [{ id: 't1', slotExpr: 'this_month next_week lundi' }];
        render(<SlotViewLine tasks={tasks} filterSlots={['this_month next_week']} conf={{ levelMaxIncluded: 3, families: ['rollingDays'] }} snapDates={SNAP_WED} />);
        expect(screen.queryAllByTestId('slot')).toHaveLength(0);
        expect(screen.queryByText(/Aucun créneau/)).not.toBeInTheDocument();
        expect(screen.getByTestId('line-others')).toHaveTextContent('t1');
    });

    test('sans filtre créneau : un message invite à en choisir un', () => {
        render(<SlotViewLine tasks={[]} filterSlots={[]} />);
        expect(screen.queryAllByTestId('slot')).toHaveLength(0);
        expect(screen.getByText(/Choisir un créneau/)).toBeInTheDocument();
    });
});
