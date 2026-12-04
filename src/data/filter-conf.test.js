import { serializeFilterConf, restoreFilterConf, toggleFilterSlots, selectFilterSlot } from './filter-conf';

describe('selectFilterSlot — clic simple du sélecteur de créneau (mode classique, un seul créneau)', () => {
    const MARDI = 'this_month this_week mardi';
    const MERCREDI = 'this_month this_week mercredi';
    const JEUDI = 'this_month this_week jeudi';
    const FUSION = { today: 'mercredi', tomorrow: 'jeudi' };

    test('aucun créneau : le créneau choisi devient le filtre', () => {
        expect(selectFilterSlot([], MARDI)).toEqual([MARDI]);
    });

    test('un autre créneau remplace le précédent', () => {
        expect(selectFilterSlot([MARDI], JEUDI)).toEqual([JEUDI]);
    });

    test('deux créneaux filtrés, un troisième choisi : il remplace les deux', () => {
        expect(selectFilterSlot([MARDI, JEUDI], MERCREDI)).toEqual([MERCREDI]);
    });

    test('le seul créneau filtré rechoisi retire le filtre', () => {
        expect(selectFilterSlot([MARDI], MARDI)).toEqual([]);
    });

    test('un des deux créneaux filtrés rechoisi : il reste seul', () => {
        expect(selectFilterSlot([MARDI, JEUDI], JEUDI)).toEqual([JEUDI]);
        expect(selectFilterSlot([MARDI, JEUDI], MARDI)).toEqual([MARDI]);
    });

    test.each([['vide', ''], ['null', null], ['undefined', undefined]])('valeur %s : retire tout le filtre', (_, value) => {
        expect(selectFilterSlot([MARDI, JEUDI], value)).toEqual([]);
    });

    test('état courant absent : traité comme vide', () => {
        expect(selectFilterSlot(undefined, MARDI)).toEqual([MARDI]);
    });

    describe('fusion today', () => {
        test('rechoisir today alors que son weekday équivalent est filtré retire le filtre', () => {
            expect(selectFilterSlot([MERCREDI], 'today', FUSION)).toEqual([]);
        });

        test('today choisi alors que mercredi et jeudi sont filtrés : le filtre garde le créneau équivalent seul', () => {
            expect(selectFilterSlot([MERCREDI, JEUDI], 'today', FUSION)).toEqual([MERCREDI]);
        });

        test('sans fusion, today remplace son weekday', () => {
            expect(selectFilterSlot([MERCREDI], 'today', {})).toEqual(['today']);
        });
    });
});

describe('toggleFilterSlots — sélection du sélecteur de créneau (deux créneaux au plus)', () => {
    const MARDI = 'this_month this_week mardi';
    const MERCREDI = 'this_month this_week mercredi';
    const JEUDI = 'this_month this_week jeudi';
    const FUSION = { today: 'mercredi', tomorrow: 'jeudi' };

    test('aucun créneau : le créneau choisi devient le filtre', () => {
        expect(toggleFilterSlots([], MARDI)).toEqual([MARDI]);
    });

    test('un second créneau s’ajoute au premier', () => {
        expect(toggleFilterSlots([MARDI], JEUDI)).toEqual([MARDI, JEUDI]);
    });

    test('troisième choix : le plus ancien est remplacé (FIFO)', () => {
        expect(toggleFilterSlots([MARDI, JEUDI], MERCREDI)).toEqual([JEUDI, MERCREDI]);
    });

    test('un créneau déjà choisi est retiré, l’autre est conservé', () => {
        expect(toggleFilterSlots([MARDI, JEUDI], MARDI)).toEqual([JEUDI]);
        expect(toggleFilterSlots([MARDI], MARDI)).toEqual([]);
    });

    test.each([['vide', ''], ['null', null], ['undefined', undefined]])('valeur %s : retire tout le filtre', (_, value) => {
        expect(toggleFilterSlots([MARDI, JEUDI], value)).toEqual([]);
    });

    test('état courant absent : traité comme vide', () => {
        expect(toggleFilterSlots(undefined, MARDI)).toEqual([MARDI]);
    });

    describe('fusion today', () => {
        test('today + tomorrow : deux créneaux distincts (review du soir)', () => {
            expect(toggleFilterSlots(['today'], 'tomorrow', FUSION)).toEqual(['today', 'tomorrow']);
        });

        test('rechoisir today alors que son weekday équivalent est filtré retire ce filtre (pas de doublon)', () => {
            expect(toggleFilterSlots([MERCREDI], 'today', FUSION)).toEqual([]);
            expect(toggleFilterSlots([MERCREDI, JEUDI], 'today', FUSION)).toEqual([JEUDI]);
        });

        test('sans fusion, today et son weekday sont deux créneaux distincts', () => {
            expect(toggleFilterSlots([MERCREDI], 'today', {})).toEqual([MERCREDI, 'today']);
        });
    });
});

const isRepeat = () => true;
const isImprecise = () => false;

const filterConfig = [
    { key: 'status',     type: 'multiselect', options: ['todo', 'done'] },
    { key: 'favorite',   type: 'multiselect', options: [true, false] },
    { key: 'activity',   type: 'multiselect', options: [1, 2, null] },
    { key: 'isRepeat',   type: 'slotexpr',    options: [true, false], predicate: isRepeat },
    { key: 'isImprecise', type: 'slotexpr',   options: [true, false], predicate: isImprecise },
];

describe('serializeFilterConf', () => {
    const base = { expression: '', slots: [], genericFilters: {}, taskId: 12, isMulti: true };

    test('ne garde que expression, slots et genericFilters', () => {
        const result = serializeFilterConf({ ...base, expression: 'lundi', slots: ['this_week lundi'] });
        expect(result).toEqual({ expression: 'lundi', slots: ['this_week lundi'], genericFilters: {} });
    });

    test('un prédicat slotexpr actif est sérialisé en true', () => {
        const result = serializeFilterConf({ ...base, genericFilters: { isRepeat } });
        expect(result.genericFilters).toEqual({ isRepeat: true });
    });

    test('un prédicat désactivé (null) est omis', () => {
        const result = serializeFilterConf({ ...base, genericFilters: { isRepeat: null } });
        expect(result.genericFilters).toEqual({});
    });

    test('les filtres property sont conservés, les tableaux vides omis', () => {
        const result = serializeFilterConf({ ...base, genericFilters: { status: ['todo'], favorite: [] } });
        expect(result.genericFilters).toEqual({ status: ['todo'] });
    });

    test('le résultat est sérialisable en JSON sans perte', () => {
        const result = serializeFilterConf({ ...base, genericFilters: { isRepeat, status: ['todo'] } });
        expect(JSON.parse(JSON.stringify(result))).toEqual(result);
    });

    test('filtre absent ou vide -> conf vide', () => {
        const empty = { expression: '', slots: [], genericFilters: {} };
        expect(serializeFilterConf(undefined)).toEqual(empty);
        expect(serializeFilterConf({})).toEqual(empty);
    });
});

describe('restoreFilterConf', () => {
    test('restaure expression, slots et filtres property', () => {
        const saved = { expression: 'lundi', slots: ['this_week lundi'], genericFilters: { status: ['todo'] } };
        expect(restoreFilterConf(saved, filterConfig)).toEqual(saved);
    });

    test('un slotexpr à true est restauré avec le prédicat de la config', () => {
        const result = restoreFilterConf({ genericFilters: { isRepeat: true, isImprecise: true } }, filterConfig);
        expect(result.genericFilters.isRepeat).toBe(isRepeat);
        expect(result.genericFilters.isImprecise).toBe(isImprecise);
    });

    test('aller-retour serialize puis restore', () => {
        const filter = { expression: 'x', slots: ['today'], genericFilters: { isRepeat, activity: [1, null] } };
        const result = restoreFilterConf(JSON.parse(JSON.stringify(serializeFilterConf(filter))), filterConfig);
        expect(result).toEqual(filter);
    });

    test.each([
        ['null', null],
        ['undefined', undefined],
        ['chaîne', 'n’importe quoi'],
        ['objet vide', {}],
    ])('conf absente ou invalide (%s) -> filtre vide', (_, saved) => {
        expect(restoreFilterConf(saved, filterConfig)).toEqual({ expression: '', slots: [], genericFilters: {} });
    });

    describe('valeurs invalides ignorées en silence', () => {
        test('clé de filtre inconnue', () => {
            const result = restoreFilterConf({ genericFilters: { inconnu: ['a'], status: ['todo'] } }, filterConfig);
            expect(result.genericFilters).toEqual({ status: ['todo'] });
        });

        test('valeur de filtre property absente des options (activité supprimée)', () => {
            const result = restoreFilterConf({ genericFilters: { activity: [1, 99, null] } }, filterConfig);
            expect(result.genericFilters).toEqual({ activity: [1, null] });
        });

        test('filtre property dont toutes les valeurs sont invalides -> omis', () => {
            const result = restoreFilterConf({ genericFilters: { activity: [99] } }, filterConfig);
            expect(result.genericFilters).toEqual({});
        });

        test('slotexpr dont la valeur n’est pas true', () => {
            const result = restoreFilterConf({ genericFilters: { isRepeat: false, isImprecise: 'oui' } }, filterConfig);
            expect(result.genericFilters).toEqual({});
        });

        test('filtre property qui n’est pas un tableau', () => {
            const result = restoreFilterConf({ genericFilters: { status: 'todo' } }, filterConfig);
            expect(result.genericFilters).toEqual({});
        });

        test('expression qui n’est pas une chaîne', () => {
            expect(restoreFilterConf({ expression: 42 }, filterConfig).expression).toBe('');
        });

        test('expression en erreur de syntaxe -> vide', () => {
            expect(restoreFilterConf({ expression: 'mardi jeudi' }, filterConfig).expression).toBe('');
        });

        test('expression valide conservée', () => {
            expect(restoreFilterConf({ expression: 'title:achat OR status:todo' }, filterConfig).expression)
                .toBe('title:achat OR status:todo');
        });

        test('slots : seules les chaînes non vides sont gardées, 2 au maximum (today + tomorrow pour la review de fin de journée)', () => {
            const result = restoreFilterConf({ slots: ['', 12, 'today', 'this_week lundi', 'tomorrow'] }, filterConfig);
            expect(result.slots).toEqual(['today', 'this_week lundi']);
        });

        test('un ancien filtre à un seul créneau reste valide', () => {
            expect(restoreFilterConf({ slots: ['today'] }, filterConfig).slots).toEqual(['today']);
        });

        test('slots qui n’est pas un tableau', () => {
            expect(restoreFilterConf({ slots: 'today' }, filterConfig).slots).toEqual([]);
        });
    });
});
