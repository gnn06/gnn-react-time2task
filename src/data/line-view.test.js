import { describe, test, expect } from 'vitest';
import { buildLineGrid, layoutLine, lineCells, lineDisplayedLevel, lineLevelChoices, lineFilterLevel } from './line-view';
import { normalizeTasks } from './view-tasks';
import { placeTasks } from './view-placement';

// Vue ligne (cf. docs/line-view-spec.md). Sans jour courant connu (currentWeekday null), aucun jour glissant n'est
// affiché : les tests des étapes 1 et 2 portent sur la seule famille weekDays.

const cellPaths = (layout) => layout.rows.flatMap(row => row.cells.flatMap(cell => cell.slots.map(slot => slot.path)));
const run = (filterSlots, tasks = [], levelMaxIncluded = null, { families = ['weekDays', 'rollingDays'], currentWeekday = null, dayEquivalence = {} } = {}) => {
    const cells = lineCells(filterSlots, { levelMaxIncluded, families }, currentWeekday, dayEquivalence);
    const { grid, tasksByPath } = placeTasks(buildLineGrid(cells), normalizeTasks(tasks, { filterSlots, dayEquivalence }), dayEquivalence);
    return { layout: layoutLine(grid, cells), tasksByPath };
};
/** Lignes : { titre de ligne: [chemins par colonne, null pour une colonne vide] }. */
const rowsOf = (layout) => Object.fromEntries(layout.rows.map(row =>
    [row.titleKey, row.cells.map(cell => cell.slots[0]?.path ?? null)]));
const W = 'this_month this_week';

describe('niveau affiché (étape 2) : niveau du filtre ou niveau suivant', () => {
    test('niveau du filtre', () => {
        expect(lineFilterLevel(['this_month'])).toBe(1);
        expect(lineFilterLevel(['this_month this_week'])).toBe(2);
        expect(lineFilterLevel(['this_month this_week mercredi'])).toBe(3);
        expect(lineFilterLevel(['this_month this_week today'])).toBe(3);
        expect(lineFilterLevel(['this_month this_week mercredi matin'])).toBe(4);
        expect(lineFilterLevel([])).toBeNull();
    });

    test('niveaux proposés : celui du filtre et le suivant ; heure seule sous un filtre heure', () => {
        expect(lineLevelChoices(1)).toEqual([1, 2]);
        expect(lineLevelChoices(2)).toEqual([2, 3]);
        expect(lineLevelChoices(3)).toEqual([3, 4]);
        expect(lineLevelChoices(4)).toEqual([4]);
    });

    test('null (tous les niveaux) donne le niveau suivant', () => {
        expect(lineDisplayedLevel(null, 2)).toBe(3);
        expect(lineDisplayedLevel(null, 1)).toBe(2);
        expect(lineDisplayedLevel(null, 4)).toBe(4);
    });

    test('valeur dans la plage : gardée', () => {
        expect(lineDisplayedLevel(2, 2)).toBe(2);
        expect(lineDisplayedLevel(3, 2)).toBe(3);
    });

    test('valeur hors plage : ramenée dans la plage', () => {
        expect(lineDisplayedLevel(4, 2)).toBe(3);
        expect(lineDisplayedLevel(1, 2)).toBe(2);
        expect(lineDisplayedLevel(1, 4)).toBe(4);
    });
});

describe('grille au niveau affiché (étape 2)', () => {
    test('filtre this_week, niveau semaine : la seule case this_week, ligne semaine', () => {
        const { layout } = run(['this_month this_week'], [], 2);
        expect(cellPaths(layout)).toEqual(['this_month this_week']);
        expect(layout.rows[0].titleKey).toBe('semaine');
    });

    test('filtre this_month, niveau mois : la seule case this_month, ligne mois', () => {
        const { layout } = run(['this_month'], [], 1);
        expect(cellPaths(layout)).toEqual(['this_month']);
        expect(layout.rows[0].titleKey).toBe('mois');
    });

    test('niveau du filtre : les tâches des niveaux plus fins remontent dans la case', () => {
        const task = { id: 't1', slotExpr: 'this_month this_week mardi' };
        const { tasksByPath } = run(['this_month this_week'], [task], 2);
        expect(tasksByPath.get('this_month this_week')).toEqual([task]);
    });

    test('niveau mois : une tâche de semaine ne crée pas de case, elle reste dans this_month', () => {
        const task = { id: 't1', slotExpr: 'this_month next_week' };
        const { layout, tasksByPath } = run(['this_month'], [task], 1);
        expect(cellPaths(layout)).toEqual(['this_month']);
        expect(tasksByPath.get('this_month')).toEqual([task]);
    });

    test('valeur enregistrée hors plage (heure sous un filtre semaine) : niveau jour', () => {
        const { layout } = run(['this_month this_week'], [], 4);
        expect(layout.rows[0].titleKey).toBe('weekDays');
    });
});

describe('buildLineGrid — créneaux affichés (étape 1)', () => {
    test('sans filtre créneau : aucune case', () => {
        expect(buildLineGrid(lineCells([], { levelMaxIncluded: null, families: ['weekDays'] }, null))).toEqual([]);
    });

    test('la grille part de la racine et descend jusqu\'au créneau filtré', () => {
        const [month] = buildLineGrid(lineCells(['this_month this_week'], { levelMaxIncluded: null, families: ['weekDays'] }, null));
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

describe('familles (étape 3), today stocké = mercredi', () => {
    const wed = { currentWeekday: 'mercredi' };

    test('filtre this_week, niveau Day, deux familles : jours glissants sous leur weekday', () => {
        const { layout } = run([W], [], 3, wed);
        expect(layout.columns).toBe(5);
        expect(rowsOf(layout)).toEqual({
            weekDays: [`${W} lundi`, `${W} mardi`, `${W} mercredi`, `${W} jeudi`, `${W} vendredi`],
            rollingDays: [null, null, `${W} today`, `${W} tomorrow`, null],
        });
    });

    test('famille weekDays seule : une ligne', () => {
        const { layout } = run([W], [], 3, { ...wed, families: ['weekDays'] });
        expect(Object.keys(rowsOf(layout))).toEqual(['weekDays']);
    });

    test('famille rollingDays seule : today et tomorrow, sans colonnes vides', () => {
        const { layout } = run([W], [], 3, { ...wed, families: ['rollingDays'] });
        expect(layout.columns).toBe(2);
        expect(rowsOf(layout)).toEqual({ rollingDays: [`${W} today`, `${W} tomorrow`] });
    });

    test('un jour glissant n\'est affiché que s\'il tombe dans le créneau filtré : rien sous next_week', () => {
        const { layout } = run(['this_month next_week'], [], 3, wed);
        expect(Object.keys(rowsOf(layout))).toEqual(['weekDays']);
    });

    test('tomorrow un samedi (today = vendredi) : pas affiché (week-end reporté)', () => {
        const { layout } = run([W], [], 3, { currentWeekday: 'vendredi' });
        expect(rowsOf(layout).rollingDays).toEqual([null, null, null, null, `${W} today`]);
    });

    test('jour courant inconnu : aucun jour glissant', () => {
        const { layout } = run([W], [], 3, { currentWeekday: null });
        expect(Object.keys(rowsOf(layout))).toEqual(['weekDays']);
    });

    test('filtre mercredi, niveau Day : mercredi et today (today = mercredi)', () => {
        const { layout } = run([`${W} mercredi`], [], 3, wed);
        expect(rowsOf(layout)).toEqual({ weekDays: [`${W} mercredi`], rollingDays: [`${W} today`] });
    });

    test('filtre mercredi, today = jeudi : mercredi seul', () => {
        const { layout } = run([`${W} mercredi`], [], 3, { currentWeekday: 'jeudi' });
        expect(rowsOf(layout)).toEqual({ weekDays: [`${W} mercredi`] });
    });

    test('filtre today, niveau Day : mercredi et today', () => {
        const { layout } = run([`${W} today`], [], 3, wed);
        expect(rowsOf(layout)).toEqual({ weekDays: [`${W} mercredi`], rollingDays: [`${W} today`] });
    });

    test('filtre mercredi, niveau Hour : les heures de chaque famille', () => {
        const { layout } = run([`${W} mercredi`], [], 4, wed);
        expect(rowsOf(layout)).toEqual({
            weekHours: [`${W} mercredi matin`, `${W} mercredi aprem`],
            rollingHours: [`${W} today matin`, `${W} today aprem`],
        });
    });

    test('filtre mercredi matin : l\'heure de chaque famille', () => {
        const { layout } = run([`${W} mercredi matin`], [], 4, wed);
        expect(rowsOf(layout)).toEqual({ weekHours: [`${W} mercredi matin`], rollingHours: [`${W} today matin`] });
    });

    test('niveau semaine : les familles sont sans effet', () => {
        const { layout } = run([W], [], 2, { ...wed, families: ['rollingDays'] });
        expect(cellPaths(layout)).toEqual([W]);
    });

    test('aucune case pour les familles cochées : aucune ligne', () => {
        const { layout } = run(['this_month next_week'], [], 3, { ...wed, families: ['rollingDays'] });
        expect(layout.rows).toEqual([]);
    });

    test('sans fusion, une tâche today va dans la case today, pas dans mercredi', () => {
        const task = { id: 't1', slotExpr: 'this_month this_week today' };
        const { tasksByPath } = run([W], [task], 3, wed);
        expect(tasksByPath.get(`${W} today`)).toEqual([task]);
        expect(tasksByPath.get(`${W} mercredi`)).toBeUndefined();
    });
});

describe('fusion today (étape 4), today stocké = mercredi', () => {
    const fused = { currentWeekday: 'mercredi', dayEquivalence: { today: 'mercredi', tomorrow: 'jeudi' } };

    test('deux familles : le jour glissant remplace son weekday, à sa place, sur une seule ligne', () => {
        const { layout } = run([W], [], 3, fused);
        expect(rowsOf(layout)).toEqual({
            weekDays: [`${W} lundi`, `${W} mardi`, `${W} today`, `${W} tomorrow`, `${W} vendredi`],
        });
    });

    test('famille weekDays seule : lundi … vendredi', () => {
        const { layout } = run([W], [], 3, { ...fused, families: ['weekDays'] });
        expect(rowsOf(layout)).toEqual({ weekDays: [`${W} lundi`, `${W} mardi`, `${W} mercredi`, `${W} jeudi`, `${W} vendredi`] });
    });

    test('famille rollingDays seule : today, tomorrow', () => {
        const { layout } = run([W], [], 3, { ...fused, families: ['rollingDays'] });
        expect(rowsOf(layout)).toEqual({ rollingDays: [`${W} today`, `${W} tomorrow`] });
    });

    test('filtre mercredi, niveau Day : la seule case today', () => {
        const { layout } = run([`${W} mercredi`], [], 3, fused);
        expect(rowsOf(layout)).toEqual({ weekDays: [`${W} today`] });
    });

    test('filtre mercredi, niveau Hour : les heures du jour fusionné une seule fois', () => {
        const { layout } = run([`${W} mercredi`], [], 4, fused);
        expect(rowsOf(layout)).toEqual({ weekHours: [`${W} today matin`, `${W} today aprem`] });
    });

    test('table vide (fusion désactivée, week-end) : familles séparées', () => {
        const { layout } = run([W], [], 3, { ...fused, dayEquivalence: {} });
        expect(Object.keys(rowsOf(layout))).toEqual(['weekDays', 'rollingDays']);
    });

    test('les tâches mercredi et today vont dans la case today, une seule fois', () => {
        const wed = { id: 'w', slotExpr: 'this_month this_week mercredi' };
        const tod = { id: 't', slotExpr: 'this_month this_week today' };
        const { tasksByPath } = run([W], [wed, tod], 3, fused);
        expect(tasksByPath.get(`${W} today`)).toEqual([wed, tod]);
        expect(tasksByPath.get(`${W} mercredi`)).toBeUndefined();
    });
});
