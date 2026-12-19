import { describe, test, expect } from 'vitest';
import { buildTreeGrid, layoutTree, OVERFLOW_COLUMN } from './tree-view';
import { placeTasks } from './view-placement';
import { normalizeTasks } from './view-tasks';
import { DEFAULT_CONF } from './slot-view';

const CONF = { ...DEFAULT_CONF };
const EQ_WED = 'mercredi';

/** Chemins des cases de la grille, en profondeur d'abord. */
const paths = (nodes) => nodes.flatMap(n => [n.path, ...paths(n.inner)]);
const node = (nodes, path) => {
    for (const n of nodes) {
        if (n.path === path) return n;
        const found = node(n.inner, path);
        if (found) return found;
    }
    return undefined;
};
const ids = (n) => n.inner.map(c => c.id);

describe('buildTreeGrid — étape B : cases de la vue tree, sans tâches', () => {
    test('semaine courante : today - 1/today/tomorrow (avec matin/aprem) puis les weekdays', () => {
        const thisWeek = node(buildTreeGrid(CONF), 'this_month this_week');
        expect(ids(node(thisWeek.inner, 'today - 1'))).toEqual(['matin', 'aprem']);
        expect(ids(thisWeek)).toEqual(['today - 1', 'today', 'tomorrow', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi']);
        expect(ids(node(thisWeek.inner, 'today'))).toEqual(['matin', 'aprem']);
        expect(ids(node(thisWeek.inner, 'tomorrow'))).toEqual(['matin', 'aprem']);
    });

    test('today/tomorrow seulement sous la semaine courante', () => {
        const grid = buildTreeGrid({ ...CONF, collapse: [] });
        expect(paths(grid).filter(p => p === 'today' || p === 'tomorrow')).toEqual(['today', 'tomorrow']);
        expect(ids(node(grid, 'this_month next_week'))).not.toContain('today');
    });

    test('semaines repliées par défaut : aucune case jour', () => {
        const grid = buildTreeGrid(CONF);
        expect(ids(node(grid, 'this_month next_week'))).toEqual([]);
        expect(ids(node(grid, 'next_month'))).toEqual([]);
    });

    test('fusion today : les jours roulants couverts par la table n\'ont pas de case', () => {
        expect(ids(node(buildTreeGrid(CONF, EQ_WED), 'this_month this_week'))).toEqual(['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi']);
        expect(ids(node(buildTreeGrid(CONF, 'vendredi'), 'this_month this_week'))[0]).toBe('tomorrow');
    });

    test('table de fusion vide (week-end, fusion désactivée) : grille identique à sans table', () => {
        expect(buildTreeGrid(CONF, {})).toEqual(buildTreeGrid(CONF));
    });

    test('levelMax = jour : ni matin ni aprem, y compris sous today/tomorrow', () => {
        const thisWeek = node(buildTreeGrid({ ...CONF, levelMaxIncluded: 3 }), 'this_month this_week');
        expect(thisWeek.inner.every(d => d.inner.length === 0)).toBe(true);
        expect(ids(thisWeek)).toContain('today');
    });

    test('levelMax = semaine : pas de case jour, donc pas de today/tomorrow', () => {
        expect(ids(node(buildTreeGrid({ ...CONF, levelMaxIncluded: 2 }), 'this_month this_week'))).toEqual([]);
    });

    test('case repliée : marquée fermée (closed) ; case dépliée : non marquée', () => {
        const grid = buildTreeGrid(CONF);
        expect(node(grid, 'this_month next_week').closed).toBe(true);
        expect(node(grid, 'next_month').closed).toBe(true);
        expect(node(grid, 'this_month this_week').closed).toBeUndefined();
    });

    test('niveau max : les cases du dernier niveau sont fermées', () => {
        const grid = buildTreeGrid({ ...CONF, levelMaxIncluded: 2 });
        expect(node(grid, 'this_month this_week').closed).toBe(true);
        expect(node(grid, 'this_month').closed).toBeUndefined();
    });

    test('semaine courante repliée : pas de today/tomorrow', () => {
        const conf = { ...CONF, collapse: [...CONF.collapse, 'this_month this_week'] };
        expect(ids(node(buildTreeGrid(conf), 'this_month this_week'))).toEqual([]);
    });
});

describe('placeTasks — étape C : chaque alternative dans la case existante la plus profonde (bubbling)', () => {
    const t = (id, slotExpr) => ({ id, slotExpr });
    const place = (tasks, { conf = CONF, fusionWeekday, filterSlots } = {}) =>
        placeTasks(buildTreeGrid(conf, fusionWeekday), normalizeTasks(tasks, { fusionWeekday, filterSlots }), fusionWeekday);
    /** { chemin: [ids] } des seules cases qui portent une tâche */
    const placed = (result) => Object.fromEntries([...result.tasksByPath].map(([p, ts]) => [p, ts.map(x => x.id)]));

    test('case la plus précise qui existe ; une tâche imprécise reste à son niveau', () => {
        expect(placed(place([
            t('sem', 'this_week'), t('mardi', 'this_week mardi'), t('matin', 'this_week mardi matin'),
        ]))).toEqual({
            'this_month this_week': ['sem'],
            'this_month this_week mardi': ['mardi'],
            'this_month this_week mardi matin': ['matin'],
        });
    });

    test('créneau sous une semaine repliée : la tâche reste dans la semaine, aucune case jour créée', () => {
        const result = place([t('T1', 'next_week mardi'), t('T2', 'next_week jeudi')]);
        expect(placed(result)).toEqual({ 'this_month next_week': ['T1', 'T2'] });
        expect(ids(node(result.grid, 'this_month next_week'))).toEqual([]);
    });

    test('mois replié : la semaine n\'est pas créée', () => {
        const result = place([t('s', 'next_month this_week')]);
        expect(placed(result)).toEqual({ next_month: ['s'] });
        expect(ids(node(result.grid, 'next_month'))).toEqual([]);
    });

    test('créneau absent de la vue par défaut : case créée jusqu\'au niveau semaine, sous une case dépliée', () => {
        const result = place([t('fw1', 'following_week + 1'), t('fw1-lundi', 'following_week + 1 lundi'), t('nm1', 'next_month + 1')]);
        expect(placed(result)).toEqual({
            'this_month following_week + 1': ['fw1', 'fw1-lundi'],
            'next_month + 1': ['nm1'],
        });
        expect(ids(node(result.grid, 'this_month following_week + 1'))).toEqual([]);
    });

    test('créneau absent sous un mois replié : pas de case, la tâche reste dans le mois', () => {
        expect(placed(place([t('s', 'next_month following_week + 1')]))).toEqual({ next_month: ['s'] });
    });

    test('tâche multiple : une fois par alternative, chacune dans sa case', () => {
        expect(placed(place([t('m', 'this_week mardi | next_week')]))).toEqual({
            'this_month this_week mardi': ['m'],
            'this_month next_week': ['m'],
        });
    });

    test('tâche multiple : deux alternatives dans la même case ne la dupliquent pas', () => {
        expect(placed(place([t('m', 'next_week jeudi | next_week vendredi')]))).toEqual({ 'this_month next_week': ['m'] });
    });

    test('filtre créneau : la tâche multiple n\'est placée que sur l\'alternative filtrée', () => {
        expect(placed(place([t('m', 'this_week mardi | this_week jeudi')], { filterSlots: ['this_month this_week mardi'] }))).toEqual({
            'this_month this_week mardi': ['m'],
        });
    });

    test('sans fusion : today dans la case today', () => {
        expect(placed(place([t('a', 'today matin')]))).toEqual({ 'today matin': ['a'] });
    });

    test('fusion today : today dans la case weekday équivalente', () => {
        expect(placed(place([t('a', 'today matin'), t('b', 'tomorrow')], { fusionWeekday: EQ_WED }))).toEqual({
            'this_month this_week mercredi matin': ['a'],
            'this_month this_week jeudi': ['b'],
        });
    });

    test('levelMax = semaine : jours et today remontent dans la semaine', () => {
        expect(placed(place([t('a', 'this_week mardi matin'), t('b', 'today')], { conf: { ...CONF, levelMaxIncluded: 2 } }))).toEqual({
            'this_month this_week': ['a', 'b'],
        });
    });

    test('semaine courante repliée : today et weekdays remontent dans la semaine', () => {
        const conf = { ...CONF, collapse: [...CONF.collapse, 'this_month this_week'] };
        expect(placed(place([t('a', 'today'), t('b', 'this_week mardi')], { conf }))).toEqual({
            'this_month this_week': ['a', 'b'],
        });
    });

    test('case sans enfants mais non fermée : la case du créneau absent y est créée', () => {
        const grid = [{ id: 'next_month', path: 'next_month', inner: [] }];
        const result = placeTasks(grid, normalizeTasks([t('s', 'next_month this_week')]));
        expect(placed(result)).toEqual({ 'next_month this_week': ['s'] });
    });

    test('créneau illisible : placé nulle part', () => {
        expect(placed(place([t('x', '')]))).toEqual({});
    });
});

describe('layoutTree — étape D : colonnes et lignes de la vue tree', () => {
    const t = (id, slotExpr) => ({ id, slotExpr });
    const layout = (tasks, { conf = CONF, fusionWeekday, currentWeekday = 'mercredi' } = {}) => {
        const { grid, tasksByPath } = placeTasks(buildTreeGrid(conf, fusionWeekday), normalizeTasks(tasks, { fusionWeekday }), fusionWeekday);
        return layoutTree(grid, tasksByPath, currentWeekday);
    };
    /** lignes lisibles : `kind: chemins par cellule` */
    const rows = (l) => l.rows.map(r => `${r.kind}: ${r.cells.map(c => c.slots.map(s => s.path).join('+') || '-').join(' | ')}`);

    test('colonnes : les weekdays présents dans la grille', () => {
        expect(layout([]).columns).toEqual(['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi']);
    });

    test('levelMax = semaine : aucune colonne jour', () => {
        expect(layout([], { conf: { ...CONF, levelMaxIncluded: 2 } }).columns).toEqual([]);
    });

    test('mois et semaines : une ligne chacun, sur toute la largeur', () => {
        const r = layout([], { conf: { ...CONF, levelMaxIncluded: 2 } }).rows;
        expect(r.map(x => [x.kind, x.span])).toEqual([
            ['mois', true], ['semaine', true], ['semaine', true], ['semaine', true], ['mois', true],
        ]);
    });

    test('sans tâche today/tomorrow : pas de ligne rollingDays ; lignes heure weekday affichées même vides', () => {
        const r = rows(layout([t('a', 'this_week mardi')]));
        expect(r.filter(x => x.startsWith('rolling'))).toEqual([]);
        expect(r.filter(x => x.startsWith('weekHours'))).toHaveLength(2);
    });

    test('today/tomorrow : ligne rollingDays alignée sur la colonne du jour courant et du lendemain', () => {
        const r = rows(layout([t('a', 'today'), t('b', 'tomorrow')]));
        expect(r).toContain('rollingDays: - | - | today | tomorrow | -');
    });

    test('ligne rollingDays : seulement les jours roulants qui portent une tâche', () => {
        expect(rows(layout([t('a', 'today')]))).toContain('rollingDays: - | - | today | - | -');
    });

    test('ligne rollingHours : seulement si une case heure roulante porte une tâche ; seulement cette heure', () => {
        const r = rows(layout([t('a', 'today aprem')]));
        expect(r.filter(x => x.startsWith('rollingHours'))).toEqual(['rollingHours: - | - | today aprem | - | -']);
    });

    test('ordre : weekDays, rollingDays, heures weekday, heures roulantes', () => {
        const kinds = layout([t('a', 'today matin')]).rows.map(r => r.kind);
        const i = kinds.indexOf('weekDays');
        expect(kinds.slice(i, i + 5)).toEqual(['weekDays', 'rollingDays', 'weekHours', 'weekHours', 'rollingHours']);
    });

    test('vendredi : tomorrow déborde dans une colonne overflow', () => {
        const l = layout([t('b', 'tomorrow')], { currentWeekday: 'vendredi' });
        expect(l.columns).toEqual(['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', OVERFLOW_COLUMN]);
        expect(rows(l)).toContain('rollingDays: - | - | - | - | - | tomorrow');
    });

    test('week-end : today et tomorrow empilés dans la colonne overflow', () => {
        expect(rows(layout([t('a', 'today'), t('b', 'tomorrow aprem')], { currentWeekday: 'samedi' })))
            .toContain('rollingDays: - | - | - | - | - | today+tomorrow');
    });

    test('identifiants de test des cellules jour : par ligne et par colonne', () => {
        const l = layout([t('b', 'tomorrow')], { currentWeekday: 'vendredi' });
        const rolling = l.rows.find(r => r.kind === 'rollingDays');
        expect(rolling.cells.map(c => c.testId)).toEqual([
            'tcell-rolling-jour-lundi', 'tcell-rolling-jour-mardi', 'tcell-rolling-jour-mercredi',
            'tcell-rolling-jour-jeudi', 'tcell-rolling-jour-vendredi', 'tcell-rolling-jour-overflow',
        ]);
    });

    test('colonne d\'un jour roulant forcée même quand la grille n\'a pas ce weekday (retiré par la conf)', () => {
        const conf = { ...CONF, remove: ['this_month this_week mercredi'] };
        expect(layout([t('a', 'today')], { conf }).columns).toContain('mercredi');
    });
});

describe('fusion today, jours décalés (today stocké = mercredi)', () => {
    test('tâche tomorrow + 1 : dans la case vendredi', () => {
        const task = { id: 'a', slotExpr: 'tomorrow + 1' };
        const { tasksByPath } = placeTasks(buildTreeGrid(CONF, EQ_WED), normalizeTasks([task], { fusionWeekday: EQ_WED }), EQ_WED);
        expect(tasksByPath.get('this_month this_week vendredi')).toEqual([task]);
    });
});

describe('la veille (today - 1) dans la vue tree', () => {
    const t = (id, slotExpr) => ({ id, slotExpr });
    const layout = (tasks, { fusionWeekday, currentWeekday = 'mercredi' } = {}) => {
        const { grid, tasksByPath } = placeTasks(buildTreeGrid(CONF, fusionWeekday), normalizeTasks(tasks, { fusionWeekday }), fusionWeekday);
        return layoutTree(grid, tasksByPath, currentWeekday);
    };
    const rows = (l) => l.rows.map(r => `${r.kind}: ${r.cells.map(c => c.slots.map(s => s.path).join('+') || '-').join(' | ')}`);

    test('sans tâche today - 1 : pas de ligne rollingDays', () => {
        expect(rows(layout([t('a', 'this_week mardi')])).filter(x => x.startsWith('rolling'))).toEqual([]);
    });

    test('tâche today - 1 : ligne rollingDays, colonne de la veille', () => {
        expect(rows(layout([t('a', 'today - 1'), t('b', 'today')]))).toContain('rollingDays: - | today - 1 | today | - | -');
    });

    test('tâche today - 1 aprem : ligne rollingHours, colonne de la veille', () => {
        expect(rows(layout([t('a', 'today - 1 aprem')])).filter(x => x.startsWith('rollingHours')))
            .toEqual(['rollingHours: - | today - 1 aprem | - | - | -']);
    });

    test('lundi : la veille déborde dans la colonne overflow', () => {
        const l = layout([t('a', 'today - 1')], { currentWeekday: 'lundi' });
        expect(l.columns).toEqual(['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', OVERFLOW_COLUMN]);
        expect(rows(l)).toContain('rollingDays: - | - | - | - | - | today - 1');
    });

    test('fusion today : today - 1 n\'a pas de case, ses tâches vont dans mardi (l\'arbre conserve weekDays)', () => {
        const l = layout([t('a', 'today - 1'), t('b', 'this_week mardi')], { fusionWeekday: EQ_WED });
        expect(rows(l).filter(x => x.startsWith('rolling'))).toEqual([]);
        const { tasksByPath } = placeTasks(buildTreeGrid(CONF, EQ_WED), normalizeTasks([t('a', 'today - 1'), t('b', 'this_week mardi')], { fusionWeekday: EQ_WED }), EQ_WED);
        expect(tasksByPath.get('this_month this_week mardi').map(x => x.id)).toEqual(['a', 'b']);
    });
});

describe('période précédente semaine et mois dans la vue tree', () => {
    const t = (id, slotExpr) => ({ id, slotExpr });
    const spans = (tasks) => {
        const { grid, tasksByPath } = placeTasks(buildTreeGrid(CONF), normalizeTasks(tasks));
        return layoutTree(grid, tasksByPath, 'mercredi').rows.filter(r => r.span).map(r => r.cells[0].slots[0].path);
    };

    test('sans tâche : pas de case this_week - 1 ni this_month - 1', () => {
        expect(spans([])).toEqual(['this_month', 'this_month this_week', 'this_month next_week', 'this_month following_week', 'next_month']);
    });

    test('this_week - 1 avant this_week, this_month - 1 avant this_month', () => {
        expect(spans([t('w', 'this_week - 1 mardi'), t('m', 'this_month - 1')])).toEqual(['this_month - 1', 'this_month',
            'this_month this_week - 1', 'this_month this_week', 'this_month next_week', 'this_month following_week', 'next_month']);
    });
});
