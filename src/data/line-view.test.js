import { describe, test, expect } from 'vitest';
import { buildLineGrid, filterLineAround, isLinePreview, layoutLine, lineAround, lineAroundDisabledReason, lineAroundScope, lineCells, lineDisplayedLevel, lineLevelChoices, lineFilterLevel, linePreview, lineShiftedSlots } from './line-view';
import { normalizeTasks } from './view-tasks';
import { placeTasks } from './view-placement';

// Vue ligne (cf. docs/line-view-spec.md). Sans jour courant connu (currentWeekday null), aucun jour glissant n'est
// affiché : les tests des étapes 1 et 2 portent sur la seule famille weekDays.

const cellPaths = (layout) => layout.rows.flatMap(row => row.cells.flatMap(cell => cell.slots.map(slot => slot.path)));
const run = (filterSlots, tasks = [], levelMaxIncluded = null, { families = ['weekDays', 'rollingDays'], currentWeekday = null, fusionWeekday = null } = {}) => {
    const normalized = normalizeTasks(tasks, { filterSlots, fusionWeekday });
    const cells = lineCells(filterSlots, { levelMaxIncluded, families, shiftedSlots: lineShiftedSlots(normalized) }, currentWeekday, fusionWeekday);
    const placement = placeTasks(buildLineGrid(cells), normalized, fusionWeekday);
    return { layout: layoutLine(placement, cells), tasksByPath: placement.tasksByPath };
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
    const fused = { currentWeekday: 'mercredi', fusionWeekday: 'mercredi' };

    test('deux familles : le jour glissant remplace son weekday, à sa place, sur une seule ligne', () => {
        const { layout } = run([W], [], 3, fused);
        // vendredi cède aussi sa case à son jour glissant tomorrow + 1 (jours décalés fusionnés)
        expect(rowsOf(layout)).toEqual({
            weekDays: [`${W} lundi`, `${W} today - 1`, `${W} today`, `${W} tomorrow`, `${W} tomorrow + 1`],
        });
    });

    test('famille weekDays seule : lundi … vendredi', () => {
        const { layout } = run([W], [], 3, { ...fused, families: ['weekDays'] });
        expect(rowsOf(layout)).toEqual({ weekDays: [`${W} lundi`, `${W} mardi`, `${W} mercredi`, `${W} jeudi`, `${W} vendredi`] });
    });

    test('famille rollingDays seule : jours glissants jusqu\'à vendredi', () => {
        const { layout } = run([W], [], 3, { ...fused, families: ['rollingDays'] });
        expect(rowsOf(layout)).toEqual({ rollingDays: [`${W} today - 1`, `${W} today`, `${W} tomorrow`, `${W} tomorrow + 1`] });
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
        const { layout } = run([W], [], 3, { ...fused, fusionWeekday: null });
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

describe('zone « Autres créneaux » (fallback) : tâches placées dans aucune case affichée', () => {
    const wed = { currentWeekday: 'mercredi' };
    const task = (id, slotExpr) => ({ id, slotExpr });
    const others = (layout) => layout.others?.tasks.map(t => t.id);

    test('tâche imprécise posée sur le créneau filtré : pas dans la zone (case du créneau filtré)', () => {
        const { layout } = run([W], [task('t', W)], 3, wed);
        expect(others(layout)).toEqual([]);
    });

    test('FIX tâche sans créneau ou au créneau illisible (filtre par expression) : dans la zone', () => {
        const { layout } = run([W], [task('vide', ''), task('illisible', 'xyz')], 3, wed);
        expect(others(layout)).toEqual(['vide', 'illisible']);
    });

    test('tâche placée dans une case affichée : pas dans la zone', () => {
        const { layout } = run([W], [task('t', `${W} lundi`)], 3, wed);
        expect(others(layout)).toEqual([]);
    });

    test('famille non cochée (weekDays seule, sans fusion) : la tâche today va dans la zone', () => {
        const { layout } = run([W], [task('t', `${W} today`)], 3, { ...wed, families: ['weekDays'] });
        expect(others(layout)).toEqual(['t']);
    });

    test('jour glissant sans colonne (tomorrow un samedi) : dans la zone', () => {
        const { layout } = run([W], [task('t', `${W} tomorrow`)], 3, { currentWeekday: 'vendredi' });
        expect(others(layout)).toEqual(['t']);
    });

    test('tâche multiple dont un créneau seulement est affiché : dans sa case et une fois dans la zone', () => {
        const multi = task('m', `${W} lundi today`);
        const { layout, tasksByPath } = run([W], [multi], 3, { ...wed, families: ['weekDays'] });
        expect(tasksByPath.get(`${W} lundi`)).toEqual([multi]);
        expect(others(layout)).toEqual(['m']);
    });

    test('tâche dont plusieurs créneaux sont hors case : une seule fois dans la zone', () => {
        const { layout } = run([W], [task('m', `${W} today tomorrow`)], 3, { ...wed, families: ['weekDays'] });
        expect(others(layout)).toEqual(['m']);
    });

    test('zone présente même vide, avec le créneau filtré quand il est seul', () => {
        const { layout } = run([W], [], 3, wed);
        expect(layout.others).toEqual({ filterSlotId: 'this_week', tasks: [], cells: [[], [], [], [], []] });
    });

    test('filtre à plusieurs créneaux : pas de créneau filtré dans le libellé', () => {
        const { layout } = run([W, 'this_month next_week'], [], 3, wed);
        expect(layout.others.filterSlotId).toBeNull();
    });

    test('aucune case pour les familles cochées : aucune ligne, la zone reçoit toutes les tâches', () => {
        const { layout } = run(['this_month next_week'], [task('t', 'this_month next_week lundi')], 3, { ...wed, families: ['rollingDays'] });
        expect(layout.rows).toEqual([]);
        expect(others(layout)).toEqual(['t']);
    });

    test('sans filtre créneau : pas de zone', () => {
        expect(run([]).layout.others).toBeNull();
    });
});

describe('case du créneau filtré : tâches posées sur le créneau filtré, au-dessus des cases', () => {
    const wed = { currentWeekday: 'mercredi' };
    const task = (id, slotExpr) => ({ id, slotExpr });
    const ids = (tasks) => (tasks ?? []).map(t => t.id);

    test('filtre this_week, niveau Day : case « Sans jour » qui reçoit la tâche this_week', () => {
        const { layout, tasksByPath } = run([W], [task('t', W), task('l', `${W} lundi`)], 3, wed);
        expect(layout.filtered.slot.path).toBe(W);
        expect(layout.filtered.slot.inner).toEqual([]);
        expect(layout.filtered.title).toBe('Sans jour');
        expect(ids(tasksByPath.get(W))).toEqual(['t']);
    });

    test('filtre mercredi, niveau Hour : case « Sans heure »', () => {
        const { layout, tasksByPath } = run([`${W} mercredi`], [task('t', `${W} mercredi`)], 4, { ...wed, families: ['weekDays'] });
        expect(layout.filtered.slot.path).toBe(`${W} mercredi`);
        expect(layout.filtered.title).toBe('Sans heure');
        expect(ids(tasksByPath.get(`${W} mercredi`))).toEqual(['t']);
        expect(layout.others.tasks).toEqual([]);
    });

    test('filtre this_month, niveau Week : case « Sans semaine »', () => {
        const { layout } = run(['this_month'], [], 2, wed);
        expect(layout.filtered.slot.path).toBe('this_month');
        expect(layout.filtered.title).toBe('Sans semaine');
    });

    test('tâche remontée (famille non cochée) : pas dans la case, dans la zone', () => {
        const { layout } = run([W], [task('t', W), task('up', `${W} today`)], 3, { ...wed, families: ['weekDays'] });
        expect(ids(layout.filtered.tasks)).toEqual(['t']);
        expect(ids(layout.others.tasks)).toEqual(['up']);
    });

    test('case présente même vide', () => {
        const { layout } = run([W], [], 3, wed);
        expect(layout.filtered.slot.path).toBe(W);
    });

    test('niveau affiché = niveau du filtre : pas de case', () => {
        expect(run([W], [task('t', W)], 2, wed).layout.filtered).toBeNull();
    });

    test('aucune case pour les familles cochées : pas de case, la zone reçoit tout', () => {
        const { layout } = run(['this_month next_week'], [task('t', 'this_month next_week')], 3, { ...wed, families: ['rollingDays'] });
        expect(layout.filtered).toBeNull();
        expect(ids(layout.others.tasks)).toEqual(['t']);
    });

    test('sans filtre créneau : pas de case', () => {
        expect(run([]).layout.filtered).toBeNull();
    });

    test('fusion, filtre mercredi (today = mercredi), niveau Hour : case today, tâches today et mercredi sans heure', () => {
        const fused = { currentWeekday: 'mercredi', fusionWeekday: 'mercredi' };
        const { layout, tasksByPath } = run([`${W} mercredi`], [task('a', `${W} mercredi`), task('b', `${W} today`)], 4, fused);
        expect(layout.filtered.slot.path).toBe(`${W} today`);
        expect(ids(tasksByPath.get(`${W} today`))).toEqual(['a', 'b']);
        expect(layout.others.tasks).toEqual([]);
    });

    test('fusion, filtre court « today », niveau Hour : case today', () => {
        const fused = { currentWeekday: 'lundi', fusionWeekday: 'lundi' };
        const { layout, tasksByPath } = run(['today'], [task('a', 'today'), task('b', 'this_week lundi')], 4, fused);
        expect(layout.filtered.slot.path).toBe(`${W} today`);
        expect(ids(tasksByPath.get(`${W} today`))).toEqual(['a', 'b']);
        expect(layout.others.tasks).toEqual([]);
    });
});

describe('filtre sous forme courte (sélecteur avec fusion : « today »)', () => {
    const fused = { currentWeekday: 'lundi', fusionWeekday: 'lundi' };

    test('fusion, filtre « today » : chaque tâche dans sa case, rien dans la zone (bug du doublon)', () => {
        const tasks = [{ id: 'a', slotExpr: 'this_week lundi' }, { id: 'b', slotExpr: 'today' }];
        const { layout, tasksByPath } = run(['today'], tasks, 3, fused);
        expect(rowsOf(layout)).toEqual({ weekDays: [`${W} today`] });
        expect(tasksByPath.get(`${W} today`).map(t => t.id)).toEqual(['a', 'b']);
        expect(layout.others.tasks).toEqual([]);
    });

    test('sans fusion, filtre « mercredi » : mêmes cases que le chemin complet', () => {
        const short = run(['mercredi'], [], 3, { currentWeekday: 'mercredi' }).layout;
        const full = run([`${W} mercredi`], [], 3, { currentWeekday: 'mercredi' }).layout;
        expect(rowsOf(short)).toEqual(rowsOf(full));
    });

    test('libellé de la zone : le créneau filtré tel qu\'il est', () => {
        expect(run(['today'], [], 3, fused).layout.others.filterSlotId).toBe('today');
    });
});

describe('zone « Autres créneaux » : répartition des tâches sur les colonnes', () => {
    const wed = { currentWeekday: 'mercredi' };
    // Tâches today, famille rollingDays non cochée : elles n'ont pas de case.
    const tasks = [3, 1, 7, 2, 6, 4, 5].map(order => ({ id: `t${order}`, slotExpr: `${W} today`, order }));
    const ids = (cells) => cells.map(cell => cell.map(t => t.id));

    test('dans l\'ordre des tâches, en boucle sur les 5 colonnes', () => {
        const { layout } = run([W], tasks, 3, { ...wed, families: ['weekDays'] });
        expect(ids(layout.others.cells)).toEqual([['t1', 't6'], ['t2', 't7'], ['t3'], ['t4'], ['t5']]);
    });

    test('zone vide : une cellule vide par colonne', () => {
        const { layout } = run([W], [], 3, wed);
        expect(layout.others.cells).toEqual([[], [], [], [], []]);
    });

    test('tableau réduit à la zone : une seule colonne', () => {
        const { layout } = run(['this_month next_week'], [{ id: 'a', slotExpr: 'this_month next_week lundi', order: 1 }], 3, { ...wed, families: ['rollingDays'] });
        expect(ids(layout.others.cells)).toEqual([['a']]);
    });
});

describe('jours décalés (tomorrow + n), today stocké = mercredi', () => {
    const wed = { currentWeekday: 'mercredi' };
    const task = (id, slotExpr) => ({ id, slotExpr });
    const others = (layout) => layout.others.tasks.map(t => t.id);

    test('lineShiftedSlots : créneaux décalés portés par les tâches (chemin jusqu\'au décalage), forme unique, sans doublon', () => {
        const normalized = normalizeTasks([task('a', 'tomorrow + 1'), task('b', 'today + 2'), task('c', 'this_week today + 3 matin'),
            task('d', 'today'), task('e', 'this_week + 3 lundi'), task('f', 'following_week + 2')]);
        expect(lineShiftedSlots(normalized)).toEqual(['this_month following_week + 1', 'this_month following_week + 2',
            `${W} tomorrow + 1`, `${W} tomorrow + 2`]);
    });

    test('sans tâche : pas de case tomorrow + n', () => {
        const { layout } = run([W], [], 3, wed);
        expect(rowsOf(layout).rollingDays).toEqual([null, null, `${W} today`, `${W} tomorrow`, null]);
    });

    test('tâche tomorrow + 1 (vendredi) : case sous vendredi, ligne rollingDays, la tâche y est', () => {
        const { layout, tasksByPath } = run([W], [task('a', 'tomorrow + 1')], 3, wed);
        expect(rowsOf(layout).rollingDays).toEqual([null, null, `${W} today`, `${W} tomorrow`, `${W} tomorrow + 1`]);
        expect(tasksByPath.get(`${W} tomorrow + 1`).map(t => t.id)).toEqual(['a']);
        expect(others(layout)).toEqual([]);
    });

    test('today + 2 : même case que tomorrow + 1', () => {
        const { tasksByPath } = run([W], [task('a', 'tomorrow + 1'), task('b', 'today + 2')], 3, wed);
        expect(tasksByPath.get(`${W} tomorrow + 1`).map(t => t.id)).toEqual(['a', 'b']);
    });

    test('jour réel un samedi (tomorrow + 2 un mercredi) : pas de case, zone « Autres créneaux »', () => {
        const { layout } = run([W], [task('a', 'tomorrow + 2')], 3, wed);
        expect(rowsOf(layout).rollingDays).toEqual([null, null, `${W} today`, `${W} tomorrow`, null]);
        expect(others(layout)).toEqual(['a']);
    });

    test('famille rollingDays seule : today, tomorrow, tomorrow + 1', () => {
        const { layout } = run([W], [task('a', 'tomorrow + 1')], 3, { ...wed, families: ['rollingDays'] });
        expect(rowsOf(layout)).toEqual({ rollingDays: [`${W} today`, `${W} tomorrow`, `${W} tomorrow + 1`] });
    });

    test('fusion active, deux familles : tomorrow + 1 remplace vendredi, même sans tâche', () => {
        const { layout } = run([W], [], 3, { ...wed, fusionWeekday: 'mercredi' });
        expect(rowsOf(layout)).toEqual({
            weekDays: [`${W} lundi`, `${W} today - 1`, `${W} today`, `${W} tomorrow`, `${W} tomorrow + 1`],
        });
    });

    test('fusion active : les tâches vendredi, tomorrow + 1 et today + 2 vont dans la case tomorrow + 1', () => {
        const tasks = [task('v', `${W} vendredi`), task('a', 'tomorrow + 1'), task('b', 'today + 2')];
        const { tasksByPath, layout } = run([W], tasks, 3, { ...wed, fusionWeekday: 'mercredi' });
        expect(tasksByPath.get(`${W} tomorrow + 1`).map(t => t.id)).toEqual(['v', 'a', 'b']);
        expect(layout.others.tasks).toEqual([]);
    });

    test('fusion active, famille rollingDays seule : jours glissants jusqu\'à vendredi, même sans tâche', () => {
        const { layout } = run([W], [], 3, { ...wed, families: ['rollingDays'], fusionWeekday: 'mercredi' });
        expect(rowsOf(layout)).toEqual({ rollingDays: [`${W} today - 1`, `${W} today`, `${W} tomorrow`, `${W} tomorrow + 1`] });
    });

    test('niveau heure, filtre vendredi : heures de tomorrow + 1', () => {
        const { layout } = run([`${W} vendredi`], [task('a', 'tomorrow + 1 matin')], 4, wed);
        expect(rowsOf(layout)).toEqual({
            weekHours: [`${W} vendredi matin`, `${W} vendredi aprem`],
            rollingHours: [`${W} tomorrow + 1 matin`, `${W} tomorrow + 1 aprem`],
        });
    });

    test('filtre tomorrow + 1 lui-même : vendredi et tomorrow + 1', () => {
        const { layout } = run(['tomorrow + 1'], [task('a', 'tomorrow + 1')], 3, wed);
        expect(rowsOf(layout)).toEqual({ weekDays: [`${W} vendredi`], rollingDays: [`${W} tomorrow + 1`] });
    });
});

describe('semaines décalées (following_week + n)', () => {
    const task = (id, slotExpr) => ({ id, slotExpr });
    const M = 'this_month';

    test('sans tâche : les trois semaines nommées seules', () => {
        const { layout } = run([M], [], 2);
        expect(rowsOf(layout).semaine).toEqual([`${M} this_week`, `${M} next_week`, `${M} following_week`]);
    });

    test('tâche following_week + 1 : colonne après following_week, la tâche y est', () => {
        const { layout, tasksByPath } = run([M], [task('a', 'following_week + 1')], 2);
        expect(rowsOf(layout).semaine).toEqual([`${M} this_week`, `${M} next_week`, `${M} following_week`, `${M} following_week + 1`]);
        expect(tasksByPath.get(`${M} following_week + 1`).map(t => t.id)).toEqual(['a']);
        expect(layout.others.tasks).toEqual([]);
    });

    test('this_week + 3 et tâche plus précise (lundi) : même case following_week + 1', () => {
        const { tasksByPath } = run([M], [task('a', 'this_week + 3'), task('b', 'following_week + 1 lundi')], 2);
        expect(tasksByPath.get(`${M} following_week + 1`).map(t => t.id)).toEqual(['a', 'b']);
    });

    test('ordre chronologique, semaines manquantes non affichées', () => {
        const { layout } = run([M], [task('a', 'following_week + 3'), task('b', 'following_week + 1')], 2);
        expect(rowsOf(layout).semaine).toEqual([`${M} this_week`, `${M} next_week`, `${M} following_week`,
            `${M} following_week + 1`, `${M} following_week + 3`]);
    });

    test('semaine décalée d\'un autre mois (next_month) : pas sous le filtre this_month', () => {
        const { layout } = run([M], [task('a', 'next_month following_week + 1')], 2);
        expect(rowsOf(layout).semaine).toHaveLength(3);
    });

    test('filtre next_month : sa propre semaine décalée', () => {
        const { layout } = run(['next_month'], [task('a', 'next_month following_week + 1')], 2);
        expect(rowsOf(layout).semaine.at(-1)).toBe('next_month following_week + 1');
    });

    test('niveau mois : pas de semaine décalée (la tâche remonte dans this_month)', () => {
        const { layout, tasksByPath } = run([M], [task('a', 'following_week + 1')], 1);
        expect(rowsOf(layout).mois).toEqual([M]);
        expect(tasksByPath.get(M).map(t => t.id)).toEqual(['a']);
    });

    test('filtre following_week + 1, niveau Day : ses jours', () => {
        const { layout } = run(['following_week + 1'], [], 3, { families: ['weekDays'] });
        expect(rowsOf(layout).weekDays[0]).toBe(`${M} following_week + 1 lundi`);
    });
});

describe('« Voir autour » : interrupteur grisé hors vue ligne, sans filtre ou avec un filtre multiple', () => {
    test.each([
        ['tree', ['this_month this_week'], 'Voir autour : vue ligne seulement'],
        ['list', ['this_month this_week'], 'Voir autour : vue ligne seulement'],
        ['line', [], 'Voir autour : sans effet sans filtre créneau'],
        ['line', ['this_month this_week mardi', 'this_month this_week jeudi'], 'Voir autour : sans effet avec un filtre à plusieurs créneaux'],
    ])('vue %s, filtre %j : grisé', (view, filterSlots, reason) => {
        expect(lineAroundDisabledReason(view, filterSlots)).toBe(reason);
    });

    test('vue ligne, un seul créneau filtré : actif', () => {
        expect(lineAroundDisabledReason('line', ['this_month this_week today'])).toBeNull();
    });
});

describe('« Voir autour » : parents et frères voisins du créneau filtré (lineAround)', () => {
    const BOTH = ['weekDays', 'rollingDays'];
    const W = 'this_month this_week';
    const around = (filter, { families = BOTH, currentWeekday = 'mercredi', fusionWeekday = null, shiftedSlots = [] } = {}) =>
        lineAround([filter], { levelMaxIncluded: null, families, shiftedSlots }, currentWeekday, fusionWeekday);

    test('parents : tous les ancêtres, du plus large au plus proche', () => {
        expect(around(`${W} mardi`).parents).toEqual(['this_month', W]);
        expect(around(W).parents).toEqual(['this_month']);
        expect(around('this_month').parents).toEqual([]);
        expect(around(`${W} mardi matin`).parents).toEqual(['this_month', W, `${W} mardi`]);
    });

    test('filtre sous forme courte : chemin complété', () => {
        expect(around('mardi', { families: ['weekDays'] })).toEqual({ filtered: `${W} mardi`, parents: ['this_month', W], before: [`${W} lundi`], after: [`${W} mercredi`] });
    });

    test('jour, sans fusion : jours voisins, et le jour glissant de la colonne voisine avec les deux familles', () => {
        expect(around(`${W} mardi`, { families: ['weekDays'] })).toMatchObject({ before: [`${W} lundi`], after: [`${W} mercredi`] });
        expect(around(`${W} mardi`)).toMatchObject({ before: [`${W} lundi`], after: [`${W} mercredi`, `${W} today`] });
    });

    test('today sans fusion, deux familles : un voisin par famille, de part et d\'autre de la colonne, famille du filtré d\'abord (bug mardi absent)', () => {
        expect(around(`${W} today`)).toMatchObject({ filtered: `${W} today`, before: [`${W} mardi`], after: [`${W} tomorrow`, `${W} jeudi`] });
        expect(around(`${W} mercredi`)).toMatchObject({ filtered: `${W} mercredi`, before: [`${W} mardi`], after: [`${W} jeudi`, `${W} tomorrow`] });
    });

    test('today sans fusion, une seule famille : ses voisins', () => {
        expect(around(`${W} today`, { families: ['weekDays'] })).toMatchObject({ filtered: `${W} mercredi`, before: [`${W} mardi`], after: [`${W} jeudi`] });
        expect(around(`${W} today`, { families: ['rollingDays'] })).toMatchObject({ before: [], after: [`${W} tomorrow`] });
    });

    test('heure sans fusion, deux familles : voisins sous le même parent (today aprem, pas mercredi aprem)', () => {
        expect(around(`${W} today matin`)).toMatchObject({ before: [], after: [`${W} today aprem`] });
        expect(around(`${W} mercredi matin`)).toMatchObject({ before: [], after: [`${W} mercredi aprem`] });
    });

    test('today avec fusion (mercredi) : today - 1 (la veille) et tomorrow', () => {
        expect(around(`${W} today`, { fusionWeekday: 'mercredi' })).toMatchObject({ before: [`${W} today - 1`], after: [`${W} tomorrow`] });
    });

    test('filtre weekday fusionné (mercredi = today) : affiché today, mêmes voisins que today', () => {
        expect(around(`${W} mercredi`, { fusionWeekday: 'mercredi' })).toMatchObject({ filtered: `${W} today`, before: [`${W} today - 1`], after: [`${W} tomorrow`] });
    });

    test('voisin décalé avec fusion : tomorrow → tomorrow + 1 (vendredi)', () => {
        expect(around(`${W} tomorrow`, { fusionWeekday: 'mercredi' })).toMatchObject({ before: [`${W} today`], after: [`${W} tomorrow + 1`] });
    });

    test('bout de série : un seul voisin (lundi, vendredi)', () => {
        expect(around(`${W} lundi`)).toMatchObject({ before: [], after: [`${W} mardi`] });
        expect(around(`${W} vendredi`)).toMatchObject({ before: [`${W} jeudi`, `${W} tomorrow`], after: [] });
    });

    test('today = lundi, avec fusion : pas de voisin avant', () => {
        expect(around(`${W} today`, { currentWeekday: 'lundi', fusionWeekday: 'lundi' })).toMatchObject({ before: [], after: [`${W} tomorrow`] });
    });

    test('heure : heures voisines du même jour', () => {
        expect(around(`${W} mardi matin`)).toMatchObject({ before: [], after: [`${W} mardi aprem`] });
        expect(around(`${W} today aprem`)).toMatchObject({ before: [`${W} today matin`], after: [] });
    });

    test('semaine : semaines voisines du mois, semaine décalée comprise si une tâche y est', () => {
        expect(around(W)).toMatchObject({ before: [], after: ['this_month next_week'] });
        expect(around('this_month next_week')).toMatchObject({ before: [W], after: ['this_month following_week'] });
        expect(around('this_month following_week')).toMatchObject({ after: [] });
        expect(around('this_month following_week', { shiftedSlots: ['this_month following_week + 1'] }))
            .toMatchObject({ after: ['this_month following_week + 1'] });
    });

    test('mois : mois voisins', () => {
        expect(around('this_month')).toEqual({ filtered: 'this_month', parents: [], before: [], after: ['next_month'] });
        expect(around('next_month')).toEqual({ filtered: 'next_month', parents: [], before: ['this_month'], after: [] });
    });

    test('sans filtre ou filtre multiple : pas de voisinage', () => {
        expect(lineAround([], { levelMaxIncluded: null }, 'mercredi')).toBeNull();
        expect(lineAround([`${W} mardi`, `${W} jeudi`], { levelMaxIncluded: null }, 'mercredi')).toBeNull();
    });
});

describe('« Voir autour » : tâches du voisinage (filtre élargi de la vue ligne)', () => {
    const W = 'this_month this_week';
    const t = (id, slotExpr) => ({ id, slotExpr });
    const AROUND_MARDI = { filtered: `${W} mardi`, parents: ['this_month', W], before: [`${W} lundi`], after: [`${W} mercredi`] };
    const filter = (slots) => ({ slots, expression: null });
    const ids = (tasks) => tasks.map(task => task.id).sort();

    test('créneau filtré + tâches posées sur un parent + tâches dans ou sous un frère voisin', () => {
        const tasks = [t('m', 'this_month'), t('w', 'this_week'), t('nw', 'next_week'), t('nwl', 'next_week lundi'),
            t('l', 'lundi matin'), t('ma', 'mardi'), t('me', 'mercredi'), t('j', 'jeudi')];
        expect(ids(filterLineAround(tasks, filter([`${W} mardi`]), AROUND_MARDI))).toEqual(['l', 'm', 'ma', 'me', 'w']);
    });

    test('tâche multiple : retenue si l\'un de ses créneaux est sur un parent', () => {
        expect(ids(filterLineAround([t('x', 'this_week | next_week mardi')], filter([`${W} mardi`]), AROUND_MARDI))).toEqual(['x']);
    });

    test('sans voisinage (option désactivée) : filtre strict', () => {
        const tasks = [t('w', 'this_week'), t('ma', 'mardi'), t('l', 'lundi')];
        expect(ids(filterLineAround(tasks, filter([`${W} mardi`]), null))).toEqual(['ma']);
    });

    test('filtre par expression : le voisinage ne s\'applique pas', () => {
        const tasks = [t('w', 'this_week'), t('l', 'lundi')];
        expect(ids(filterLineAround(tasks, { slots: [`${W} mardi`], expression: 'lundi' }, AROUND_MARDI))).toEqual(['l']);
    });

    test('fusion today (mercredi) : une tâche jeudi est dans le voisin tomorrow', () => {
        const around = { filtered: `${W} today`, parents: ['this_month', W], before: [`${W} mardi`], after: [`${W} tomorrow`] };
        const tasks = [t('j', 'jeudi aprem'), t('tm', 'tomorrow'), t('v', 'vendredi')];
        expect(ids(filterLineAround(tasks, filter([`${W} today`]), around, 'mercredi'))).toEqual(['j', 'tm']);
    });

    test('tâche multiple : seuls ses créneaux du filtre ou du voisinage restent (normalizeTasks)', () => {
        const scope = lineAroundScope(AROUND_MARDI);
        const alternatives = (slotExpr) => normalizeTasks([t('x', slotExpr)], { filterSlots: [`${W} mardi`], scope })[0].alternatives.length;
        expect(alternatives('lundi | mardi')).toBe(2);
        expect(alternatives('jeudi | mardi')).toBe(1);
        expect(alternatives('this_week | jeudi')).toBe(1);
    });
});

describe('« Voir autour » : mise en page des parents et des frères voisins', () => {
    const W = 'this_month this_week';
    const t = (id, slotExpr, order = 1) => ({ id, slotExpr, order });
    const runAround = (filterSlots, tasks, levelMaxIncluded, { families = ['weekDays', 'rollingDays'], currentWeekday = 'mercredi', fusionWeekday = null } = {}) => {
        const conf = { levelMaxIncluded, families, shiftedSlots: lineShiftedSlots(normalizeTasks(tasks, { fusionWeekday })) };
        const around = lineAround(filterSlots, conf, currentWeekday, fusionWeekday);
        const visible = filterLineAround(tasks, { slots: filterSlots, expression: null }, around, fusionWeekday);
        const normalized = normalizeTasks(visible, { fusionWeekday, filterSlots, scope: lineAroundScope(around, fusionWeekday) });
        const cells = lineCells(filterSlots, { ...conf, shiftedSlots: lineShiftedSlots(normalized) }, currentWeekday, fusionWeekday);
        const placement = placeTasks(buildLineGrid(cells, around), normalized, fusionWeekday);
        return { layout: layoutLine(placement, cells, around), tasksByPath: placement.tasksByPath };
    };
    const idsAt = (tasksByPath, path) => (tasksByPath.get(path) ?? []).map(task => task.id).sort();
    const TASKS = [t('m', 'this_month'), t('w', 'this_week'), t('ma', 'mardi'), t('maa', 'mardi aprem'), t('tm', 'today matin'),
        t('td', 'today'), t('j', 'jeudi matin'), t('tw', 'tomorrow'), t('v', 'vendredi'), t('nw', 'next_week')];

    test('today au niveau Hour avec fusion : parents, voisins repliés avec compteur, case du créneau filtré', () => {
        const { layout, tasksByPath } = runAround([`${W} today`], TASKS, 4, { fusionWeekday: 'mercredi' });
        expect(layout.around.parents.map(({ slot, count }) => [slot.path, count])).toEqual([['this_month', 1], [W, 1]]);
        expect([layout.around.before[0].slot.path, layout.around.before[0].count]).toEqual([`${W} today - 1`, 2]);
        expect([layout.around.after[0].slot.path, layout.around.after[0].count]).toEqual([`${W} tomorrow`, 2]);
        expect(idsAt(tasksByPath, `${W} today - 1`)).toEqual(['ma', 'maa']);
        expect(idsAt(tasksByPath, `${W} tomorrow`)).toEqual(['j', 'tw']);
        expect(idsAt(tasksByPath, `${W} today matin`)).toEqual(['tm']);
        expect(layout.filtered.tasks.map(task => task.id)).toEqual(['td']);
        expect(layout.others.tasks).toEqual([]);
    });

    test('today sans fusion, deux familles : voisin avant mardi, voisins après tomorrow et jeudi, chacun ses tâches', () => {
        const { layout } = runAround([`${W} today`], TASKS, 4);
        expect(layout.around.before.map(({ slot, count }) => [slot.path, count])).toEqual([[`${W} mardi`, 2]]);
        expect(layout.around.after.map(({ slot, count }) => [slot.path, count])).toEqual([[`${W} tomorrow`, 1], [`${W} jeudi`, 1]]);
        expect(layout.others.tasks).toEqual([]);
    });

    const groupsOf = (layout) => layout.around.groups.map(({ head, rows }) => [head, rows.map(row => row.titleKey)]);

    test('créneau filtré, sans fusion, deux familles : un groupe par créneau de tête (jour), celui du créneau filtré en premier', () => {
        expect(groupsOf(runAround([`${W} today`], [], 3).layout)).toEqual([[`${W} today`, ['rollingDays']], [`${W} mercredi`, ['weekDays']]]);
        expect(groupsOf(runAround([`${W} today`], [], 4).layout)).toEqual([[`${W} today`, ['rollingHours']], [`${W} mercredi`, ['weekHours']]]);
        expect(groupsOf(runAround([`${W} mercredi`], [], 4).layout)).toEqual([[`${W} mercredi`, ['weekHours']], [`${W} today`, ['rollingHours']]]);
    });

    test('créneau filtré avec fusion : un seul groupe, celui du créneau affiché', () => {
        expect(groupsOf(runAround([`${W} today`], [], 4, { fusionWeekday: 'mercredi' }).layout)).toEqual([[`${W} today`, ['weekHours']]]);
    });

    test('filtre semaine, deux familles : lignes sous le même créneau de tête, un seul groupe', () => {
        expect(groupsOf(runAround([W], [], 3).layout)).toEqual([[W, ['weekDays', 'rollingDays']]]);
    });

    test('une case de voisin est fermée et sans sous-case : les tâches de ses heures y remontent', () => {
        const { layout } = runAround([`${W} today`], TASKS, 4, { fusionWeekday: 'mercredi' });
        expect(layout.around.before[0].slot).toMatchObject({ closed: true, inner: [] });
        expect(layout.around.parents.every(({ slot }) => slot.inner.length === 0)).toBe(true);
    });

    test('option désactivée : pas de voisinage dans la mise en page', () => {
        const { layout } = run([`${W} today`], [], 4, { currentWeekday: 'mercredi', fusionWeekday: 'mercredi' });
        expect(layout.around).toBeNull();
    });

    test('filtre weekday fusionné au niveau heure (mercredi matin = today matin) : le parent est le jour affiché', () => {
        const around = lineAround([`${W} mercredi matin`], { levelMaxIncluded: 4, families: ['weekDays', 'rollingDays'] }, 'mercredi', 'mercredi');
        expect(around).toEqual({ filtered: `${W} today matin`, parents: ['this_month', W, `${W} today`], before: [], after: [`${W} today aprem`] });
    });

    test('tâche sur le parent jour d\'un filtre heure : dans le parent, pas dans Autres créneaux', () => {
        const { layout } = runAround([`${W} mardi matin`], [t('d', 'mardi'), t('a', 'mardi aprem'), t('mm', 'mardi matin')], 4);
        expect(layout.around.parents.map(({ slot, count }) => [slot.path, count])).toEqual([['this_month', 0], [W, 0], [`${W} mardi`, 1]]);
        expect(layout.around.after[0].count).toBe(1);
        expect(layout.others.tasks).toEqual([]);
    });
});

describe('aperçu sans filtre (étape 3) : vue figée « filtre today, niveau jour, deux familles, fusion, Voir autour », sans tâche', () => {
    const W = 'this_month this_week';
    const pathsOf = (slots) => slots.map(({ slot }) => slot.path);

    test('aperçu seulement en vue ligne, sans filtre créneau', () => {
        expect(isLinePreview('line', [])).toBe(true);
        expect(isLinePreview('line', [`${W} today`])).toBe(false);
        expect(isLinePreview('tree', [])).toBe(false);
        expect(isLinePreview('list', [])).toBe(false);
    });

    test('today = mercredi : parents, veille et lendemain fusionnés, case today fusionnée', () => {
        const { layout } = linePreview('mercredi', 'mercredi');
        expect(layout.around.filtered).toBe(`${W} today`);
        expect(pathsOf(layout.around.parents)).toEqual(['this_month', W]);
        expect(pathsOf(layout.around.before)).toEqual([`${W} today - 1`]);
        expect(pathsOf(layout.around.after)).toEqual([`${W} tomorrow`]);
        expect(layout.around.groups.flatMap(({ rows }) => rows.flatMap(row => row.cells.flatMap(cell => cell.slots.map(slot => slot.path)))))
            .toEqual([`${W} today`]);
    });

    test('sans tâche : compteurs à zéro, zone « Autres créneaux » présente et vide, pas de case « Sans jour »', () => {
        const { layout, placement: { tasksByPath } } = linePreview('mercredi', 'mercredi');
        expect([...layout.around.parents, ...layout.around.before, ...layout.around.after].map(({ count }) => count)).toEqual([0, 0, 0, 0]);
        expect(layout.others.tasks).toEqual([]);
        expect(layout.filtered).toBeNull();
        expect([...tasksByPath.values()].flat()).toEqual([]);
    });

    test('bouts de semaine : un seul voisin (lundi : pas de veille ; vendredi : pas de lendemain)', () => {
        expect(linePreview('lundi', 'lundi').layout.around.before).toEqual([]);
        expect(pathsOf(linePreview('lundi', 'lundi').layout.around.after)).toEqual([`${W} tomorrow`]);
        expect(pathsOf(linePreview('vendredi', 'vendredi').layout.around.before)).toEqual([`${W} today - 1`]);
        expect(linePreview('vendredi', 'vendredi').layout.around.after).toEqual([]);
    });

    test('paths des puces à déplier : parents et frères', () => {
        expect(linePreview('mercredi', 'mercredi').expanded).toEqual(['this_month', W, `${W} today - 1`, `${W} tomorrow`]);
    });
});

describe('la veille (today - 1), today stocké = mercredi', () => {
    const wed = { currentWeekday: 'mercredi' };
    const task = (id, slotExpr) => ({ id, slotExpr });
    const others = (layout) => layout.others.tasks.map(t => t.id);

    test('lineShiftedSlots : today - 1 avant les décalages positifs', () => {
        const normalized = normalizeTasks([task('a', 'tomorrow + 1'), task('b', 'today - 1 aprem')]);
        expect(lineShiftedSlots(normalized)).toEqual([`${W} today - 1`, `${W} tomorrow + 1`]);
    });

    test('sans tâche : pas de case today - 1', () => {
        const { layout } = run([W], [], 3, wed);
        expect(rowsOf(layout).rollingDays).toEqual([null, null, `${W} today`, `${W} tomorrow`, null]);
    });

    test('tâche today - 1 : case dans la colonne mardi, ligne rollingDays, la tâche y est', () => {
        const { layout, tasksByPath } = run([W], [task('a', 'today - 1')], 3, wed);
        expect(rowsOf(layout).rollingDays).toEqual([null, `${W} today - 1`, `${W} today`, `${W} tomorrow`, null]);
        expect(tasksByPath.get(`${W} today - 1`).map(t => t.id)).toEqual(['a']);
        expect(others(layout)).toEqual([]);
    });

    test('filtre mardi, niveau heure : today - 1 aprem dans sa case heure, colonne mardi', () => {
        const { layout, tasksByPath } = run([`${W} mardi`], [task('a', 'today - 1 aprem')], 4, wed);
        expect(rowsOf(layout).rollingHours).toEqual([`${W} today - 1 matin`, `${W} today - 1 aprem`]);
        expect(tasksByPath.get(`${W} today - 1 aprem`).map(t => t.id)).toEqual(['a']);
    });

    test('lundi : la veille tombe un dimanche, pas de case, zone « Autres créneaux »', () => {
        const { layout } = run([W], [task('a', 'today - 1')], 3, { currentWeekday: 'lundi' });
        expect(rowsOf(layout).rollingDays).toEqual([`${W} today`, `${W} tomorrow`, null, null, null]);
        expect(others(layout)).toEqual(['a']);
    });

    test('fusion today : today - 1 remplace mardi, même vide', () => {
        const { layout } = run([W], [], 3, { ...wed, fusionWeekday: 'mercredi' });
        expect(rowsOf(layout).weekDays).toEqual([`${W} lundi`, `${W} today - 1`, `${W} today`, `${W} tomorrow`, `${W} tomorrow + 1`]);
    });

    test('fusion today : les tâches today - 1 et mardi dans la case today - 1', () => {
        const { tasksByPath } = run([W], [task('a', 'today - 1'), task('b', 'this_week mardi')], 3, { ...wed, fusionWeekday: 'mercredi' });
        expect(tasksByPath.get(`${W} today - 1`).map(t => t.id)).toEqual(['a', 'b']);
        expect(tasksByPath.get(`${W} mardi`)).toBeUndefined();
    });

    test('fusion today un lundi : pas de case today - 1 (la veille est un dimanche)', () => {
        const { layout } = run([W], [], 3, { currentWeekday: 'lundi', fusionWeekday: 'lundi' });
        expect(rowsOf(layout).weekDays[0]).toBe(`${W} today`);
        expect(rowsOf(layout).weekDays.filter(path => path?.includes('today - 1'))).toEqual([]);
    });

    test('« Voir autour », filtre today, fusion : today - 1 est le voisin de gauche, même vide', () => {
        const around = lineAround([`${W} today`], { levelMaxIncluded: null, families: ['weekDays', 'rollingDays'], shiftedSlots: [] }, 'mercredi', 'mercredi');
        expect(around).toMatchObject({ before: [`${W} today - 1`], after: [`${W} tomorrow`] });
    });

    test('« Voir autour », filtre today, sans fusion : today - 1 est voisin s\'il porte une tâche', () => {
        const normalized = normalizeTasks([task('a', 'today - 1')]);
        const around = lineAround([`${W} today`], { levelMaxIncluded: null, families: ['weekDays', 'rollingDays'], shiftedSlots: lineShiftedSlots(normalized) }, 'mercredi', null);
        expect(around.before).toEqual([`${W} today - 1`, `${W} mardi`]);
        const tasks = [task('a', 'today - 1'), task('b', 'today')];
        expect(filterLineAround(tasks, { slots: [`${W} today`], expression: null }, around).map(t => t.id)).toEqual(['a', 'b']);
    });
});

describe('période précédente semaine et mois dans la vue ligne', () => {
    const task = (id, slotExpr) => ({ id, slotExpr });
    const M = 'this_month';
    const conf = (tasks) => ({ levelMaxIncluded: null, shiftedSlots: lineShiftedSlots(normalizeTasks(tasks)) });

    test('filtre this_month, niveau semaine : this_week - 1 avant this_week, seulement s\'il porte une tâche', () => {
        expect(rowsOf(run([M], [], 2).layout).semaine).toEqual([`${M} this_week`, `${M} next_week`, `${M} following_week`]);
        expect(rowsOf(run([M], [task('a', 'this_week - 1')], 2).layout).semaine)
            .toEqual([`${M} this_week - 1`, `${M} this_week`, `${M} next_week`, `${M} following_week`]);
    });

    test('this_month - 1 : pas de case (hors périmètre), la tâche va dans « Autres créneaux » sans filtre mois', () => {
        const { layout } = run([M], [task('a', 'this_month - 1 this_week')], 2);
        expect(layout.rows.flatMap(row => row.cells.flatMap(cell => cell.slots.map(slot => slot.path)))
            .filter(path => path.startsWith('this_month - 1'))).toEqual([]);
    });

    test('« Voir autour » : la période précédente est le voisin de gauche, si elle porte une tâche', () => {
        expect(lineAround([`${M} this_week`], conf([]), 'mercredi').before).toEqual([]);
        expect(lineAround([`${M} this_week`], conf([task('a', 'this_week - 1')]), 'mercredi').before).toEqual([`${M} this_week - 1`]);
        expect(lineAround([M], conf([]), 'mercredi').before).toEqual([]);
        expect(lineAround([M], conf([task('a', 'this_month - 1')]), 'mercredi').before).toEqual(['this_month - 1']);
    });
});
