import reducer, { selectTask, setFilterConf, setUserConfLoaded, logout, setFilterSlot, toggleFilterSlot, setSlotViewFilterConfMergeToday, setSlotViewFilterConfAround } from './taskSlice';

describe('userConfLoaded', () => {
    test('faux à l’initialisation', () => {
        expect(reducer(undefined, { type: 'init' }).userConfLoaded).toBe(false);
    });

    test('setUserConfLoaded le positionne', () => {
        expect(reducer({ userConfLoaded: false }, setUserConfLoaded(true)).userConfLoaded).toBe(true);
    });

    test('logout le remet à faux : la conf de l’utilisateur suivant sera rechargée avant affichage', () => {
        const result = reducer({ userConfLoaded: true, user: { id: 'u', email: 'e' } }, logout());
        expect(result.userConfLoaded).toBe(false);
    });
});

describe('setFilterConf', () => {
    const initial = { currentFilter: { expression: 'old', isMulti: true, taskId: 7, slots: ['today'], genericFilters: { status: ['todo'] } } };

    test('remplace expression, slots et genericFilters', () => {
        const pred = () => true;
        const result = reducer(initial, setFilterConf({ expression: 'lundi', slots: ['this_week lundi'], genericFilters: { isRepeat: pred } }));
        expect(result.currentFilter.expression).toBe('lundi');
        expect(result.currentFilter.slots).toEqual(['this_week lundi']);
        expect(result.currentFilter.genericFilters).toEqual({ isRepeat: pred });
    });

    test('ne touche pas aux autres champs de currentFilter', () => {
        const result = reducer(initial, setFilterConf({ expression: '', slots: [], genericFilters: {} }));
        expect(result.currentFilter.isMulti).toBe(true);
        expect(result.currentFilter.taskId).toBe(7);
    });
});

test('should select task', () => {
    const result = reducer({ selectedTaskId: [] }, selectTask('task1'));
    expect(result.selectedTaskId).toContain('task1')
});

test('should unselect task', () => {
    const result = reducer({ selectedTaskId: [ 'task1' ] }, selectTask('task1'));
    expect(result.selectedTaskId).not.toContain('task1')
});

describe('setFilterSlot — un seul créneau filtré à la fois (la fusion today couvre today + weekday)', () => {
    const withSlots = (slots) => ({ currentFilter: { slots } });
    const MARDI = 'this_month this_week mardi';
    const JEUDI = 'this_month this_week jeudi';

    test('aucun créneau : le créneau choisi devient le filtre', () => {
        expect(reducer(withSlots([]), setFilterSlot(MARDI)).currentFilter.slots).toEqual([MARDI]);
    });

    test('un autre créneau choisi remplace le précédent (un seul au maximum)', () => {
        expect(reducer(withSlots([MARDI]), setFilterSlot(JEUDI)).currentFilter.slots).toEqual([JEUDI]);
    });

    test('le même créneau rechoisi retire le filtre', () => {
        expect(reducer(withSlots([MARDI]), setFilterSlot(MARDI)).currentFilter.slots).toEqual([]);
    });

    test('le même créneau rechoisi sous une autre forme (court / localisé) retire le filtre', () => {
        expect(reducer(withSlots(['today']), setFilterSlot('this_month this_week today')).currentFilter.slots).toEqual([]);
        expect(reducer(withSlots(['this_month this_week today']), setFilterSlot('today')).currentFilter.slots).toEqual([]);
    });

    test.each([['vide', ''], ['null', null]])('valeur %s : retire le filtre', (_, value) => {
        expect(reducer(withSlots([MARDI]), setFilterSlot(value)).currentFilter.slots).toEqual([]);
    });

    test('un ancien état à deux créneaux est ramené au créneau choisi', () => {
        expect(reducer(withSlots([MARDI, 'today']), setFilterSlot(JEUDI)).currentFilter.slots).toEqual([JEUDI]);
    });
});

describe('toggleFilterSlot — sélecteur de créneau : deux créneaux au plus', () => {
    const withSlots = (slots) => ({ currentFilter: { slots } });
    const MARDI = 'this_month this_week mardi';
    const JEUDI = 'this_month this_week jeudi';

    test('multi (Ctrl+clic) : ajoute un second créneau', () => {
        expect(reducer(withSlots([MARDI]), toggleFilterSlot({ path: JEUDI, multi: true })).currentFilter.slots).toEqual([MARDI, JEUDI]);
    });

    test('sans multi (clic simple) : le créneau remplace le filtre', () => {
        expect(reducer(withSlots([MARDI]), toggleFilterSlot({ path: JEUDI })).currentFilter.slots).toEqual([JEUDI]);
        expect(reducer(withSlots([MARDI]), toggleFilterSlot({ path: JEUDI, multi: false })).currentFilter.slots).toEqual([JEUDI]);
    });

    test('applique la table d’équivalence fournie', () => {
        const result = reducer(withSlots(['this_month this_week mercredi']),
            toggleFilterSlot({ path: 'today', fusionWeekday: 'mercredi', multi: true }));
        expect(result.currentFilter.slots).toEqual([]);
    });

    test.each([[true], [false]])('path vide (multi=%s) : retire tout le filtre', (multi) => {
        expect(reducer(withSlots([MARDI, JEUDI]), toggleFilterSlot({ path: null, multi })).currentFilter.slots).toEqual([]);
    });
});

describe('setSlotViewFilterConfMergeToday— réglage de la fusion today', () => {
    test('met à jour le seul champ mergeToday de la conf de vue', () => {
        const before = reducer(undefined, { type: '@@INIT' }).slotViewFilterConf;
        const after = reducer(undefined, setSlotViewFilterConfMergeToday({ mergeToday: false })).slotViewFilterConf;
        expect(after).toEqual({ ...before, mergeToday: false });
    });
});

describe('setSlotViewFilterConfAround — option « Voir autour » de la vue ligne', () => {
    test('met à jour le seul champ around de la conf de vue', () => {
        const before = reducer(undefined, { type: '@@INIT' }).slotViewFilterConf;
        const after = reducer(undefined, setSlotViewFilterConfAround({ around: true })).slotViewFilterConf;
        expect(after).toEqual({ ...before, around: true });
    });
});
