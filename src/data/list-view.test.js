import { describe, test, expect, beforeAll, afterAll, vi } from 'vitest';
import { buildListGrid, layoutList } from './list-view';
import { placeTasks } from './view-placement';
import { normalizeTasks } from './view-tasks';
import { weekdayTense, DEFAULT_CONF } from './slot-view';

const CONF = { ...DEFAULT_CONF, view: 'list' };
const EQ_WED = 'mercredi';

const node = (nodes, path) => {
    for (const n of nodes) {
        if (n.path === path) return n;
        const found = node(n.inner, path);
        if (found) return found;
    }
    return undefined;
};
const ids = (n) => n.inner.map(c => c.id);

// l'axe heure (matin/aprem) et la ligne semaine/mois dépendent de l'horloge : mercredi 20/12/2023, 9h
beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2023-12-20T09:00:00'));
});
afterAll(() => vi.useRealTimers());

describe('weekdayTense — position d\'un weekday par rapport au jour courant', () => {
    test.each([
        ['lundi', 'mercredi', 'past'],
        ['mercredi', 'mercredi', 'present'],
        ['vendredi', 'mercredi', 'future'],
        ['vendredi', 'samedi', 'past'],
        ['lundi', null, null],
    ])('%s quand on est %s : %s', (day, current, expected) => {
        expect(weekdayTense(day, current)).toBe(expected);
    });
});

describe('buildListGrid — étape B de la vue list : cases sans tâches', () => {
    test('semaine courante : today - 1, today (matin/aprem), tomorrow, puis les weekdays dans l\'ordre du calendrier', () => {
        const thisWeek = node(buildListGrid(CONF, 'mercredi'), 'this_month this_week');
        expect(ids(thisWeek)).toEqual(['today - 1', 'today', 'tomorrow', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi']);
        expect(ids(node(thisWeek.inner, 'today'))).toEqual(['matin', 'aprem']);
    });

    test('tomorrow et les weekdays passés/futurs n\'ont pas de case heure ; le weekday présent en a', () => {
        const thisWeek = node(buildListGrid(CONF, 'mercredi'), 'this_month this_week');
        const day = (id) => thisWeek.inner.find(d => d.id === id);
        expect(ids(day('tomorrow'))).toEqual([]);
        expect(ids(day('today - 1'))).toEqual([]);
        expect(ids(day('lundi'))).toEqual([]);
        expect(ids(day('vendredi'))).toEqual([]);
        expect(ids(day('mercredi'))).toEqual(['matin', 'aprem']);
    });

    test('next_week et next_month sans enfants, mais ouverts (la vue list ignore le repli)', () => {
        const grid = buildListGrid(CONF, 'mercredi');
        expect(ids(node(grid, 'this_month'))).toEqual(['this_week', 'next_week']);
        expect(node(grid, 'next_month').inner).toEqual([]);
        expect(node(grid, 'next_month').closed).toBeUndefined();
    });

    test('fusion today : les weekdays équivalents n\'ont pas de case (la vue list conserve rollingDays)', () => {
        const thisWeek = node(buildListGrid(CONF, 'mercredi', EQ_WED), 'this_month this_week');
        expect(ids(thisWeek)).toEqual(['today - 1', 'today', 'tomorrow', 'lundi', 'vendredi']);
    });

    test('week-end : tous les weekdays sont passés, aucun n\'a d\'heure', () => {
        const thisWeek = node(buildListGrid(CONF, 'samedi'), 'this_month this_week');
        expect(thisWeek.inner.filter(d => !['today - 1', 'today', 'tomorrow'].includes(d.id)).every(d => d.inner.length === 0)).toBe(true);
    });

    test('jour courant inconnu : aucun weekday', () => {
        expect(ids(node(buildListGrid(CONF, null), 'this_month this_week'))).toEqual(['today - 1', 'today', 'tomorrow']);
    });

    test('niveau max = jour : plus de case heure, les jours sont fermés', () => {
        const thisWeek = node(buildListGrid({ ...CONF, levelMaxIncluded: 3 }, 'mercredi'), 'this_month this_week');
        expect(thisWeek.inner.every(d => d.inner.length === 0 && d.closed)).toBe(true);
    });

    test('niveau max = semaine : plus de case jour, les semaines sont fermées', () => {
        const grid = buildListGrid({ ...CONF, levelMaxIncluded: 2 }, 'mercredi');
        expect(node(grid, 'this_month this_week')).toMatchObject({ inner: [], closed: true });
        expect(node(grid, 'this_month next_week').closed).toBe(true);
    });
});

describe('layoutList — étape D de la vue list : lignes Past / Present / Future', () => {
    const t = (id, slotExpr) => ({ id, slotExpr });
    const layout = (tasks, { conf = CONF, currentWeekday = 'mercredi', fusionWeekday } = {}) => {
        const { grid, tasksByPath } = placeTasks(buildListGrid(conf, currentWeekday, fusionWeekday), normalizeTasks(tasks, { fusionWeekday }), fusionWeekday);
        return layoutList(grid, tasksByPath, currentWeekday);
    };
    /** lignes lisibles : `clé: past | present | future`, chaque cellule = chemins empilés */
    const rows = (l) => l.rows.map(r => `${r.key}: ${r.cells.map(c => c.slots.map(s => s.path).join('+') || '-').join(' | ')}`);

    test('sans tâche : heure roulante, jours, semaine, mois ; ligne heure weekday masquée', () => {
        expect(rows(layout([]))).toEqual([
            'rolling-heure: - | today matin | today aprem',
            'rolling-jour: - | today | tomorrow',
            'weekdays-jour: - | this_month this_week mercredi | -',
            'gen-2: - | this_month this_week | this_month next_week',
            'gen-1: - | this_month | next_month',
        ]);
    });

    test('weekdays passés/futurs : seulement ceux qui portent une tâche ; Past du plus récent au plus ancien', () => {
        expect(rows(layout([t('a', 'this_week lundi'), t('b', 'this_week mardi'), t('c', 'this_week vendredi')])))
            .toContain('weekdays-jour: this_month this_week mardi+this_month this_week lundi | this_month this_week mercredi | this_month this_week vendredi');
    });

    test('ligne heure weekday : seulement si une de ses cases porte une tâche', () => {
        expect(rows(layout([t('a', 'this_week mercredi aprem')])))
            .toContain('weekdays-heure: - | this_month this_week mercredi matin | this_month this_week mercredi aprem');
    });

    test('fusion today sans tâche weekday : pas de ligne weekDays', () => {
        expect(rows(layout([], { fusionWeekday: EQ_WED })).map(r => r.split(':')[0])).toEqual(['rolling-heure', 'rolling-jour', 'gen-2', 'gen-1']);
    });

    test('semaines injectées : en Future, à la suite', () => {
        expect(rows(layout([t('a', 'following_week + 1'), t('b', 'next_month this_week')])))
            .toContain('gen-2: - | this_month this_week | this_month next_week+this_month following_week + 1+next_month this_week');
    });

    test('niveau max = semaine : ni heures ni jours', () => {
        expect(rows(layout([], { conf: { ...CONF, levelMaxIncluded: 2 } })).map(r => r.split(':')[0])).toEqual(['gen-2', 'gen-1']);
    });

    test('niveau max = jour : pas de ligne heure', () => {
        expect(rows(layout([], { conf: { ...CONF, levelMaxIncluded: 3 } })).map(r => r.split(':')[0])).toEqual(['rolling-jour', 'weekdays-jour', 'gen-2', 'gen-1']);
    });

    test('identifiants : ligne et cellules par colonne', () => {
        const row = layout([]).rows.find(r => r.key === 'rolling-jour');
        expect([row.testId, ...row.cells.map(c => c.testId)]).toEqual([
            'row-rolling-jour', 'lcell-rolling-jour-past', 'lcell-rolling-jour-present', 'lcell-rolling-jour-future',
        ]);
        expect(row.titleKey).toBe('rollingDays');
    });
});

describe('fusion today, jours décalés (today stocké = mercredi)', () => {
    test('tâche tomorrow + 1 : dans la case vendredi (seuls today et tomorrow retirent leur weekday)', () => {
        const task = { id: 'a', slotExpr: 'tomorrow + 1' };
        const { tasksByPath } = placeTasks(buildListGrid(CONF, 'mercredi', EQ_WED), normalizeTasks([task], { fusionWeekday: EQ_WED }), EQ_WED);
        expect(tasksByPath.get('this_month this_week vendredi')).toEqual([task]);
    });
});

describe('la veille (today - 1) dans la vue list', () => {
    const t = (id, slotExpr) => ({ id, slotExpr });
    const place = (tasks, fusionWeekday) => placeTasks(buildListGrid(CONF, 'mercredi', fusionWeekday), normalizeTasks(tasks, { fusionWeekday }), fusionWeekday);
    const layout = (tasks, fusionWeekday) => {
        const { grid, tasksByPath } = place(tasks, fusionWeekday);
        return layoutList(grid, tasksByPath, 'mercredi');
    };
    const rows = (l) => l.rows.map(r => `${r.key}: ${r.cells.map(c => c.slots.map(s => s.path).join('+') || '-').join(' | ')}`);

    test('sans tâche today - 1 : Past vide', () => {
        expect(rows(layout([]))).toContain('rolling-jour: - | today | tomorrow');
    });

    test('tâche today - 1 : case today - 1 en Past de la ligne rollingDays', () => {
        expect(rows(layout([t('a', 'today - 1')]))).toContain('rolling-jour: today - 1 | today | tomorrow');
    });

    test('tâche today - 1 aprem : dans la case jour today - 1 (pas de case heure)', () => {
        expect(place([t('a', 'today - 1 aprem')]).tasksByPath.get('today - 1').map(x => x.id)).toEqual(['a']);
    });

    test('fusion today : mardi n\'a pas de case, ses tâches vont dans today - 1 (la liste conserve rollingDays)', () => {
        const tasks = [t('a', 'today - 1'), t('b', 'this_week mardi')];
        expect(rows(layout(tasks, EQ_WED))).toContain('rolling-jour: today - 1 | today | tomorrow');
        expect(place(tasks, EQ_WED).tasksByPath.get('today - 1').map(x => x.id)).toEqual(['a', 'b']);
    });
});

describe('période précédente semaine et mois dans la vue list', () => {
    const t = (id, slotExpr) => ({ id, slotExpr });
    const rows = (tasks) => {
        const { grid, tasksByPath } = placeTasks(buildListGrid(CONF, 'mercredi'), normalizeTasks(tasks));
        return layoutList(grid, tasksByPath, 'mercredi').rows.map(r => `${r.key}: ${r.cells.map(c => c.slots.map(s => s.path).join('+') || '-').join(' | ')}`);
    };

    test('sans tâche : Past vide', () => {
        expect(rows([])).toContain('gen-2: - | this_month this_week | this_month next_week');
        expect(rows([])).toContain('gen-1: - | this_month | next_month');
    });

    test('this_week - 1 et this_month - 1 en Past', () => {
        const r = rows([t('w', 'this_week - 1'), t('m', 'this_month - 1')]);
        expect(r).toContain('gen-2: this_month this_week - 1 | this_month this_week | this_month next_week');
        expect(r).toContain('gen-1: this_month - 1 | this_month | next_month');
    });
});
