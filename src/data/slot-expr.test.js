import { vi } from "vitest";
import { isSlotEqual, isSlotEqualOrInclude, isSlotNested, slotCompare, slotExprAdd, slotExprRemoveContaining, slotPathComplete } from "./slot-expr.js";
import { slotHasImpreciseIcon } from "./slot-view";

vi.useFakeTimers()
vi.setSystemTime(new Date('2023-12-20')) // mercredi

describe('slotCompare', () => {
    
    function inner_test (op1, op2, expected) {
        const result = slotCompare(op1, op2);
        expect(result).toEqual(expected);
    }

    describe('créneaux vides ou désactivés (rangés en dernier)', () => {
        it('un créneau vide après un créneau', () => {
            inner_test(undefined, 'this_month', 1);
            inner_test('this_month', undefined, -1);
        })
        it('deux créneaux vides sont ex aequo (comparateur de tri cohérent)', () => {
            inner_test(undefined, undefined, 0);
            inner_test(null, '', 0);
        })
        it('deux créneaux désactivés sont ex aequo', () => {
            inner_test('disable this_month', 'disable next_month', 0);
        })
        it('un créneau désactivé après un créneau actif', () => {
            inner_test('disable this_month', 'next_month', 1);
            inner_test('next_month', 'disable this_month', -1);
        })
    })

    describe('compare at level 1', () => {
        it('lower', () => {
            inner_test('this_month', 'next_month', -1);
        })
    
        it('greater', () => {
            inner_test('next_month', 'this_month', 1);
        })
        
        it('equal', () => {
            inner_test('this_month', 'this_month', 0);
        })
    })

    describe('compare at level 2', () => {
        it('this_month this_week this_month next_week', () => {
            inner_test('this_month this_week', 'this_month next_week', -1);
        })
    
        it('this_month next_week this_month this_week', () => {
            inner_test('this_month next_week', 'this_month this_week', 1);
        })
    
        it('this_month this_week compare to this_month this_week', () => {
            inner_test('this_month this_week', 'this_month this_week', 0);
        })    
    })

    describe('different depth', () => {
        it('this_month this_week compare to this_month', () => {
            inner_test('this_month this_week', 'this_month', -1);
        })
        it('this_month compare to this_month this_week', () => {
            inner_test('this_month', 'this_month this_week', 1);
        })
    })

    describe('compare with empty', () => {
        it('other is empty', () => {
            inner_test('this_month', undefined, -1);
        })
    
        it('this is empty', () => {
            inner_test(undefined, 'this_month', 1);
        })
    })

    describe('sort multi', () => {
        it('second slot don\'t affect sort', () => {
            inner_test('this_month this_week mercredi vendredi', 'this_month this_week jeudi', -1)
        })
    })
})

describe('slotEqual', () => {
    it('equal one level', () => {
        const result = isSlotEqual('this_week', 'this_week');
        expect(result).toEqual(true);
    })
    it('not equal one level', () => {
        const result = isSlotEqual('this_week', 'next_week');
        expect(result).toEqual(false);
    })
    it('equal two level', () => {
        const result = isSlotEqual('this_week lundi', 'this_week lundi');
        expect(result).toEqual(true);
    })
    it('not equal tow level', () => {
        const result = isSlotEqual('this_week lundi', 'this_week mardi');
        expect(result).toEqual(false);
    })
    it('other empty', () => {
        const result = isSlotEqual('this_week lundi', 'this_week');
        expect(result).toEqual(false);
    })
    it('this empty', () => {
        const result = isSlotEqual('this_week', 'this_week lundi');
        expect(result).toEqual(false);
    })    
    it("every (don't check  length)", () => {
        const result = isSlotEqual('this_month every 2 this_week jeudi', 'this_month this_week jeudi');
        expect(result).toEqual(true);
    })
})

describe('équivalence today/weekday (dayEquivalence) — isSlotEqualOrInclude', () => {
    const EQ = { today: 'mercredi', tomorrow: 'jeudi' };
    const WD = (d) => `this_month this_week ${d}`;

    test.each([
        ['today dans mercredi',              'today',                      WD('mercredi'), true],
        ['mercredi dans today (symétrie D9)', 'mercredi',                  'today',        true],
        ['tomorrow dans jeudi',              'tomorrow',                   WD('jeudi'),    true],
        ['today matin dans mercredi (D3)',   'today matin',                WD('mercredi'), true],
        ['today pas dans mercredi matin',    'today',                      WD('mercredi matin'), false],
        ['every 1 this_week mercredi dans today (D4)', 'every 1 this_week mercredi', 'today', true],
        ['multi today + vendredi dans mercredi', 'today vendredi',         WD('mercredi'), true],
        ['today pas dans jeudi',             'today',                      WD('jeudi'),    false],
        ['next_week mercredi pas dans today', 'next_week mercredi',        'today',        false],
        ['today dans this_week (inchangé)',  'today',                      'this_month this_week', true],
    ])('%s', (_, slotExpr, other, expected) => {
        expect(isSlotEqualOrInclude(slotExpr, other, false, EQ)).toBe(expected);
    });

    test.each([
        ['sans table', undefined],
        ['table vide (week-end, dates incohérentes)', {}],
    ])('%s : today et mercredi restent distincts (non-régression)', (_, eq) => {
        expect(isSlotEqualOrInclude('today', WD('mercredi'), false, eq)).toBe(false);
        expect(isSlotEqualOrInclude('mercredi', 'today', false, eq)).toBe(false);
    });
});

describe('équivalence today/weekday (dayEquivalence) — isSlotEqual', () => {
    const EQ = { today: 'mercredi', tomorrow: 'jeudi' };

    test('today égal à mercredi avec la table', () => {
        expect(isSlotEqual('today', 'this_month this_week mercredi', false, EQ)).toBe(true);
    });

    test('today matin n\'est pas égal à mercredi (profondeurs différentes)', () => {
        expect(isSlotEqual('today matin', 'this_month this_week mercredi', false, EQ)).toBe(false);
    });

    test('sans table : today et mercredi distincts', () => {
        expect(isSlotEqual('today', 'this_month this_week mercredi')).toBe(false);
    });
});

describe('isSlotNested', () => {
    test.each([
        ['égaux', 'this_month this_week mardi', 'this_month this_week mardi', true],
        ['le premier est dans le second', 'this_month this_week mardi', 'this_month this_week', true],
        ['le second est dans le premier', 'this_month this_week', 'this_month this_week mardi', true],
        ['sous-niveau heure', 'this_month this_week mardi matin', 'this_month this_week mardi', true],
        ['frères (même parent)', 'this_month this_week lundi', 'this_month this_week mardi', false],
        ['semaines différentes', 'this_month this_week mardi', 'this_month next_week mardi', false],
        ['familles de jour distinctes (today ≠ jeudi)', 'this_month this_week jeudi', 'today', false],
        ['complétion d\'un slot incomplet', 'mardi', 'this_month this_week', true],
    ])('%s', (_, slotExpr, other, expected) => {
        expect(isSlotNested(slotExpr, other)).toBe(expected);
    });

    test('fusion today : today et mercredi liés avec la table, pas sans', () => {
        const EQ = { today: 'mercredi', tomorrow: 'jeudi' };
        expect(isSlotNested('today', 'this_month this_week mercredi', EQ)).toBe(true);
        expect(isSlotNested('this_month this_week mercredi matin', 'today', EQ)).toBe(true);
        expect(isSlotNested('today', 'this_month this_week mercredi')).toBe(false);
    });
});

describe('tâche imprécise — icône', () => {
    it('une tâche affectée à this_month sans semaine est imprécise dans le slot this_month', () => {
        const taskSlotExpr = 'this_month';
        const slotPath = 'this_month';
        expect(slotHasImpreciseIcon(slotPath, 1)).toBe(true);
        expect(isSlotEqual(taskSlotExpr, slotPath)).toBe(true);
    })
    it('une tâche affectée à this_month this_week n\'est pas imprécise dans this_month', () => {
        const taskSlotExpr = 'this_month this_week';
        const slotPath = 'this_month';
        expect(isSlotEqual(taskSlotExpr, slotPath)).toBe(false);
    })
    it('une tâche affectée à this_month this_week est imprécise dans le slot this_week', () => {
        const taskSlotExpr = 'this_month this_week';
        const slotPath = 'this_month this_week';
        expect(slotHasImpreciseIcon(slotPath, 2)).toBe(true);
        expect(isSlotEqual(taskSlotExpr, slotPath)).toBe(true);
    })
    it('une tâche affectée à this_month next_week n\'a pas d\'icône (hors branche this_week)', () => {
        const slotPath = 'this_month next_week';
        expect(slotHasImpreciseIcon(slotPath, 2)).toBe(false);
    })
})


describe('slotExprAdd', () => {
    test('nominal', () => {
        const givenSource = 'this_month'
        const givenToAdd = 'this_month this_week'
        const expected = "this_month this_week"
        const result = slotExprAdd(givenSource, givenToAdd)
        expect(result).toEqual(expected)
    });

    test('empty', () => {
        const givenSource = ''
        const givenToAdd = 'this_month this_week'
        const expected = "this_month this_week"
        const result = slotExprAdd(givenSource, givenToAdd)
        expect(result).toEqual(expected)
    });

    test('completion needed', () => {
        const givenSource = 'mardi'
        const givenToAdd = 'this_month this_week jeudi'
        const expected = "this_month this_week mardi jeudi"
        const result = slotExprAdd(givenSource, givenToAdd)
        expect(result).toEqual(expected)
    });
});

  

describe('slotExprRemoveContaining — affiner remplace, à l\'enregistrement (cf. docs/slot-model-spec.md, règle 6)', () => {
    test.each([
        ['this_week | this_week vendredi', 'this_month this_week vendredi'],
        ['this_week vendredi | this_week', 'this_month this_week vendredi'],
        ['this_week | this_week lundi | this_week mardi', 'this_month this_week lundi this_month this_week mardi'],
        ['this_week | this_week lundi mardi', 'this_month this_week lundi mardi'],
        ['this_week | this_week mardi | this_week mardi aprem', 'this_month this_week mardi aprem'],
        ['this_week mardi | this_week mardi', 'this_month this_week mardi'],
    ])('%s → %s', (given, expected) => {
        expect(slotExprRemoveContaining(given)).toBe(expected);
    });

    test.each([
        'this_week lundi | next_week mardi',
        'this_week lundi mardi',
        'mardi',
        'this_week | disable this_week mardi',
        '',
        'xx yy',
    ])('rien à retirer, désactivé ou illisible : texte saisi inchangé (%s)', (given) => {
        expect(slotExprRemoveContaining(given)).toBe(given);
    });

    test('expression absente : inchangée', () => {
        expect(slotExprRemoveContaining(undefined)).toBeUndefined();
    });
});

describe('slotPathComplete — chemin localisé (complété par ses parents)', () => {
    test.each([
        ['today', 'this_month this_week today'],
        ['tomorrow', 'this_month this_week tomorrow'],
        ['this_week mercredi', 'this_month this_week mercredi'],
        ['next_week', 'this_month next_week'],
        ['this_month this_week', 'this_month this_week'],
        ['this_month this_week mercredi matin', 'this_month this_week mercredi matin'],
    ])('%s → %s', (path, expected) => {
        expect(slotPathComplete(path)).toBe(expected);
    });
});
