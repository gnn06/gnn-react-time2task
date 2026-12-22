import { _branchAlias, _getBranchPreviousOrShift, getBranchWeight } from "./slot-branch";
import { branchCompare, branchShift } from "./slot-branch++";

/**
 * Au début ou non      START 
 * Shift ou non         SHIFT 
 * Répétition ou non    REPEAT 
 * Nb alias             NB_ALIAS_<_REPEAT 
 * Generic              GENERIC 
 * Multi                MULTI 
 * Level demandé        LEVEL 
 * 
 * GENERIC 
 * NOT GENERIC, NOT START, NOT SHIFT 
 * NOT GENERIC, NOT START, SHIFT 
 * NOT GENERIC, START, NOT REPEAT 
 * NOT GENERIC, START, REPEAT, NB_ALIAS_INF 
 * NOT GENERIC, START, REPEAT, NOT NB_ALIAS_INF  
 */

describe('slotShift', () => {
    describe('no shift, no repetition', () => {
        test('nominal', () => {
            const given = { type: 'branch', value: [ 'next_week' ] };
            const result = branchShift(given, 'week');
            const expected = { type: 'branch', value: [ 'this_week' ] };
            expect(result).toEqual(expected)
        });
        
        test('last', () => {
            const given = { type: 'branch', value: [ 'following_week' ] };
            const result = branchShift(given, 'week');
            const expected = { type: 'branch', value: [ 'next_week' ] };
            expect(result).toEqual(expected)
        });
        
        test('this_week sans répétition → this_week - 1 (période précédente)', () => {
            const given = { type: 'branch', value: [ 'this_week' ] };
            const result = branchShift(given, 'week');
            const expected = { type: 'branch', value: [ 'this_week' ], shift: -1 };
            expect(result).toEqual(expected)
        });
        
        test('different level', () => {
            const given = { type: 'branch', value: [ 'mardi' ] };
            const result = branchShift(given, 'week');
            const expected = { type: 'branch', value: [ 'mardi' ] };
            expect(result).toEqual(expected)
        });
        
        test('sub branch', () => {
            const given = { type: 'branch', value: [ 'this_month', 'next_week' ] };
            const result = branchShift(given, 'week');
            const expected = { type: 'branch', value: [ 'this_month', 'this_week' ] };
            expect(result).toEqual(expected)
        });

        test('multi', () => {
            const result = branchShift(
                {type:'multi',value:[{ type: 'branch', value: [ 'next_week', 'mardi'    ] }, 
                                     { type: 'branch', value: [ 'next_week', 'mercredi' ] }]}
                , 'week')
            expect(result).toEqual(
                {type:'multi',value:[
                    { type: 'branch', value: [ 'this_week', 'mardi'    ] }, 
                    { type: 'branch', value: [ 'this_week', 'mercredi' ] }]})
        });
    
        test('string', () => {
            const result = branchShift('next_week', 'week')
            expect(result).toEqual('this_week')
        })
    });

    describe('shift', () => {
        test('shift 2', () => {
            expect(
                branchShift(
                    { type: 'branch', value: [ 'this_week' ], shift: 2 }
                , 'week')
            ).toEqual(
                { type: 'branch', value: [ 'this_week' ], shift: 1 }
            )
        });

        test('shift 6', () => {
            expect(
                branchShift(
                    { type: 'branch', value: [ 'this_week' ], shift: 6 }
                , 'week')
            ).toEqual(
                { type: 'branch', value: [ 'this_week' ], shift: 5 }
            )
        });

        test('no shift because on start', () => {
            expect(
                branchShift(
                    { type: 'branch', value: [ 'this_week' ], shift: 0 }
                    , 'week')
            ).toEqual(
                { type: 'branch', value: [ 'this_week' ], shift: 0 }
            )
        });

        test('shift on sub level', () => {
            const given = { type: 'branch', value: [ 'this_month', { type: 'branch', value: [ 'this_week' ], shift: 2 } ] };
            const result = branchShift(given, 'week');
            const expected = { type: 'branch', value: [ 'this_month', { type: 'branch', value: [ 'this_week' ], shift: 1 } ] };
            expect(result).toEqual(expected)
        })    

        test('no shift because month', () => {
            const given = { type: 'branch', value: [ 'next_month' ], shift: 1 };
            const result = branchShift(given, 'week');
            const expected = { type: 'branch', value: [ 'next_month' ], shift: 1 };
            expect(result).toEqual(expected)
        });
    });
    
    describe('repetition', () => {
        test('no restart', () => {
            const result = branchShift(
                { type: 'branch', value: [ 'next_week' ], repetition: 2 }
                , 'week')
            expect(result).toEqual(
                { type: 'branch', value: [ 'this_week' ], repetition: 2 }
            )
        })

        test('restart', () => {
            const result = branchShift(
                { type: 'branch', value: [ 'this_week' ], repetition: 2 }
                , 'week')
            expect(result).toEqual(
                { type: 'branch', value: [ 'next_week' ], repetition: 2 }
            )
        })      

        test('restart with shift', () => {
            const given = { type: 'branch', value: [ 'this_week' ], repetition: 6 };
            const result = branchShift(given, 'week');
            const expected = { type: 'branch', value: [ 'this_week' ], shift: 5, repetition: 6 };
            expect(result).toEqual(expected)
        });

        test('no restart with shift and repetition', () => {
            const given = { type: 'branch', value: [ 'this_week' ], repetition: 6, shift: 5 };
            const result = branchShift(given, 'week');
            const expected = { type: 'branch', value: [ 'this_week' ], repetition: 6, shift: 4 };
            expect(result).toEqual(expected)
        });

        describe('shift month', () => {
            test('no shift month', () => {
                const given = { type: 'branch', value: [ 'next_month', 'next_week' ] };
                const result = branchShift(given, 'month');
                const expected = { type: 'branch', value: [ 'this_month', 'next_week' ] };
                expect(result).toEqual(expected)
            });

            test('shift month : this_month → this_month - 1 (période précédente)', () => {
                const given = { type: 'branch', value: [ 'this_month' ] };
                const result = branchShift(given, 'month');
                const expected = { type: 'branch', value: [ 'this_month' ], shift: -1 };
                expect(result).toEqual(expected)
            });
            
            test('shift month, restart', () => {
                const given = { type: 'branch', value: [ 'this_month' ], repetition: 2 };
                const result = branchShift(given, 'month');
                const expected = { type: 'branch', value: [ 'this_month' ], shift: 1, repetition: 2 };
                expect(result).toEqual(expected)
            });
        });

        test('repetition of 1', () => {
            const given = { type: 'branch', value: [ 'this_week' ], repetition: 1 };
            const result = branchShift(given, 'week');
            const expected = { type: 'branch', value: [ 'this_week' ], repetition: 1 };
            expect(result).toEqual(expected)
        })
    });

    describe('shift and repetition', () => {
        test('shift with every 2', () => {
            const result = branchShift(
                { type: 'branch', value: [ 'this_week' ], shift: 0, repetition: 2 }
                , 'week'
            )
            expect(result).toEqual(
                { type: 'branch', value: [ 'this_week' ], shift: 1, repetition: 2 }
            )
        });

        test('shift restart with every 6', () => {
            const result = branchShift(
                { type: 'branch', value: [ 'this_week' ], shift: 0, repetition: 6 }
                , 'week'
            )
            expect(result).toEqual(
                { type: 'branch', value: [ 'this_week' ], shift: 5, repetition: 6 }
            )
        });
    });

    test('subbranch', () => {
        const result = branchShift(
            { type: 'branch', flags: ['chaque'], value: [ 'this_month', 'this_week', 'lundi', 'aprem' ] }
            , 'week'
        )
        expect(result).toEqual(
            { type: 'branch', flags: ['chaque'], value: [ 'this_month', 'this_week', 'lundi', 'aprem' ] }
        )
    });
});

test('multi', () => {
    const given = {
        "type": "multi",
        "value": [ { "type": "branch",
                     "value": [ "next_week", "mercredi" ]
                   },
                   { "type": "branch",
                     "value": [ "following_week", "mardi" ]
                   }
        ]
    };
    const result = branchShift(given, 'week');
    const expected = {
        "type": "multi",
        "value": [
            {
                "type": "branch",
                "value": [ "this_week", "mercredi" ]
            },
            {
                "type": "branch",
                "value": [ "next_week", "mardi" ]
            }
        ]
    };
    expect(result).toEqual(expected)
});

describe('getWeight', () => {
    test('nominal', () => {
        const result = getBranchWeight({ type: 'branch', value: ['this_week'] })
        expect(result).toEqual(2)
    });

    test('shift', () => {
        const result = getBranchWeight({ type: 'branch', value: ['this_week'], shift: 1 })
        expect(result).toEqual(3)
    })
});

test('compare shift other', () => {
    const result = branchCompare({ type: 'branch', value: [ 'this_week' ] }, { type: 'branch', value: [ 'this_week' ], shift: 1 })
    expect(result).toEqual(-1)
});

describe('slotCompare with shift and compplete', () => {
    test('compare shift this with complete this', () => {
        const result = branchCompare({ type: 'branch', value: [ 'this_week' ], shift: 1 }, { type: 'branch', value: [ 'this_month', 'this_week' ] })
        expect(result).toEqual(1)
    });
    
    test('compare shift this with complete other', () => {
        const result = branchCompare({ type: 'branch', value: [ 'this_month', 'this_week' ] },{ type: 'branch', value: [ 'this_week' ], shift: 1 })
        expect(result).toEqual(-1)
    });
});

describe('slotAlias', () => {
    test('should trransform this + 1 into next', () => {
        // Also test keeping subbranch
        const given    = { value: ['this_week', 'mardi'], shift: 1, repetition: 2 }
        const expected = { value: ['next_week', 'mardi'], repetition: 2 }
        const result = _branchAlias(given)
        expect(result).toEqual(expected)
    });

    test('shoud transform "this + 2" into following', () => {
        const given    = { value: ['this_week'], shift: 2 }
        const expected = { value: ['following_week'] }
        const result = _branchAlias(given)
        expect(result).toEqual(expected)
    });

    test('shoud transform "next+1" into following', () => {
        const given    = { value: ['next_week'], shift: 1 }
        const expected = { value: ['following_week'] }
        const result = _branchAlias(given)
        expect(result).toEqual(expected)
    });

    test('should not transform because no shift', () => {
        const given    = { value: ['this_week', 'mardi'] }
        const expected = { value: ['this_week', 'mardi'] }
        const result = _branchAlias(given)
        expect(result).toEqual(expected)
    });
    
    // Au-delà du dernier nom (following_week, tomorrow, next_month) : décalage ramené sur ce dernier nom, forme
    // unique d'un même créneau (today + 2 = tomorrow + 1), celle que produit la navigation.
    test('this_week + 3 → following_week + 1 (compléments conservés)', () => {
        const given    = { value: ['this_week', 'mardi'], shift: 3 }
        const expected = { value: ['following_week', 'mardi'], shift: 1 }
        const result = _branchAlias(given)
        expect(result).toEqual(expected)
    });

    test.each([
        [{ value: ['today'], shift: 2 },            { value: ['tomorrow'], shift: 1 }],
        [{ value: ['today'], shift: 5 },            { value: ['tomorrow'], shift: 4 }],
        [{ value: ['tomorrow'], shift: 1 },         { value: ['tomorrow'], shift: 1 }],
        [{ value: ['next_week'], shift: 2 },        { value: ['following_week'], shift: 1 }],
        [{ value: ['following_week'], shift: 1 },   { value: ['following_week'], shift: 1 }],
        [{ value: ['this_month'], shift: 1 },       { value: ['next_month'] }],
        [{ value: ['this_month'], shift: 2 },       { value: ['next_month'], shift: 1 }],
        [{ value: ['next_month'], shift: 1 },       { value: ['next_month'], shift: 1 }],
        [{ value: ['today', 'matin'], shift: 3, repetition: 2 }, { value: ['tomorrow', 'matin'], shift: 2, repetition: 2 }],
    ])('forme unique : %j → %j', (given, expected) => {
        expect(_branchAlias(given)).toEqual(expected)
    });

    test.each([
        [{ value: ['today'], shift: 0 }],
        [{ value: ['mardi'], shift: 2 }],
    ])('inchangé : %j', (given) => {
        expect(_branchAlias(given)).toEqual(given)
    });
});

describe('_getBranchPreviousOrShift', () => {
    test('should create shift when repeat and retrieve null', () => {
        const result = _getBranchPreviousOrShift({ type: 'branch', value: ['this_week', 'mardi'], repetition: 3 })
        expect(result).toEqual({ type: 'branch', value: ['this_week', 'mardi'], repetition: 3, shift: 2 })
        
    });

    test('should keep when no repeat', () => {
        const result = _getBranchPreviousOrShift({ type: 'branch', value: ['this_week', 'mardi'] })
        expect(result).toEqual({ type: 'branch', value: ['this_week', 'mardi'] })
    });

    test('previousSlot', () => {
        const result = _getBranchPreviousOrShift({ type: 'branch', value: ['next_week', 'mardi'] })
        expect(result).toEqual({ type: 'branch', value: ['this_week', 'mardi'] })
    });

    test('restart without shift', () => {
        const result = _getBranchPreviousOrShift({ type: 'branch', value: ['this_week', 'mardi'], repetition: 2 })
        expect(result).toEqual({ type: 'branch', value: ['next_week', 'mardi'], repetition: 2 })
    })

    test('branch with shift', () => {
        const result = _getBranchPreviousOrShift({ type: 'branch', value: ['this_week', 'mardi'], shift: 2 })
        expect(result).toEqual({ type: 'branch', value: ['this_week', 'mardi'], shift: 1 })
    })

    test('shift = 1 → décalage retiré, pas de shift 0 (même forme que l\'expression enregistrée, roulement de plusieurs crans)', () => {
        expect(_getBranchPreviousOrShift({ type: 'branch', value: ['tomorrow'], shift: 1 })).toEqual({ type: 'branch', value: ['tomorrow'] })
        expect(_getBranchPreviousOrShift({ type: 'branch', value: ['today'], shift: 1, repetition: 2 })).toEqual({ type: 'branch', value: ['today'], repetition: 2 })
    })

    test('shift =  0 no repetition', () => {
        const result = _getBranchPreviousOrShift({ type: 'branch', value: ['this_week', 'mardi'], shift: 0 })
        expect(result).toEqual({ type: 'branch', value: ['this_week', 'mardi'], shift: 0 })
    })

    test('shift =  0 with repetition', () => {
        const result = _getBranchPreviousOrShift({ type: 'branch', value: ['this_week', 'mardi'], shift: 0 , repetition: 4})
        expect(result).toEqual({ type: 'branch', value: ['this_week', 'mardi'], shift: 3, repetition: 4 })
    })
    test('repetition = 1', () => {
        const result = _getBranchPreviousOrShift({ type: 'branch', value: ['this_week'] , repetition: 1})
        expect(result).toEqual({ type: 'branch', value: ['this_week'], repetition: 1 })
    })
});

describe('branchShift — niveau jour (family-aware)', () => {
    // Ancres relatifPresent : roulent
    test('tomorrow → today', () => {
        expect(branchShift('tomorrow', 'day')).toBe('today')
    })
    test('today → today - 1 (la veille) ; today - 1 → today - 1 (plancher)', () => {
        expect(branchShift('today', 'day')).toEqual({ type: 'branch', value: ['today'], shift: -1 })
        const yesterday = { type: 'branch', value: ['today'], shift: -1 }
        expect(branchShift(yesterday, 'day')).toEqual(yesterday)
    })
    // Ancre avec répétition à la borne : redémarre sur sa propre famille (today),
    // ne doit jamais basculer vers le complement 'lundi' (getSlotIdFirstLevel(3)
    // préfère les compléments, à ne pas utiliser ici).
    test('every 2 today → redémarre sur today avec shift (pas lundi)', () => {
        const branch = { type: 'branch', value: ['today'], repetition: 2 }
        expect(branchShift(branch, 'day')).toEqual({ type: 'branch', value: ['today'], repetition: 2, shift: 1 })
    })
    // Analyse de variantes : 'tomorrow' est à l'index 1 (pas 0) dans la séquence
    // des ancres jour — il ne passe jamais par le chemin getSlotIdPrevious===null
    // corrigé ci-dessus, donc pas de bug équivalent à vérifier ici, seulement à confirmer.
    test('every 2 tomorrow → today (pas de bug équivalent, index 1 ≠ 0)', () => {
        const branch = { type: 'branch', value: ['tomorrow'], repetition: 2 }
        expect(branchShift(branch, 'day')).toEqual({ type: 'branch', value: ['today'], repetition: 2 })
    })
    // Cycle complet : une fois retombé sur 'today' (index 0), le shift suivant
    // doit repasser par le chemin corrigé, pas régresser vers 'lundi'.
    test('every 2 tomorrow, deux shifts → today shift 1 (pas lundi)', () => {
        const branch = { type: 'branch', value: ['tomorrow'], repetition: 2 }
        const afterOne = branchShift(branch, 'day')
        const afterTwo = branchShift(afterOne, 'day')
        expect(afterTwo).toEqual({ type: 'branch', value: ['today'], repetition: 2, shift: 1 })
    })
    // Compléments relatifParent : restent fixes
    test('mardi → mardi (relatifParent inchangé)', () => {
        expect(branchShift('mardi', 'day')).toBe('mardi')
    })
    test('lundi → lundi (relatifParent inchangé)', () => {
        expect(branchShift('lundi', 'day')).toBe('lundi')
    })
    // Branche avec weekday en queue : queue inchangée
    test('this_week mardi → inchangé', () => {
        const branch = { type: 'branch', value: ['this_week', 'mardi'] }
        expect(branchShift(branch, 'day')).toEqual({ type: 'branch', value: ['this_week', 'mardi'] })
    })
    // Branche avec tomorrow localisé en queue : tomorrow → today
    test('this_week tomorrow → this_week today', () => {
        const branch = { type: 'branch', value: ['this_week', 'tomorrow'] }
        expect(branchShift(branch, 'day')).toEqual({ type: 'branch', value: ['this_week', 'today'] })
    })
    // Branch avec weekday seul en tête (forme legacy non-localisée)
    test('branch {mardi} → inchangé', () => {
        expect(branchShift({ type: 'branch', value: ['mardi'] }, 'day'))
            .toEqual({ type: 'branch', value: ['mardi'] })
    })
    // Multi de branches weekday (ex : this_month this_week mardi jeudi)
    test('multi {mardi}{jeudi} → inchangé', () => {
        const multi = { type: 'multi', value: [
            { type: 'branch', value: ['mardi'] },
            { type: 'branch', value: ['jeudi'] },
        ]}
        expect(branchShift({ type: 'branch', value: ['this_month', 'this_week', multi] }, 'day'))
            .toEqual({ type: 'branch', value: ['this_month', 'this_week', multi] })
    })
    // Non-régression week/month : comportement inchangé
    test('non-régression : next_week avec level week', () => {
        expect(branchShift('next_week', 'week')).toBe('this_week')
    })
    test('non-régression : next_month avec level month', () => {
        expect(branchShift('next_month', 'month')).toBe('this_month')
    })
});
