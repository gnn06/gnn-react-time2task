import { describe, test, expect } from 'vitest';
import { impreciseTasksAt, layoutOthers, placeTasks, rowsPaths } from './view-placement';
import { buildTreeGrid } from './tree-view';
import { normalizeTasks } from './view-tasks';

/*
 * Bubbling sur une grille écrite à la main (une case et ses sous-cases). Ces cas reprennent les tests de
 * findTaskBySlotExpr / keepTasksOnFilteredSlot, l'ancien calcul par case qu'a remplacé placeTasks.
 */

/** Complète une case écrite à la main (inner absent = feuille). */
const cell = (slot) => ({ ...slot, inner: (slot.inner ?? []).map(cell) });
/**
 * Grille réduite à la case et à ses sous-cases, sous la chaîne de ses ancêtres depuis le mois (une grille commence
 * toujours au niveau mois : sinon placeTasks y créerait les cases manquantes).
 */
const rooted = (slot) => {
    const tokens = slot.path.split(' ');
    const full = ['today', 'tomorrow'].includes(tokens[0]) ? ['this_month', 'this_week', ...tokens] : tokens;
    let node = cell(slot);
    for (let i = full.length - 2; i >= 0; i--) node = { id: full[i], path: full.slice(0, i + 1).join(' '), inner: [node] };
    return [node];
};
/** Tâches affichées dans la case `slot`. */
const placedIn = (tasks, slot, { fusionWeekday, filterSlots } = {}) =>
    (placeTasks(rooted(slot), normalizeTasks(tasks, { fusionWeekday, filterSlots }), fusionWeekday).tasksByPath.get(slot.path) ?? [])
        .map(t => t.id).sort();

const week = (inner) => ({ id: 'this_week', path: 'this_month this_week', inner });
const day = (id, inner) => ({ id, path: `this_month this_week ${id}`, inner });
const hours = (dayPath) => [{ id: 'matin', path: `${dayPath} matin` }, { id: 'aprem', path: `${dayPath} aprem` }];

describe('placeTasks — bubbling : une tâche dans la case la plus précise qui la contient', () => {
    test('case feuille : les tâches égales', () => {
        expect(placedIn([{ id: 'mardi', slotExpr: 'this_week mardi' }, { id: 'jeudi', slotExpr: 'this_week jeudi' }], day('mardi'))).toEqual(['mardi']);
    });

    test('case feuille : une tâche plus précise remonte', () => {
        expect(placedIn([{ id: 'aprem', slotExpr: 'this_week mardi aprem' }], day('mardi'))).toEqual(['aprem']);
    });

    test('case avec sous-cases : seulement les tâches qu\'aucune sous-case ne prend', () => {
        const tasks = [{ id: 'mardi', slotExpr: 'this_week mardi' }, { id: 'aprem', slotExpr: 'this_week mardi aprem' }];
        expect(placedIn(tasks, day('mardi', [{ id: 'aprem', path: 'this_month this_week mardi aprem' }]))).toEqual(['mardi']);
    });

    test('créneau incomplet complété (mardi → this_month this_week mardi)', () => {
        expect(placedIn([{ id: 'a', slotExpr: 'mardi' }], day('mardi'))).toEqual(['a']);
    });

    test('créneau vide ou absent : placé nulle part', () => {
        expect(placedIn([{ id: 'a', slotExpr: '' }, { id: 'b' }], week())).toEqual([]);
    });

    test('semaine : this_week et next_week distinguées', () => {
        const tasks = [{ id: 'cur', slotExpr: 'this_week' }, { id: 'next', slotExpr: 'next_week' }];
        expect(placedIn(tasks, week())).toEqual(['cur']);
        expect(placedIn(tasks, { id: 'next_week', path: 'this_month next_week' })).toEqual(['next']);
    });

    test('jour différent : pas de placement', () => {
        expect(placedIn([{ id: 'a', slotExpr: 'mercredi' }], day('mardi'))).toEqual([]);
    });

    test('tâche moins précise qu\'une case : pas dans la case jour', () => {
        const tasks = [{ id: 'sem', slotExpr: 'this_week' }, { id: 'ven', slotExpr: 'this_week vendredi' }];
        expect(placedIn(tasks, day('vendredi'))).toEqual(['ven']);
    });

    test('sous-case absente de la grille : la tâche remonte dans la case existante', () => {
        expect(placedIn([{ id: 'ven', slotExpr: 'this_week vendredi' }], week([day('mercredi')]))).toEqual(['ven']);
        expect(placedIn([{ id: 'sem', slotExpr: 'this_week' }], week([day('mercredi')]))).toEqual(['sem']);
    });

    test('tâche plus précise qu\'une sous-case existante : dans la sous-case, pas dans la semaine', () => {
        expect(placedIn([{ id: 'a', slotExpr: 'this_week mercredi aprem' }], week([day('mercredi')]))).toEqual([]);
    });

    test('créneau générique (week) : dans chaque semaine ; jour précisé : dans la sous-case', () => {
        const tasks = [{ id: '1', slotExpr: 'week' }, { id: '2', slotExpr: 'week lundi' }];
        expect(placedIn(tasks, week())).toEqual(['1', '2']);
        expect(placedIn(tasks, { id: 'next_week', path: 'this_month next_week' })).toEqual(['1', '2']);
        expect(placedIn(tasks, week([day('lundi')]))).toEqual(['1']);
        expect(placedIn(tasks, day('lundi'))).toEqual(['2']);
    });
});

describe('placeTasks — tâche mixte (familles de jour, sans fusion)', () => {
    const mixte = [{ id: 'mixte', slotExpr: 'today jeudi' }];

    test('dans la case today et dans la case jeudi (affichée deux fois)', () => {
        expect(placedIn(mixte, { id: 'today', path: 'today', inner: hours('today') })).toEqual(['mixte']);
        expect(placedIn(mixte, day('jeudi'))).toEqual(['mixte']);
    });

    test('pas dans la semaine quand today et jeudi sont des sous-cases', () => {
        expect(placedIn(mixte, week([{ id: 'today', path: 'today' }, day('jeudi')]))).toEqual([]);
    });
});

describe('placeTasks — filtre créneau : une tâche multiple n\'apparaît qu\'aux cases du créneau filtré', () => {
    const multi = [{ id: 'multi', slotExpr: 'this_week lundi mardi' }];
    const filterMardi = ['this_month this_week mardi'];

    test('sans filtre créneau (absent ou vide) : à chacun de ses créneaux', () => {
        for (const filterSlots of [undefined, []]) {
            expect(placedIn(multi, day('lundi'), { filterSlots })).toEqual(['multi']);
            expect(placedIn(multi, day('mardi'), { filterSlots })).toEqual(['multi']);
        }
    });

    test('filtre sur mardi : plus sur lundi, toujours sur mardi', () => {
        expect(placedIn(multi, day('lundi'), { filterSlots: filterMardi })).toEqual([]);
        expect(placedIn(multi, day('mardi'), { filterSlots: filterMardi })).toEqual(['multi']);
    });

    test('tâche non multiple : non affectée', () => {
        expect(placedIn([{ id: 'simple', slotExpr: 'this_week mardi' }], day('mardi'), { filterSlots: filterMardi })).toEqual(['simple']);
    });

    test('créneaux dans des semaines différentes : seule la case du créneau filtré la montre', () => {
        const task = [{ id: 't', slotExpr: 'next_week lundi this_week mardi' }];
        expect(placedIn(task, { id: 'lundi', path: 'this_month next_week lundi' }, { filterSlots: filterMardi })).toEqual([]);
        expect(placedIn(task, day('mardi'), { filterSlots: filterMardi })).toEqual(['t']);
    });

    test('tâche mixte (today jeudi) filtrée sur today : absente de jeudi, présente sur today', () => {
        const mixte = [{ id: 'mixte', slotExpr: 'today jeudi' }];
        expect(placedIn(mixte, day('jeudi'), { filterSlots: ['today'] })).toEqual([]);
        expect(placedIn(mixte, { id: 'today', path: 'today' }, { filterSlots: ['today'] })).toEqual(['mixte']);
    });

    test('jours masqués (niveau max) : la tâche remonte une seule fois dans la semaine', () => {
        expect(placedIn(multi, week(), { filterSlots: filterMardi })).toEqual(['multi']);
    });

    test('jours visibles : la tâche est dans mardi, pas remontée à la semaine', () => {
        expect(placedIn(multi, week([day('lundi'), day('mardi')]), { filterSlots: filterMardi })).toEqual([]);
    });

    test('sous-cases du créneau filtré : la tâche apparaît à chacune', () => {
        const task = [{ id: 't', slotExpr: 'this_week mardi matin mardi aprem' }];
        expect(placedIn(task, { id: 'matin', path: 'this_month this_week mardi matin' }, { filterSlots: filterMardi })).toEqual(['t']);
        expect(placedIn(task, { id: 'aprem', path: 'this_month this_week mardi aprem' }, { filterSlots: filterMardi })).toEqual(['t']);
    });

    test('deux créneaux filtrés : la tâche apparaît à chacun', () => {
        const filterSlots = ['this_month this_week lundi', 'this_month this_week mardi'];
        expect(placedIn(multi, day('lundi'), { filterSlots })).toEqual(['multi']);
        expect(placedIn(multi, day('mardi'), { filterSlots })).toEqual(['multi']);
    });
});

describe('placeTasks — fusion today (table d\'équivalence)', () => {
    const EQ = 'mercredi';
    const tasks = [
        { id: 'a', slotExpr: 'today' },
        { id: 'b', slotExpr: 'this_week mercredi' },
        { id: 'c', slotExpr: 'this_week mercredi matin' },
        { id: 'd', slotExpr: 'today matin' },
        { id: 'e', slotExpr: 'this_week jeudi' },
    ];
    const today = { id: 'today', path: 'today', inner: hours('today') };

    test('case today : reçoit les tâches du weekday équivalent ; les tâches heure restent à matin', () => {
        expect(placedIn(tasks, today, { fusionWeekday: EQ })).toEqual(['a', 'b']);
        expect(placedIn(tasks, { id: 'matin', path: 'today matin' }, { fusionWeekday: EQ })).toEqual(['c', 'd']);
    });

    test('case mercredi (weekDays conservée) : reçoit les tâches today', () => {
        expect(placedIn(tasks, day('mercredi', hours('this_month this_week mercredi')), { fusionWeekday: EQ })).toEqual(['a', 'b']);
    });

    test('bubbling : la semaine ne garde pas une tâche today captée par mercredi', () => {
        expect(placedIn(tasks, week([day('mercredi'), day('jeudi')]), { fusionWeekday: EQ })).toEqual([]);
    });

    test('tâche décalée (tomorrow + 1) : fusionnée avec son weekday (vendredi), elle va dans sa case', () => {
        const weekFused = week(['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi'].map(d => day(d)));
        expect(placedIn([{ id: 'f', slotExpr: 'tomorrow + 1' }], weekFused, { fusionWeekday: EQ })).toEqual([]);
        expect(placedIn([{ id: 'f', slotExpr: 'tomorrow + 1' }], day('vendredi'), { fusionWeekday: EQ })).toEqual(['f']);
    });

    test('sans table (absente ou vide) : familles séparées', () => {
        expect(placedIn(tasks, today)).toEqual(['a']);
        expect(placedIn(tasks, today, { fusionWeekday: null })).toEqual(['a']);
    });

    test('filtre mercredi sur une tâche multiple today|vendredi : today la garde avec la table, pas sans', () => {
        const multi = [{ id: 'multi', slotExpr: 'today vendredi' }];
        const filterSlots = ['this_month this_week mercredi'];
        expect(placedIn(multi, { id: 'today', path: 'today' }, { fusionWeekday: EQ, filterSlots })).toEqual(['multi']);
        expect(placedIn(multi, day('vendredi'), { fusionWeekday: EQ, filterSlots })).toEqual([]);
        expect(placedIn(multi, { id: 'today', path: 'today' }, { filterSlots })).toEqual([]);
    });
});

describe('placeTasks — tâches posées exactement sur une case (postedByPath)', () => {
    const postedIn = (tasks, slot, fusionWeekday) =>
        (placeTasks(rooted(slot), normalizeTasks(tasks, { fusionWeekday }), fusionWeekday).postedByPath.get(slot.path) ?? [])
            .map(t => t.id).sort();

    test('tâche égale à la case : posée ; tâche remontée d\'une sous-case absente : pas posée', () => {
        const tasks = [{ id: 'w', slotExpr: 'this_week' }, { id: 'up', slotExpr: 'this_week today' }];
        expect(placedIn(tasks, week([day('lundi')]))).toEqual(['up', 'w']);
        expect(postedIn(tasks, week([day('lundi')]))).toEqual(['w']);
    });

    test('fusion today : la tâche du weekday fusionné est posée sur la case today', () => {
        const tasks = [{ id: 'mer', slotExpr: 'this_week mercredi' }, { id: 'tod', slotExpr: 'today' }, { id: 'h', slotExpr: 'today matin' }];
        expect(postedIn(tasks, day('today', hours('this_month this_week today')), 'mercredi')).toEqual(['mer', 'tod']);
    });

    test('tâche placée dans une sous-case : posée sur la sous-case, pas sur la case', () => {
        const tasks = [{ id: 'h', slotExpr: 'this_week mardi matin' }];
        expect(postedIn(tasks, day('mardi', hours('this_month this_week mardi')))).toEqual([]);
    });
});

describe('zone « Autres créneaux » : règle commune aux vues (layoutOthers)', () => {
    const W = 'this_month this_week';
    const grid = [cell({ id: 'this_month', path: 'this_month', inner: [week([day('lundi'), day('mardi')])] })];
    const t = (id, slotExpr, order) => ({ id, slotExpr, order });
    const place = (tasks) => placeTasks(grid, normalizeTasks(tasks));
    const ids = (tasks) => tasks.map(task => task.id);

    test('placeTasks : les tâches sans créneau ou au créneau illisible ne sont placées nulle part (unplaced)', () => {
        const placement = place([t('vide', '', 1), t('illisible', 'xyz', 2), t('lundi', 'lundi', 3)]);
        expect(ids(placement.unplaced)).toEqual(['vide', 'illisible']);
    });

    test('tâches non placées et tâches d\'une case non affichée, une seule fois, dans l\'ordre', () => {
        const placement = place([t('mardi', 'mardi', 3), t('vide', '', 2), t('lundi', 'lundi', 1), t('multi', 'lundi | mardi', 4)]);
        const others = layoutOthers(placement, path => path !== `${W} mardi`, 2);
        expect(ids(others.tasks)).toEqual(['vide', 'mardi', 'multi']);
    });

    test('réparties en boucle sur les colonnes', () => {
        const placement = place([t('a', '', 1), t('b', '', 2), t('c', '', 3)]);
        expect(layoutOthers(placement, () => true, 2).cells.map(ids)).toEqual([['a', 'c'], ['b']]);
    });

    test('au moins une colonne', () => {
        expect(layoutOthers(place([t('a', '', 1)]), () => true, 0).cells.map(ids)).toEqual([['a']]);
    });

    test('affichage par tâche : une case affichée peut n\'en montrer qu\'une partie', () => {
        const placement = place([t('a', 'lundi', 1), t('b', 'lundi', 2)]);
        expect(ids(layoutOthers(placement, (path, task) => task.id === 'a', 1).tasks)).toEqual(['b']);
    });

    test('chemins affichés par des lignes de cellules (arbre, liste)', () => {
        const rows = [{ cells: [{ slots: [{ path: 'a' }] }, { slots: [] }] }, { cells: [{ slots: [{ path: 'b' }, { path: 'c' }] }] }];
        expect([...rowsPaths(rows)]).toEqual(['a', 'b', 'c']);
    });
});

describe('marqueur d\'imprécision : tâches posées sur la case (impreciseTasksAt)', () => {
    const W = 'this_month this_week';
    const CONF = { collapse: [], remove: [], levelMin: null, levelMaxIncluded: null };
    const t = (id, slotExpr) => ({ id, slotExpr });
    const imprecise = (tasks, path, fusionWeekday = null) => {
        const placement = placeTasks(buildTreeGrid(CONF, fusionWeekday), normalizeTasks(tasks, { fusionWeekday }), fusionWeekday);
        return impreciseTasksAt(placement, path).map(task => task.id);
    };

    test('tâche posée sur la case : imprécise ; tâche remontée d\'une sous-case : non', () => {
        expect(imprecise([t('w', 'this_week'), t('l', 'lundi')], W)).toEqual(['w']);
        expect(imprecise([t('l', 'lundi'), t('lm', 'lundi matin')], `${W} lundi`)).toEqual(['l']);
    });

    test('FIX fusion today (mercredi) : une tâche today est posée sur la case mercredi', () => {
        expect(imprecise([t('td', 'today'), t('me', 'mercredi')], `${W} mercredi`, 'mercredi')).toEqual(['td', 'me']);
    });

    test('FIX tâche entièrement désactivée : posée sur sa case', () => {
        expect(imprecise([t('d', 'disable lundi')], `${W} lundi`)).toEqual(['d']);
    });

    test('tâche multiple : posée sur chacune de ses cases', () => {
        expect(imprecise([t('m', 'lundi | mardi')], `${W} mardi`)).toEqual(['m']);
    });

    test('pas de marqueur au niveau heure ni hors de this_month this_week', () => {
        expect(imprecise([t('h', 'lundi matin')], `${W} lundi matin`)).toEqual([]);
        expect(imprecise([t('n', 'next_week')], 'this_month next_week')).toEqual([]);
        expect(imprecise([t('m', 'next_month')], 'next_month')).toEqual([]);
    });

    test('mois courant : marqueur', () => {
        expect(imprecise([t('m', 'this_month')], 'this_month')).toEqual(['m']);
    });
});
