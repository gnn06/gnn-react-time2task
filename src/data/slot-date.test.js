import { beforeEach, describe, expect, vi } from 'vitest'

import { getDate, getDateString, getDefaultDates, getISODate, getSnapDateToSave, getSnapSlotId, shiftDate, getShiftCountProposal, getPeriodGap, normalizePeriodDate, getShiftCountForTarget, getTargetDateForCount, parseShiftCount, getCurrentWeekdayId, getFusionWeekday, formatDisplayDate, getDisplayDate, isDateShownInTitle } from "./slot-date";

describe('getDate', () => {
    beforeEach(() => {
        // tell vitest we use mocked time
        vi.useFakeTimers()
        const date = new Date(2025, 0, 3, 13, 35, 45)
        vi.setSystemTime(date)
      })
      afterEach(() => {
        // restoring date after each test run
        vi.useRealTimers()
      })
    test('snapDate don\'t , no shift', () => {
        const givenSlot     = {id:'this_week'}
        const givenSnapDate = []
        const expectedDate  = "2024-12-30"
        const result = getDate(givenSlot, givenSnapDate)
        expect(result).toEqual(expectedDate)
    })
    
    test('snapDate exist, no shift', () => {
        const givenSlot     = {id:'this_week'}
        const givenSnapDate = [{slotid: 'this_week',date: "2024-12-07"}]
        const expectedDate  = "2024-12-07"
        const result = getDate(givenSlot, givenSnapDate)
        expect(result).toEqual(expectedDate)
    });
    
    test('snapDate don\'t exist => default + shift', () => {
        const givenSlot     = {id:'next_week'}
        const givenSnapDate = []
        const expectedDate  = "2025-01-06"
        const result = getDate(givenSlot, givenSnapDate)
        expect(result).toEqual(expectedDate)
    })
    
    test('snapDate exist => shift', () => {
        const givenSlot     = {id:'next_week'}
        const givenSnapDate = [{slotid: 'this_week',date: "2024-12-07"}]
        const expectedDate  = "2024-12-14"
        const result = getDate(givenSlot, givenSnapDate)
        expect(result).toEqual(expectedDate)
    })
    test('following_week', () => {
        const givenSlot     = { id: "following_week" }
        const givenSnapDate = [{ slotid: "this_week", date: "2025-01-06" }]
        const expectedDate  = "2025-01-20"
        const result = getDate(givenSlot, givenSnapDate)
        expect(result).toEqual(expectedDate)
    });
    test('following_week + 1', () => {
        const givenSlot     = { id: "following_week + 1" }
        const givenSnapDate = [{ slotid: "this_week", date: "2025-01-06" }]
        const expectedDate  = "2025-01-27"
        const result = getDate(givenSlot, givenSnapDate)
        expect(result).toEqual(expectedDate)
    });
    test('snapDate exist, no shift, month', () => {
        const givenSlot     = {id:'this_month'}
        const givenSnapDate = [{slotid: 'this_month',date: "2024-01-01"}]
        const expectedDate  = "2024-01"
        const result = getDate(givenSlot, givenSnapDate)
        expect(result).toEqual(expectedDate)
    });
    test('this_month + 1', () => {
        const givenSlot     = {id:'this_month + 1'}
        const givenSnapDate = [{slotid: 'this_month',date: "2024-01-01"}]
        const expectedDate  = "2024-02"
        const result = getDate(givenSlot, givenSnapDate)
        expect(result).toEqual(expectedDate)
    });
    test('next_month + 1', () => {
        const givenSlot     = {id:'next_month + 1'}
        const givenSnapDate = [{slotid: 'this_month',date: "2024-01-01"}]
        const expectedDate  = "2024-03"
        const result = getDate(givenSlot, givenSnapDate)
        expect(result).toEqual(expectedDate)
    });
    test('snapDate exist, shift, month', () => {
        const givenSlot     = {id:'next_month'}
        const givenSnapDate = [{slotid: 'this_month',date: "2024-01-01"}]
        const expectedDate  = "2024-02"
        const result = getDate(givenSlot, givenSnapDate)
        expect(result).toEqual(expectedDate)
    })    
    
    
    // TODO vérifier les autres level month, day

    describe('C2a — niveau 3 (today/tomorrow/weekdays)', () => {
        const snapDates = [
            { slotid: 'this_month', date: '2025-01' },
            { slotid: 'this_week',  date: '2024-12-30' },
            { slotid: 'today',      date: '2025-01-03' },
        ]

        test('today → snapDate.date', () => {
            expect(getDate({ id: 'today' }, snapDates)).toBe('2025-01-03')
        })

        test('tomorrow → snapDate + 1 jour', () => {
            expect(getDate({ id: 'tomorrow' }, snapDates)).toBe('2025-01-04')
        })

        test('today sans snapDate jour → date courante par défaut', () => {
            expect(getDate({ id: 'today' }, [])).toBe('2025-01-03')
        })

        test('lundi → lundi de la semaine courante (décalage 0)', () => {
            expect(getDate({ id: 'lundi' }, snapDates)).toBe('2024-12-30')
        })

        test('mardi → mardi de la semaine courante (décalage 1)', () => {
            expect(getDate({ id: 'mardi' }, snapDates)).toBe('2024-12-31')
        })

        test('vendredi → vendredi de la semaine courante (décalage 4)', () => {
            expect(getDate({ id: 'vendredi' }, snapDates)).toBe('2025-01-03')
        })

        test('lundi sans snapDate semaine → défaut ISO semaine', () => {
            expect(getDate({ id: 'lundi' }, [])).toBe('2024-12-30')
        })
    })

    describe('jour d\'une autre semaine — la date suit la semaine du chemin, pas seulement l\'id', () => {
        // this_week = 2024-12-30 ; next_week = 2025-01-06 ; following_week = 2025-01-13 ; following_week + 1 = 2025-01-20
        const snapDates = [
            { slotid: 'this_month', date: '2025-01' },
            { slotid: 'this_week',  date: '2024-12-30' },
            { slotid: 'today',      date: '2025-01-03' },
        ]

        test.each([
            ['lundi de next_week',               'lundi',    'this_month next_week lundi',               '2025-01-06'],
            ['mardi de next_week',               'mardi',    'this_month next_week mardi',               '2025-01-07'],
            ['vendredi de following_week',       'vendredi', 'this_month following_week vendredi',       '2025-01-17'],
            ['lundi de following_week + 1',      'lundi',    'this_month following_week + 1 lundi',      '2025-01-20'],
            ['mercredi de following_week + 1',   'mercredi', 'this_month following_week + 1 mercredi',   '2025-01-22'],
            ['mardi de this_week (chemin complet)', 'mardi', 'this_month this_week mardi',               '2024-12-31'],
        ])('%s', (_, id, path, expected) => {
            expect(getDate({ id, path }, snapDates)).toBe(expected)
        })

        test('sans snapDate de semaine : semaine par défaut + décalage de la semaine du chemin', () => {
            expect(getDate({ id: 'mardi', path: 'this_month next_week mardi' }, [])).toBe('2025-01-07')
        })

        test('chemin sans semaine : retombe sur la semaine courante (comportement par id)', () => {
            expect(getDate({ id: 'mardi', path: 'mardi' }, snapDates)).toBe('2024-12-31')
        })

        test('sans chemin : comportement inchangé (semaine courante)', () => {
            expect(getDate({ id: 'mardi' }, snapDates)).toBe('2024-12-31')
        })

        test('les ancres today/tomorrow ne dépendent pas de la semaine du chemin', () => {
            expect(getDate({ id: 'today',    path: 'today' }, snapDates)).toBe('2025-01-03')
            expect(getDate({ id: 'tomorrow', path: 'this_month next_week tomorrow' }, snapDates)).toBe('2025-01-04')
        })

        test('slot semaine ou mois avec chemin : inchangé', () => {
            expect(getDate({ id: 'next_week',  path: 'this_month next_week' }, snapDates)).toBe('2025-01-06')
            expect(getDate({ id: 'next_month', path: 'next_month' }, snapDates)).toBe('2025-02')
        })

        test('niveau heure : aucune date', () => {
            expect(getDate({ id: 'matin', path: 'this_month next_week mardi matin' }, snapDates)).toBe('')
            expect(getDate({ id: 'aprem', path: 'today aprem' }, snapDates)).toBe('')
        })
    })
});

test('getISODate', () => {
    const result = getISODate(new Date("2024-12-25T02:15:45Z"))
    expect(result).toEqual("2024-12-25")
});

describe('getCurrentWeekdayId — jour du today STOCKÉ (snapDates), pas l\'horloge', () => {
    // this_week = lundi 2023-12-18
    const week = { slotid: 'this_week', date: '2023-12-18' };
    test('today mercredi (2023-12-20) → mercredi', () => {
        expect(getCurrentWeekdayId([week, { slotid: 'today', date: '2023-12-20' }])).toBe('mercredi');
    });
    test('today lundi (= début de semaine) → lundi', () => {
        expect(getCurrentWeekdayId([week, { slotid: 'today', date: '2023-12-18' }])).toBe('lundi');
    });
    test('today vendredi (2023-12-22) → vendredi', () => {
        expect(getCurrentWeekdayId([week, { slotid: 'today', date: '2023-12-22' }])).toBe('vendredi');
    });
    test('today samedi (2023-12-23) → samedi (hors weekday → overflow côté vue)', () => {
        expect(getCurrentWeekdayId([week, { slotid: 'today', date: '2023-12-23' }])).toBe('samedi');
    });
    test('today hors de la semaine (semaine suivante) → null', () => {
        expect(getCurrentWeekdayId([week, { slotid: 'today', date: '2023-12-25' }])).toBe(null);
    });
    test('indépendant de l\'horloge : today stocké mercredi même si système = mardi', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2023-12-19')); // mardi système
        expect(getCurrentWeekdayId([week, { slotid: 'today', date: '2023-12-20' }])).toBe('mercredi');
        vi.useRealTimers();
    });
});

describe('getDefaultDate', () => {
    beforeEach(() => {
        // tell vitest we use mocked time
        vi.useFakeTimers()
        const date = new Date(2025, 0, 3, 13, 35, 45)
        vi.setSystemTime(date)
      })
      afterEach(() => {
        // restoring date after each test run
        vi.useRealTimers()
      })
    test('nominal — C2a : contient now month, this_week et today', () => {
        const result = getDefaultDates()
        const expected = [
            { slotid:"this_month", date: "2025-01" },
            { slotid:"this_week",  date: "2024-12-30" },
            { slotid:"today",      date: "2025-01-03" },
        ]
        expect(result).toEqual(expected)
    });
});

describe('getDefaultDates — VITE_FAKE_NOW', () => {
    beforeEach(() => { vi.stubEnv('VITE_FAKE_NOW', '2025-01-03') })
    afterEach(() => { vi.unstubAllEnvs() })

    test('respecte VITE_FAKE_NOW (vendredi 2025-01-03)', () => {
        const result = getDefaultDates()
        expect(result).toEqual([
            { slotid: 'this_month', date: '2025-01' },
            { slotid: 'this_week',  date: '2024-12-30' },
            { slotid: 'today',      date: '2025-01-03' },
        ])
    })
})

describe('getDateString', () => {
    test('week', () => {
        const result = getDateString(new Date("2024-01-01"), 2)
        expect(result).toEqual("2024-01-01")
    });

    test('month', () => {
        const result = getDateString(new Date("2024-01-01"), 1)
        expect(result).toEqual("2024-01")
    })

    test('day — E1b', () => {
        const result = getDateString(new Date("2024-01-15"), 3)
        expect(result).toEqual("2024-01-15")
    })
});

describe('getSnapSlotId — E1a', () => {
    test('month → this_month', () => {
        expect(getSnapSlotId('month')).toBe('this_month')
    })
    test('week → this_week', () => {
        expect(getSnapSlotId('week')).toBe('this_week')
    })
    test('day → today', () => {
        expect(getSnapSlotId('day')).toBe('today')
    })
});

describe('getSnapDateToSave — snapDate vide (pas de snap en BDD)', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        vi.setSystemTime(new Date(2025, 0, 3, 13, 35, 45))
    })
    afterEach(() => { vi.useRealTimers() })

    test('day, snapDate="" → date du jour par défaut (ne plante pas)', () => {
        expect(getSnapDateToSave('day', '')).toBe('2025-01-03')
    })
    test('week, snapDate="" → lundi de la semaine courante par défaut', () => {
        expect(getSnapDateToSave('week', '')).toBe('2024-12-30')
    })
    test('month, snapDate="" → premier du mois courant par défaut', () => {
        expect(getSnapDateToSave('month', '')).toBe('2025-01')
    })
});

describe('getSnapDateToSave — snapDate non vide (avancement)', () => {
    test('day → avance d\'un jour', () => {
        expect(getSnapDateToSave('day', '2025-01-03')).toBe('2025-01-04')
    })
    test('week → avance d\'une semaine', () => {
        expect(getSnapDateToSave('week', '2024-12-30')).toBe('2025-01-06')
    })
    test('month → avance d\'un mois', () => {
        expect(getSnapDateToSave('month', '2025-01')).toBe('2025-02')
    })
});

describe('getSnapDateToSave — plusieurs crans', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        vi.setSystemTime(new Date(2025, 0, 3, 13, 35, 45))
    })
    afterEach(() => { vi.useRealTimers() })

    test('day, 3 crans → avance de 3 jours', () => {
        expect(getSnapDateToSave('day', '2025-01-03', 3)).toBe('2025-01-06')
    })
    test('week, 2 crans → avance de 2 semaines', () => {
        expect(getSnapDateToSave('week', '2024-12-30', 2)).toBe('2025-01-13')
    })
    test('month, 3 crans → avance de 3 mois', () => {
        expect(getSnapDateToSave('month', '2024-12', 3)).toBe('2025-03')
    })
    test('snapDate="" → date par défaut, le nombre de crans est ignoré', () => {
        expect(getSnapDateToSave('day', '', 3)).toBe('2025-01-03')
    })
});

describe('getShiftCountProposal — N proposé = écart entre le snapDate et la date réelle (cf. slot-model-spec § 8)', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        vi.setSystemTime(new Date(2025, 0, 6, 8, 30)) // lundi 6 janvier 2025
    })
    afterEach(() => { vi.useRealTimers() })

    test('day : snapDate vendredi, lundi → 3 (jours calendaires, week-end compris)', () => {
        expect(getShiftCountProposal('day', '2025-01-03')).toBe(3)
    })
    test('day : snapDate veille → 1', () => {
        expect(getShiftCountProposal('day', '2025-01-05')).toBe(1)
    })
    test('day : déjà démarré aujourd\'hui (écart nul) → 1', () => {
        expect(getShiftCountProposal('day', '2025-01-06')).toBe(1)
    })
    test('day : snapDate dans le futur (écart négatif) → 1', () => {
        expect(getShiftCountProposal('day', '2025-01-08')).toBe(1)
    })
    test('day : passage d\'année', () => {
        expect(getShiftCountProposal('day', '2024-12-20')).toBe(17)
    })
    test('week : du lundi du snapDate au lundi de la semaine réelle', () => {
        expect(getShiftCountProposal('week', '2024-12-16')).toBe(3)
    })
    test('week : snapDate hors lundi → compté depuis le lundi de sa semaine', () => {
        expect(getShiftCountProposal('week', '2024-12-19')).toBe(3)
    })
    test('week : même semaine → 1', () => {
        vi.setSystemTime(new Date(2025, 0, 10, 8, 30)) // vendredi
        expect(getShiftCountProposal('week', '2025-01-06')).toBe(1)
    })
    test('week : semaine précédente, jour réel dimanche → 1', () => {
        vi.setSystemTime(new Date(2025, 0, 12, 20, 0)) // dimanche
        expect(getShiftCountProposal('week', '2024-12-30')).toBe(1)
    })
    test('month : du mois du snapDate au mois réel', () => {
        expect(getShiftCountProposal('month', '2024-10')).toBe(3)
    })
    test('month : même mois → 1', () => {
        expect(getShiftCountProposal('month', '2025-01')).toBe(1)
    })
    test('snapDate absent → 1', () => {
        expect(getShiftCountProposal('day', '')).toBe(1)
    })
    test('niveau inconnu (hors day, week, month) → 1', () => {
        expect(getShiftCountProposal('hour', '2025-01-03')).toBe(1)
    })
});

describe('getPeriodGap — écart en périodes du niveau entre deux dates', () => {
    test('day : jours calendaires', () => {
        expect(getPeriodGap('day', '2025-01-03', '2025-01-06')).toBe(3)
    })
    test('day : date antérieure → négatif', () => {
        expect(getPeriodGap('day', '2025-01-06', '2025-01-03')).toBe(-3)
    })
    test('week : du lundi au lundi', () => {
        expect(getPeriodGap('week', '2024-12-19', '2025-01-09')).toBe(3)
    })
    test('month : du mois au mois', () => {
        expect(getPeriodGap('month', '2024-11', '2025-02')).toBe(3)
    })
    test('month : date en milieu de mois → compté du mois au mois, pas en mois écoulés', () => {
        expect(getPeriodGap('month', '2024-10-20', '2025-01-06')).toBe(3)
    })
    test('day : jours calendaires, pas en 24 h écoulées (23 h → 1 h le lendemain = 1)', () => {
        expect(getPeriodGap('day', new Date(2025, 0, 3, 23, 0), new Date(2025, 0, 4, 1, 0))).toBe(1)
    })
});

describe('normalizePeriodDate — date ramenée à sa période', () => {
    test('day : inchangée', () => {
        expect(normalizePeriodDate('day', '2025-01-09')).toBe('2025-01-09')
    })
    test('week : lundi de sa semaine', () => {
        expect(normalizePeriodDate('week', '2025-01-09')).toBe('2025-01-06')
    })
    test('week : dimanche → lundi précédent', () => {
        expect(normalizePeriodDate('week', '2025-01-12')).toBe('2025-01-06')
    })
    test('month : son mois', () => {
        expect(normalizePeriodDate('month', '2025-03')).toBe('2025-03')
    })
});

describe('getShiftCountForTarget — N recalculé depuis la date cible (cf. slot-model-spec § 8, boîte)', () => {
    test('day : vendredi → lundi = 3', () => {
        expect(getShiftCountForTarget('day', '2025-01-03', '2025-01-06')).toBe(3)
    })
    test('week : date cible hors lundi', () => {
        expect(getShiftCountForTarget('week', '2024-12-30', '2025-01-15')).toBe(2)
    })
    test('month', () => {
        expect(getShiftCountForTarget('month', '2024-12', '2025-02')).toBe(2)
    })
    test('date cible égale à la date de départ → 0 (correction sans décalage)', () => {
        expect(getShiftCountForTarget('day', '2025-01-03', '2025-01-03')).toBe(0)
    })
    test('date cible antérieure → 0, pas de N négatif', () => {
        expect(getShiftCountForTarget('day', '2025-01-03', '2024-12-30')).toBe(0)
        expect(getShiftCountForTarget('week', '2025-01-06', '2024-12-23')).toBe(0)
        expect(getShiftCountForTarget('month', '2025-01', '2024-11')).toBe(0)
    })
});

describe('getTargetDateForCount — date cible recalculée depuis N (cf. slot-model-spec § 8, boîte)', () => {
    test('N ≥ 1 → date de départ + N périodes', () => {
        expect(getTargetDateForCount('day', '2025-01-03', 3, '2025-01-04')).toBe('2025-01-06')
        expect(getTargetDateForCount('week', '2024-12-30', 2, '2025-01-06')).toBe('2025-01-13')
        expect(getTargetDateForCount('month', '2024-12', 2, '2025-01')).toBe('2025-02')
    })
    test('N = 0 → la date cible saisie est gardée', () => {
        expect(getTargetDateForCount('day', '2025-01-03', 0, '2024-12-30')).toBe('2024-12-30')
    })
});

describe('parseShiftCount — saisie du nombre de crans', () => {
    test('entier positif', () => {
        expect(parseShiftCount('3')).toBe(3)
    })
    test('0', () => {
        expect(parseShiftCount('0')).toBe(0)
    })
    test('vide → 0', () => {
        expect(parseShiftCount('')).toBe(0)
    })
    test('négatif → 0', () => {
        expect(parseShiftCount('-2')).toBe(0)
    })
});

describe('shiftDate — plusieurs crans', () => {
    test('day, 3 crans (vendredi → lundi)', () => {
        expect(shiftDate("2025-01-03", "day", 3)).toEqual("2025-01-06")
    })
    test('week, 2 crans', () => {
        expect(shiftDate("2024-12-30", "week", 2)).toEqual("2025-01-13")
    })
    test('month, 3 crans (passage d\'année)', () => {
        expect(shiftDate("2024-11", "month", 3)).toEqual("2025-02")
    })
    test('vide, 3 crans → vide', () => {
        expect(shiftDate("", "day", 3)).toEqual("")
    })
});

describe('shiftDate', () => {
    beforeEach(() => {
        // tell vitest we use mocked time
        vi.useFakeTimers()
        const date = new Date(2025, 0, 3, 13, 35, 45)
        vi.setSystemTime(date)
    })
    afterEach(() => {
        // restoring date after each test run
        vi.useRealTimers()
    })
    test('month, not null', () => {
        const result = shiftDate("2024-12", "month")
        expect(result).toEqual("2025-01")
    });
    test('week, not null', () => {
        const result = shiftDate("2024-12-01", "week")
        expect(result).toEqual("2024-12-08")
    });
    test('month, null', () => {
        const result = shiftDate("", "month")
        expect(result).toEqual("")
    });
    test('week, null', () => {
        const result = shiftDate("", "week")
        expect(result).toEqual("")
    });
    test('day, not null — C2a', () => {
        expect(shiftDate("2025-01-03", "day")).toEqual("2025-01-04")
    })
    test('day, null — C2a', () => {
        expect(shiftDate("", "day")).toEqual("")
    })
});

describe('getFusionWeekday — today/tomorrow vers leur weekday, depuis les snapDates stockées', () => {
    // this_week = lundi 2023-12-18
    const snap = (today) => [
        { slotid: 'this_month', date: '2023-12' },
        { slotid: 'this_week',  date: '2023-12-18' },
        { slotid: 'today',      date: today },
    ]

    test.each([
        ['today lundi',    '2023-12-18', 'lundi'],
        ['today mercredi', '2023-12-20', 'mercredi'],
        ['today jeudi',    '2023-12-21', 'jeudi'],
        ['today vendredi : tomorrow (samedi) sans weekday', '2023-12-22', 'vendredi'],
        ['today samedi : aucun weekday (D2 non tranché)',   '2023-12-23', null],
        ['today dimanche : tomorrow (lundi) est dans next_week', '2023-12-24', null],
    ])('%s', (_, today, expected) => {
        expect(getFusionWeekday(snap(today))).toEqual(expected)
    })

    test.each([
        ['today avant this_week', '2023-12-17'],
        ['today après this_week', '2023-12-25'],
    ])('dates incohérentes (%s) : pas d\'équivalence (D5)', (_, today) => {
        expect(getFusionWeekday(snap(today))).toBeNull()
    })

    test.each([
        ['snapDates absentes', undefined],
        ['snapDates vides', []],
        ['sans today', [{ slotid: 'this_week', date: '2023-12-18' }]],
        ['sans this_week', [{ slotid: 'today', date: '2023-12-20' }]],
    ])('%s : pas d\'équivalence (jamais l\'horloge)', (_, snapDates) => {
        expect(getFusionWeekday(snapDates)).toBeNull()
    })
})

describe('formatDisplayDate', () => {
    test.each([
        ['mois YYYY-MM → mm/yyyy',       '2025-01',    '01/2025'],
        ['jour YYYY-MM-DD → dd/mm/yyyy', '2024-12-31', '31/12/2024'],
        ['vide → vide',                  '',           ''],
    ])('%s', (_, iso, expected) => {
        expect(formatDisplayDate(iso)).toBe(expected)
    })
})

describe('getDisplayDate', () => {
    const SNAP_DATES = [
        { slotid: 'this_month', date: '2025-01' },
        { slotid: 'this_week',  date: '2024-12-30' },
        { slotid: 'today',      date: '2025-01-03' },
    ]
    test.each([
        ['mois',    { id: 'next_month', path: 'next_month' },                    '02/2025'],
        ['semaine', { id: 'next_week',  path: 'this_month next_week' },          '06/01/2025'],
        ['jour',    { id: 'mardi',      path: 'this_month this_week mardi' },    '31/12/2024'],
        ['heure',   { id: 'matin',      path: 'this_month this_week mardi matin' }, ''],
    ])('%s', (_, slot, expected) => {
        expect(getDisplayDate(slot, SNAP_DATES)).toBe(expected)
    })
})

describe('isDateShownInTitle', () => {
    test.each([
        ['mois',            { id: 'this_month' },         true],
        ['semaine',         { id: 'next_week' },          true],
        ['semaine décalée', { id: 'following_week + 1' }, true],
        ['jour weekday',    { id: 'mardi' },              false],
        ['today',           { id: 'today' },              false],
        ['heure',           { id: 'matin' },              false],
    ])('%s', (_, slot, expected) => {
        expect(isDateShownInTitle(slot)).toBe(expected)
    })
})
