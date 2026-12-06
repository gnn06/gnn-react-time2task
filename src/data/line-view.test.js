import { describe, test, expect } from 'vitest';
import { buildLineGrid, layoutLine } from './line-view';
import { normalizeTasks } from './view-tasks';
import { placeTasks } from './view-placement';

// Étape 1 de la vue ligne (cf. docs/line-view-spec.md) : grille PROVISOIRE = les créneaux du niveau juste en dessous
// du créneau filtré, famille relatifParent seule (pas encore de choix de niveau, de familles, de fusion).

const cellPaths = (layout) => layout.rows.flatMap(row => row.cells.flatMap(cell => cell.slots.map(slot => slot.path)));
const run = (filterSlots, tasks = []) => {
    const { grid, tasksByPath } = placeTasks(buildLineGrid(filterSlots), normalizeTasks(tasks, { filterSlots }));
    return { layout: layoutLine(grid, filterSlots), tasksByPath };
};

describe('buildLineGrid — créneaux affichés (étape 1)', () => {
    test('sans filtre créneau : aucune case', () => {
        expect(buildLineGrid([])).toEqual([]);
    });

    test('la grille part de la racine et descend jusqu\'au créneau filtré', () => {
        const [month] = buildLineGrid(['this_month this_week']);
        expect(month.path).toBe('this_month');
        expect(month.inner.map(s => s.path)).toEqual(['this_month this_week']);
    });
});

describe('layoutLine — une ligne, une colonne par créneau affiché', () => {
    test('filtre this_week : lundi … vendredi, dans l\'ordre', () => {
        const { layout } = run(['this_month this_week']);
        expect(cellPaths(layout)).toEqual([
            'this_month this_week lundi',
            'this_month this_week mardi',
            'this_month this_week mercredi',
            'this_month this_week jeudi',
            'this_month this_week vendredi',
        ]);
        expect(layout.columns).toBe(5);
        expect(layout.rows.map(row => row.titleKey)).toEqual(['weekDays']);
    });

    test('filtre mercredi : matin, aprem', () => {
        const { layout } = run(['this_month this_week mercredi']);
        expect(cellPaths(layout)).toEqual(['this_month this_week mercredi matin', 'this_month this_week mercredi aprem']);
        expect(layout.rows[0].titleKey).toBe('weekHours');
    });

    test('filtre this_month : les trois semaines connues', () => {
        const { layout } = run(['this_month']);
        expect(cellPaths(layout)).toEqual(['this_month this_week', 'this_month next_week', 'this_month following_week']);
        expect(layout.rows[0].titleKey).toBe('semaine');
    });

    test('filtre au niveau heure : la seule case du créneau filtré', () => {
        const { layout } = run(['this_month this_week mercredi matin']);
        expect(cellPaths(layout)).toEqual(['this_month this_week mercredi matin']);
    });

    test('sans filtre créneau : aucune ligne', () => {
        expect(run([]).layout.rows).toEqual([]);
    });

    test('les cases vides sont affichées', () => {
        const { layout, tasksByPath } = run(['this_month this_week'], []);
        expect(cellPaths(layout)).toHaveLength(5);
        expect(tasksByPath.size).toBe(0);
    });
});

describe('placement (étape C commune) dans la grille de la vue ligne', () => {
    test('une tâche du jour va dans la case du jour', () => {
        const task = { id: 't1', slotExpr: 'this_month this_week mardi' };
        const { tasksByPath } = run(['this_month this_week'], [task]);
        expect(tasksByPath.get('this_month this_week mardi')).toEqual([task]);
    });

    test('une tâche plus précise que le niveau affiché remonte dans la case de son ancêtre', () => {
        const task = { id: 't1', slotExpr: 'this_month this_week mardi aprem' };
        const { tasksByPath } = run(['this_month this_week'], [task]);
        expect(tasksByPath.get('this_month this_week mardi')).toEqual([task]);
    });
});
