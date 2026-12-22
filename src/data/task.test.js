import { taskCompare, taskPredicateEqualAndInclude, taskPredicateEqual, taskPredicateNoRepeat, filterSlotExpr, taskPredicateEvery2,
    taskGroupLevel, taskShiftFilter,
    taskPredicateEvery1,
    taskPredicateError,
    getNewOrder,
    getTaskMovePatches,
    taskCompareOrder,
    taskGroupActivity,
    getTaskNextSlotLabel,
    isTaskImprecise,
    taskHasRelatifParentDay,
    taskHasRelatifPresentDay,
    taskHasPathWithoutWeekDay,
    taskRelativePresentToParent,
    taskRelativeParentToPresent,
    getListTasks,
    getListTasksFiltered,
    taskSlotsOutsideFilter} from "./task";
import { branchComplete, branchTruncate, getBranchHash } from './slot-branch.js';
import { Parser } from './parser.js';
import { vi } from "vitest";

vi.useFakeTimers()
vi.setSystemTime(new Date('2023-12-20')) // mercredi

describe('taskCompare', () => {
    it('compare task by slot', () => {
        const task1 = { slotExpr: 'this_month this_week jeudi', order: 3 }
        const task2 = { slotExpr: 'this_month this_week vendredi', order: 2 }
        const result = taskCompare(task1, task2)
        expect(result).toEqual(-1)
    })

    it('tâches sans créneau : départagées par order', () => {
        expect(taskCompare({ slotExpr: null, order: 1 }, { slotExpr: null, order: 2 })).toBe(-1)
        expect(taskCompare({ slotExpr: null, order: 2 }, { slotExpr: null, order: 1 })).toBe(1)
        expect(taskCompare({ slotExpr: '', order: 2 }, { slotExpr: undefined, order: 2 })).toBe(0)
    })

    it('compare task by slot and order lower', () => {
        const task1 = { slotExpr: 'this_month this_week jeudi', order: 1}
        const task2 = { slotExpr: 'this_month this_week jeudi', order: 2}
        const result = taskCompare(task1, task2)
        expect(result).toBe(-1)
    })

    it('compare task by slot and order bigger', () => {
        const task1 = { slotExpr: 'this_month this_week jeudi', order: 3}
        const task2 = { slotExpr: 'this_month this_week jeudi', order: 2}
        const result = taskCompare(task1, task2)
        expect(result).toBe(1)
    })

    it('compare task by slot and order equal', () => {
        const task1 = { slotExpr: 'this_month this_week jeudi', order: 2}
        const task2 = { slotExpr: 'this_month this_week jeudi', order: 2}
        const result = taskCompare(task1, task2)
        expect(result).toBe(0)
    })

    it('compare task by slot and order with param1 undefined', () => {
        const task1 = { slotExpr: 'this_month this_week jeudi'}
        const task2 = { slotExpr: 'this_month this_week jeudi', order: 2}
        const result = taskCompare(task1, task2)
        expect(result).toBe(1)
    })

    it('compare task by slot and order with param2 undefined', () => {
        const task1 = { slotExpr: 'this_month this_week jeudi', order: 2}
        const task2 = { slotExpr: 'this_month this_week jeudi'}
        const result = taskCompare(task1, task2)
        expect(result).toBe(-1)
    })

    it('compare task with null', () => {
        const task1 = { slotExpr: 'this_month', order: null }
        const task2 = { slotExpr: 'this_month', order: 2    }
        const result = taskCompare(task1, task2)
        expect(result).toBe(1)
    })

    it('compare task with task1 incomplete slot', () => {
        const task1 = { slotExpr: 'mardi' }
        const task2 = { slotExpr: 'this_month this_week jeudi' }
        const result = taskCompare(task1, task2)
        expect(result).toBe(-1)
    })

    it('compare task with task2 incomplete slot', () => {
        const task1 = { slotExpr: 'this_month next_week jeudi' }
        const task2 = { slotExpr: 'this_month this_week' }
        const result = taskCompare(task1, task2)
        expect(result).toBe(1)
    })

    // Les tâches les plus urgentes ouvrent la liste : le bloc relatifPresent passe devant
    // les weekdays, quel que soit le jour réel (cf. slot-model-spec.md § 10).
    describe('day family order', () => {
        it('today before lundi', () => {
            const task1 = { slotExpr: 'this_month this_week today', order: 9 }
            const task2 = { slotExpr: 'this_month this_week lundi', order: 1 }
            expect(taskCompare(task1, task2)).toBe(-1)
        })

        it('tomorrow before mardi', () => {
            const task1 = { slotExpr: 'this_month this_week tomorrow', order: 9 }
            const task2 = { slotExpr: 'this_month this_week mardi', order: 1 }
            expect(taskCompare(task1, task2)).toBe(-1)
        })

        it('today aprem before lundi matin', () => {
            const task1 = { slotExpr: 'this_month this_week today aprem' }
            const task2 = { slotExpr: 'this_month this_week lundi matin' }
            expect(taskCompare(task1, task2)).toBe(-1)
        })

        it('today matin before today aprem', () => {
            const task1 = { slotExpr: 'this_month this_week today matin' }
            const task2 = { slotExpr: 'this_month this_week today aprem' }
            expect(taskCompare(task1, task2)).toBe(-1)
        })

        it('today without hour closes the today block', () => {
            const task1 = { slotExpr: 'this_month this_week today' }
            const task2 = { slotExpr: 'this_month this_week today aprem' }
            expect(taskCompare(task1, task2)).toBe(1)
        })

        it('vendredi before this_week alone', () => {
            const task1 = { slotExpr: 'this_month this_week vendredi' }
            const task2 = { slotExpr: 'this_month this_week' }
            expect(taskCompare(task1, task2)).toBe(-1)
        })
    })

    describe('multi slot', () => {
        it('compare task with param1 multislot', () => {
            const task1 = { slotExpr: 'this_month next_week jeudi mardi' }
            const task2 = { slotExpr: 'this_month this_week lundi' }
            const result = taskCompare(task1, task2)
            expect(result).toBe(1)
        })

        it('compare task with param2 multislot', () => {
            const task1 = { slotExpr: 'this_month next_week vendredi' }
            const task2 = { slotExpr: 'this_month this_week mardi jeudi' }
            const result = taskCompare(task1, task2)
            expect(result).toBe(1)
        })

        it('compare task with param1 multislot bis', () => {
            const task1 = { slotExpr: 'this_month this_week lundi mercredi' }
            const task2 = { slotExpr: 'this_month this_week mardi' }
            const result = taskCompare(task1, task2)
            expect(result).toBe(1) // avec lundi => -1 avec mercredi => 1
        })
    });

    it('compare task with no slotExpr', () => {
        const task1 = {  }
        const task2 = { slotExpr: 'this_month this_week mardi jeudi' }
        const result = taskCompare(task1, task2)
        expect(result).toBe(1)
    })

    it('compare task with disable', () => {
        const task1 = { slotExpr: 'this_month this_week disable vendredi lundi' }
        const task2 = { slotExpr: 'this_month this_week mercredi' }
        const result = taskCompare(task1, task2)
        expect(result).toBe(-1)
    })

    it('debug', () => {
        vi.setSystemTime(new Date('2024-2-9')) // vendredi
        const tasks = [{ id:0, slotExpr: 'this_week vendredi aprem',                       order: 40 }, // 5
                       { id:1, slotExpr: 'vendredi aprem',                                 order: 50 }, // 6
                       { id:2, slotExpr: 'vendredi aprem',                                 order: 10 }, // 1
                       { id:3, slotExpr: 'chaque jeudi aprem vendredi aprem',              order: 35 }, // 4
                       { id:4, slotExpr: 'vendredi',                                       order: 36 }, // 8
                       { id:5, slotExpr: 'chaque lundi aprem chaque vendredi aprem',       order: 20 }, // 2
                       { id:6, slotExpr: 'disable chaque mercredi aprem vendredi aprem',   order: 55 }, // 7
                       { id:7, slotExpr: 'chaque vendredi aprem',                          order: 30 }] // 3

        expect(taskCompare(tasks[0], tasks[1])).toEqual(-1)
        expect(taskCompare(tasks[1], tasks[2])).toEqual(1)
        expect(taskCompare(tasks[2], tasks[3])).toEqual(-1)
        expect(taskCompare(tasks[3], tasks[4])).toEqual(-1)
        expect(taskCompare(tasks[4], tasks[5])).toEqual(1)
        expect(taskCompare(tasks[5], tasks[6])).toEqual(-1)
        expect(tasks.sort(taskCompare).map(task => task.id)).toEqual([2, 5, 7, 3, 0, 1, 6, 4])
    })
})

describe('taskFilter', () => {
    test('false', () => {
        const task = { slotExpr: 'mardi aprem' }
        const filter = 'mardi matin'
        const result = taskPredicateEqualAndInclude(task, filter)
        expect(result).toBeFalsy()
    });
    test('true', () => {
        const task = { slotExpr: 'mardi aprem' }
        const filter = 'mardi'
        const result = taskPredicateEqualAndInclude(task, filter)
        expect(result).toBeTruthy()
    });
    test('slotFilter keep', () => {
        const task = { slotExpr: 'mardi' }
        const filter = 'mardi'
        const result = taskPredicateEqualAndInclude(task, filter)
        expect(result).toBeTruthy()
    });

    test('slotFilter discard', () => {
        const task = { slotExpr: 'mardi' }
        const result = taskPredicateEqualAndInclude(task, 'mercredi')
        expect(result).toBeFalsy()
    });

    test('slotFilter level 3 keep', () => {
        const task = { slotExpr: 'mardi matin' }
        const result = taskPredicateEqualAndInclude(task, 'mardi matin')
        expect(result).toBeTruthy()
    });

    test('slotFilter level 3 discard', () => {
        const task = { slotExpr: 'mardi aprem' }
        const result = taskPredicateEqualAndInclude(task, 'mardi matin')
        expect(result).toBeFalsy()
    })

});

describe('taskFilterExact', () => {
    test('false', () => {
        const task = { slotExpr: 'this_week mardi aprem' }
        const result = taskPredicateEqual(task, 'this_week mardi')
        expect(result).toBeFalsy()
    })
    test('true', () => {
        const task = { slotExpr: 'this_week mardi' }
        const result = taskPredicateEqual(task, 'this_week mardi')
        expect(result).toBeTruthy()
    })
})

describe('taskFilterPredicate Repeat', () => {
    test('norepeat keep true', () => {
        const task = { slotExpr: 'mardi' }
        const result = taskPredicateNoRepeat(task)
        expect(result).toBeTruthy()
    });
    test('repeat discard false', () => {
        const task = { slotExpr: 'chaque mardi' }
        const result = taskPredicateNoRepeat(task)
        expect(result).toBeFalsy()
    });
    test('repeat at sub level', () => {
        const task = { slotExpr: 'this_week chaque mardi aprem' }
        const result = taskPredicateNoRepeat(task)
        expect(result).toBeFalsy()
    });
    test.skip('every2', () => {
        const task = { slotExpr: 'EVERY2 this_week mardi aprem' }
        const result = taskPredicateEvery2(task)
        expect(result).toBeTruthy()
    });
    test('bug', () => {
        const task = { slotExpr: 'lundi' }
        const result = taskPredicateEvery2(task)
        expect(result).toBeFalsy()
    });
    test('generic false', () => {
        const task = { slotExpr: 'week mardi aprem' }
        const result = taskPredicateEvery2(task)
        expect(result).toBeFalsy()
    });
    test('chaque', () => {
        const task = { slotExpr: 'chaque this_week mardi aprem' }
        const result = taskPredicateEvery1(task)
        expect(result).toBeTruthy()
    });
    test('every 1', () => {
        const task = { slotExpr: 'every 1 this_week mardi aprem' }
        const result = taskPredicateEvery1(task)
        expect(result).toBeTruthy()
    });
    test('every 2', () => {
        const task = { slotExpr: 'every 2 this_week mardi aprem' }
        const result = taskPredicateEvery1(task)
        expect(result).toBeTruthy()
    });
    test('generic', () => {
        const task = { slotExpr: 'week mardi aprem' }
        const result = taskPredicateEvery1(task)
        expect(result).toBeTruthy()
    });
    test('error', () => {
        const task = { slotExpr: 'lundi' }
        const result = taskPredicateError(task)
        expect(result).toBeFalsy()
    });
    test('error', () => {
        const task = { slotExpr: 'every 1 ' }
        const result = taskPredicateError(task)
        expect(result).toBeTruthy()
    });
})


describe('filterSlotExpr', () => {
    it('level1 match level1 level2', () => {
        const tasks = [ { slotExpr: 'this_week mercredi' } ];
        const result = filterSlotExpr(tasks, 'this_week');
        expect(result).toEqual(tasks)
    })

    it('level1 don\'t match level1 level2', () => {
        const tasks = [ { slotExpr: 'this_week mercredi' } ];
        const result = filterSlotExpr(tasks, {expression: 'next_week'});
        expect(result).toEqual([])
    })

    it('level1 level2 match level1 level2', () => {
        const tasks = [ { slotExpr: 'this_week mercredi' } ];
        const result = filterSlotExpr(tasks, 'this_week mercredi');
        expect(result).toEqual(tasks)
    })

    it('level1 match uncomplete level2', () => {
        const tasks = [ { slotExpr: 'vendredi' } ];
        const result = filterSlotExpr(tasks, 'this_week');
        expect(result).toEqual(tasks)
    })

    it('uncomplete level2 match level1 level2', () => {
        const tasks = [ { slotExpr: 'this_week vendredi' } ];
        const result = filterSlotExpr(tasks, 'vendredi');
        expect(result).toEqual(tasks)
    })
    test('error', () => {
        const tasks = [ { slotExpr: 'this_week vendredi' } ];
        const result = filterSlotExpr(tasks, 'mardi mercredi');
        expect(result).toEqual(tasks);
    })
})

describe('placement : créneaux d\'une tâche multiple hors filtre et filtre sous fusion today', () => {
    describe('fusion today (fusionWeekday) dans la règle « une seule fois », l\'icône et le filtre', () => {
        const EQ = 'mercredi';
        const filterMercredi = ['this_month this_week mercredi'];
        const multi = { id: 'multi', slotExpr: 'today vendredi' };

        it('taskSlotsOutsideFilter : avec la table, today n\'est pas « ailleurs » quand on filtre mercredi', () => {
            expect(taskSlotsOutsideFilter(multi, filterMercredi, EQ)).toEqual(['this_month this_week vendredi']);
        });

        it('taskSlotsOutsideFilter : sans table, today est listé (comportement actuel)', () => {
            expect(taskSlotsOutsideFilter(multi, filterMercredi)).toEqual(['this_month this_week today', 'this_month this_week vendredi']);
        });

        it('taskSlotsOutsideFilter : les créneaux listés gardent leur nom d\'origine (pas de jour normalisé)', () => {
            const task = { slotExpr: 'today jeudi' };
            expect(taskSlotsOutsideFilter(task, filterMercredi, EQ)).toEqual(['this_month this_week jeudi']);
            expect(taskSlotsOutsideFilter(task, ['this_month this_week jeudi'], EQ)).toEqual(['this_month this_week today']);
        });

        it('filterSlotExpr transmet la table au filtre créneau', () => {
            const tasks = [{ id: 'A', slotExpr: 'today' }, { id: 'B', slotExpr: 'this_week mercredi' }];
            expect(filterSlotExpr(tasks, { slots: filterMercredi }, EQ).map(t => t.id)).toEqual(['A', 'B']);
            expect(filterSlotExpr(tasks, { slots: filterMercredi }).map(t => t.id)).toEqual(['B']);
        });
    });

    describe('taskSlotsOutsideFilter : les autres créneaux d\'une tâche multiple', () => {
        const filterMardi = ['this_month this_week mardi'];

        it('liste les créneaux hors du créneau filtré', () => {
            expect(taskSlotsOutsideFilter({ slotExpr: 'this_week lundi mardi' }, filterMardi))
                .toEqual(['this_month this_week lundi']);
        });

        it('créneau désactivé d\'une tâche qui en garde un actif : pas « ailleurs »', () => {
            expect(taskSlotsOutsideFilter({ slotExpr: 'this_week lundi | disable this_week jeudi' }, ['this_month this_week lundi']))
                .toEqual([]);
            expect(taskSlotsOutsideFilter({ slotExpr: 'this_week lundi | this_week mardi | disable this_week jeudi' }, filterMardi))
                .toEqual(['this_month this_week lundi']);
        });

        it('tâche entièrement désactivée : ses créneaux hors filtre sont listés, sans le drapeau disable', () => {
            expect(taskSlotsOutsideFilter({ slotExpr: 'disable this_week lundi | disable this_week mardi' }, filterMardi))
                .toEqual(['this_month this_week lundi']);
        });

        it('plusieurs créneaux hors filtre', () => {
            expect(taskSlotsOutsideFilter({ slotExpr: 'this_week lundi mardi jeudi' }, filterMardi))
                .toEqual(['this_month this_week lundi', 'this_month this_week jeudi']);
        });

        it('tâche mixte (today jeudi) filtrée sur today : jeudi est hors filtre', () => {
            expect(taskSlotsOutsideFilter({ slotExpr: 'today jeudi' }, ['today']))
                .toEqual(['this_month this_week jeudi']);
        });

        it('sous-slots du créneau filtré : aucun créneau hors filtre', () => {
            expect(taskSlotsOutsideFilter({ slotExpr: 'this_week mardi matin mardi aprem' }, filterMardi)).toEqual([]);
        });

        it('deux créneaux filtrés : ceux-ci ne sont pas listés', () => {
            expect(taskSlotsOutsideFilter({ slotExpr: 'this_week lundi mardi jeudi' },
                ['this_month this_week lundi', 'this_month this_week mardi']))
                .toEqual(['this_month this_week jeudi']);
        });

        it('tâche non multiple ou sans filtre : aucun autre créneau', () => {
            expect(taskSlotsOutsideFilter({ slotExpr: 'this_week mardi' }, filterMardi)).toEqual([]);
            expect(taskSlotsOutsideFilter({ slotExpr: 'this_week lundi mardi' }, [])).toEqual([]);
            expect(taskSlotsOutsideFilter({ slotExpr: 'this_week lundi mardi' }, undefined)).toEqual([]);
        });

        it('utilise le créneau d\'origine d\'une tâche projetée', () => {
            const projected = { slotExpr: 'today', originalSlotExpr: 'this_week lundi mardi' };
            expect(taskSlotsOutsideFilter(projected, filterMardi)).toEqual(['this_month this_week lundi']);
        });
    });
})

describe('groupTask', () => {
    test('taskGroup level 1', () => {
        const task1 = { id: 'task1', slotExpr: 'this_week mardi matin' }
        const task2 = { id: 'task2', slotExpr: 'this_week mardi aprem' }
        const task3 = { id: 'task3', slotExpr: 'next_week mardi aprem' }
        const tasks = [ task1, task2, task3 ]
        const result = taskGroupLevel(tasks, 2)
        expect(result).toEqual({'this_month this_week': [task1, task2] ,
                                'this_month next_week': [task3] })
    })

    test('taskGroup level2', () => {
        const task1 = { slotExpr: 'this_week mardi matin'  }
        const task2 = { slotExpr: 'this_week mardi aprem'  }
        const task3 = { slotExpr: 'this_week mercredi aprem'  }
        const tasks = [ task1, task2, task3 ]
        const result = taskGroupLevel(tasks, 3)
        expect(result).toEqual({'this_month this_week mardi':    [task1, task2],
                                'this_month this_week mercredi': [task3] })
    })

    test('taskGroup level 3', () => {
        const task1 = { slotExpr: 'this_week mardi matin' }
        const task2 = { slotExpr: 'this_week mardi aprem' }
        const task3 = { slotExpr: 'this_week mercredi aprem'  }
        const tasks = [ task1, task2, task3 ]
        const result = taskGroupLevel(tasks,4)
        expect(result).toEqual({'this_month this_week mardi matin': [task1],
            'this_month this_week mardi aprem': [task2],
                                'this_month this_week mercredi aprem': [task3]})
    })

    test('taskGroup with shift', () => {
        const task1 = { slotExpr: 'this_week' }
        const task2 = { slotExpr: 'next_week' }
        const task3 = { slotExpr: 'this_week + 1'  }
        const tasks = [ task1, task2, task3 ]
        const result = taskGroupLevel(tasks, 2)
        expect(result).toEqual({'this_month next_week':     [task2, task3],
                                'this_month this_week':     [task1]})
    });
    test('taskGroup by activity', () => {
        const task1 = { slotExpr: 'this_week', activity: 1 }
        const task2 = { slotExpr: 'next_week', activity: 1 }
        const task3 = { slotExpr: 'this_week', activity: 2  };
        const task4 = { slotExpr: 'this_week'  };
        const tasks = [ task1, task2, task3, task4 ];
        const result = taskGroupActivity(tasks)
        expect(result).toEqual({'1':     [task1, task2],
                                '2':     [task3],
                                undefined: [task4]}  );
    });
});

describe('grouping', () => {
    test('multi', () => {
        const parser = new Parser()
        const given1 = 'chaque lundi aprem chaque jeudi mercredi matin';
        const result1 = parser.parse(given1)
        const result2 = branchTruncate(result1, 4)
        const result3 = branchComplete(result2)
        const result4 = getBranchHash(result3)

        expect(result4).toEqual('this_month this_week lundi aprem')
    });


    test('branch', () => {
        const parser = new Parser()
        const given1 = 'chaque lundi aprem';
        const result1 = parser.parse(given1)
        const result2 = branchComplete(result1)
        const result3 = branchTruncate(result2, 2)
        const result4 = getBranchHash(result3)

        expect(result4).toEqual('this_month this_week')
    });

    test('shift', () => {
        const parser = new Parser()
        const given1 = 'this_week + 1';
        const result1 = parser.parse(given1)
        const result2 = branchComplete(result1)
        const result3 = branchTruncate(result2, 2)
        const result4 = getBranchHash(result3)
        expect(result4).toEqual('this_month next_week')
    });

    test('shift month', () => {
        const parser = new Parser()
        const given1 = 'this_month + 1';
        const result1 = parser.parse(given1)
        const result2 = branchComplete(result1)
        const result3 = branchTruncate(result2, 2)
        const result4 = getBranchHash(result3)
        // alias : this_month + 1 = next_month (cf. _branchAlias)
        expect(result4).toEqual('next_month')
    })
});

describe('taskShiftFilter', () => {
    test('shift list with filtering', () => {
        const given    = [ { slotExpr: 'next_week' }, { slotExpr: 'lundi' }, { slotExpr: 'next_month'}, { slotExpr: 'this_month + 1'} ] 
        const expected = [ { slotExpr: 'this_week', oldSlotExpr: 'next_week' } ] ;
        const result = taskShiftFilter(given, 'this_week')
        expect(result).toEqual(expected)
    });

    test('expression with space', () => {
        const given    = [ { slotExpr: 'this_week ' } ]
        const expected = [ { slotExpr: 'this_week - 1', oldSlotExpr: 'this_week ' } ] ;
        const result = taskShiftFilter(given, 'this_week')
        expect(result).toEqual(expected)
    })

    describe('level day', () => {
        test('tomorrow → today', () => {
            const given    = [ { slotExpr: 'tomorrow' } ]
            const expected = [ { slotExpr: 'today', oldSlotExpr: 'tomorrow' } ]
            expect(taskShiftFilter(given, 'day')).toEqual(expected)
        })
        test('today → today - 1 (la veille) ; today - 1 inchangé (plancher, non inclus)', () => {
            expect(taskShiftFilter([ { slotExpr: 'today' } ], 'day')).toEqual([ { slotExpr: 'today - 1', oldSlotExpr: 'today' } ])
            expect(taskShiftFilter([ { slotExpr: 'today - 1' } ], 'day')).toEqual([])
        })
        test('weekday → inchangé', () => {
            expect(taskShiftFilter([ { slotExpr: 'this_week mardi' } ], 'day')).toEqual([])
        })
        test('this_week tomorrow → this_week today', () => {
            const given    = [ { slotExpr: 'this_week tomorrow' } ]
            const expected = [ { slotExpr: 'this_week today', oldSlotExpr: 'this_week tomorrow' } ]
            expect(taskShiftFilter(given, 'day')).toEqual(expected)
        })
    })

    describe('conservation de la répétition (multi jour-ancre + weekday répété)', () => {
        test('tomorrow + every 1 this_week jeudi → today, every et jeudi conservés', () => {
            const given    = [ { slotExpr: 'tomorrow every 1 this_week jeudi' } ]
            const expected = [ { slotExpr: 'today every 1 this_week jeudi', oldSlotExpr: 'tomorrow every 1 this_week jeudi' } ]
            expect(taskShiftFilter(given, 'day')).toEqual(expected)
        })

        test('tomorrow + every 2 this_week jeudi → today, every 2 conservé', () => {
            const given    = [ { slotExpr: 'tomorrow every 2 this_week jeudi' } ]
            const expected = [ { slotExpr: 'today every 2 this_week jeudi', oldSlotExpr: 'tomorrow every 2 this_week jeudi' } ]
            expect(taskShiftFilter(given, 'day')).toEqual(expected)
        })

        test('today + every 1 this_week jeudi → today - 1, every conservé au niveau jour', () => {
            expect(taskShiftFilter([ { slotExpr: 'today every 1 this_week jeudi' } ], 'day'))
                .toEqual([ { slotExpr: 'today - 1 every 1 this_week jeudi', oldSlotExpr: 'today every 1 this_week jeudi' } ])
        })

        test('today + every 1 next_week jeudi → this_week, every conservé au niveau semaine', () => {
            const given    = [ { slotExpr: 'today every 1 next_week jeudi' } ]
            const expected = [ { slotExpr: 'today every 1 this_week jeudi', oldSlotExpr: 'today every 1 next_week jeudi' } ]
            expect(taskShiftFilter(given, 'week')).toEqual(expected)
        })
    })
});

describe('taskShiftFilter — plusieurs crans (cf. docs/slot-model-spec.md § 8, « Roulement de plusieurs crans »)', () => {
    test('sans nombre de crans → un cran (comportement existant)', () => {
        expect(taskShiftFilter([ { slotExpr: 'tomorrow' } ], 'day')).toEqual([ { slotExpr: 'today', oldSlotExpr: 'tomorrow' } ])
    })
    test('jour, 3 crans : tomorrow → today - 1 (plancher)', () => {
        expect(taskShiftFilter([ { slotExpr: 'tomorrow' } ], 'day', 3)).toEqual([ { slotExpr: 'today - 1', oldSlotExpr: 'tomorrow' } ])
    })
    test('jour, 3 crans : today - 1 inchangé, non inclus', () => {
        expect(taskShiftFilter([ { slotExpr: 'today - 1' } ], 'day', 3)).toEqual([])
    })
    test('jour, 3 crans : weekday inchangé, non inclus', () => {
        expect(taskShiftFilter([ { slotExpr: 'this_week mardi' } ], 'day', 3)).toEqual([])
    })
    test('jour, 3 crans : répétition conservée sur la branche répétée', () => {
        expect(taskShiftFilter([ { slotExpr: 'tomorrow every 1 this_week jeudi' } ], 'day', 3))
            .toEqual([ { slotExpr: 'today - 1 every 1 this_week jeudi', oldSlotExpr: 'tomorrow every 1 this_week jeudi' } ])
    })
    test('semaine, 2 crans : following_week → this_week, next_week → this_week - 1', () => {
        expect(taskShiftFilter([ { slotExpr: 'following_week' }, { slotExpr: 'next_week' } ], 'week', 2)).toEqual([
            { slotExpr: 'this_week', oldSlotExpr: 'following_week' },
            { slotExpr: 'this_week - 1', oldSlotExpr: 'next_week' },
        ])
    })
    test('jour, 2 crans : every 2 today revient à son créneau de départ → non inclus (pas d\'écriture)', () => {
        expect(taskShiftFilter([ { slotExpr: 'every 2 today' } ], 'day', 2)).toEqual([])
    })
    test('mois, 2 crans : next_month → this_month - 1', () => {
        expect(taskShiftFilter([ { slotExpr: 'next_month' } ], 'month', 2)).toEqual([ { slotExpr: 'this_month - 1', oldSlotExpr: 'next_month' } ])
    })

    // N crans = N validations successives d'un cran (chaque validation relit l'expression enregistrée)
    const rollSuccessively = (tasks, level, count) => {
        let current = tasks
        for (let i = 0; i < count; i++) {
            const shifted = taskShiftFilter(current, level)
            current = current.map(task => shifted.find(s => s.id === task.id) ?? task).map(({ oldSlotExpr, ...task }) => task)
        }
        return tasks.map((task, i) => ({ ...current[i], oldSlotExpr: task.slotExpr })).filter(t => t.slotExpr !== t.oldSlotExpr)
    }
    const exprs = [ 'today', 'tomorrow', 'today - 1', 'tomorrow + 3', 'this_week today', 'this_week tomorrow aprem',
        'every 1 today', 'every 2 today', 'every 3 today', 'chaque today', 'tomorrow every 1 this_week jeudi',
        'this_week', 'next_week', 'following_week', 'next_week + 2', 'this_week mardi', 'every 1 this_week',
        'every 2 this_week vendredi', 'this_month', 'next_month', 'this_month + 3', 'every 2 this_month',
        'chaque this_month this_week lundi', 'next_week lundi tomorrow', 'today | next_week' ]
    const tasks = exprs.map((slotExpr, id) => ({ id, slotExpr }))
    describe.each([ 'day', 'week', 'month' ])('niveau %s : N crans = N validations successives', (level) => {
        test.each([ 1, 2, 3, 5 ])('%i crans', (count) => {
            expect(taskShiftFilter(tasks, level, count)).toEqual(rollSuccessively(tasks, level, count))
        })
    })
});

describe('getTaskNextSlotLabel', () => {
    beforeEach(() => vi.setSystemTime(new Date('2023-12-20'))) // mercredi
    test('slot futur → premier niveau divergent', () => {
        const task = { slotExpr: 'this_week vendredi' }
        expect(getTaskNextSlotLabel(task)).toBe('vendredi')
    })
    test('slot passé → null', () => {
        const task = { slotExpr: 'this_week lundi' }
        expect(getTaskNextSlotLabel(task)).toBeNull()
    })
    test('repeat, slot passé → semaine suivante', () => {
        const task = { slotExpr: 'every 1 this_week lundi' }
        expect(getTaskNextSlotLabel(task)).toBe('next_week')
    })
    test('tâche multiple : prochain de ses créneaux (this_week lundi | this_week vendredi → vendredi)', () => {
        expect(getTaskNextSlotLabel({ slotExpr: 'this_week lundi | this_week vendredi' })).toBe('vendredi')
    })
    test('slot sans semaine, jour futur → complété avec this_week', () => {
        const task = { slotExpr: 'vendredi' }
        expect(getTaskNextSlotLabel(task)).toBe('vendredi')
    })

    test("status 'A faire', slot = aujourd'hui → aujourd'hui inclus", () => {
        const task = { slotExpr: 'this_week mercredi', status: 'A faire' }
        expect(getTaskNextSlotLabel(task)).toBe('mercredi')
    })
    test("status 'en cours', slot = aujourd'hui → aujourd'hui inclus", () => {
        const task = { slotExpr: 'this_week mercredi', status: 'en cours' }
        expect(getTaskNextSlotLabel(task)).toBe('mercredi')
    })
    test("status 'fait', slot = aujourd'hui → null", () => {
        const task = { slotExpr: 'this_week mercredi', status: 'fait' }
        expect(getTaskNextSlotLabel(task)).toBeNull()
    })
    test("sans status, slot = aujourd'hui → null", () => {
        const task = { slotExpr: 'this_week mercredi' }
        expect(getTaskNextSlotLabel(task)).toBeNull()
    })
    test('tâche projetée → libellé basé sur originalSlotExpr', () => {
        // projetée sur today (slotExpr) mais affectée à vendredi à l'origine
        const task = { slotExpr: 'today', originalSlotExpr: 'this_week vendredi' }
        expect(getTaskNextSlotLabel(task)).toBe('vendredi')
    })

    describe('source du "maintenant" au niveau jour — today stocké (snapDates) plutôt que horloge', () => {
        // Horloge système = mercredi (beforeEach ci-dessus), mais today a été avancé
        // manuellement (« Démarrer Jour ») jusqu'à jeudi : le "maintenant" utilisé pour
        // nextSlot doit suivre le today stocké, pas l'horloge.
        const snapDatesTodayJeudi = [
            { slotid: 'this_week', date: '2023-12-18' }, // lundi
            { slotid: 'today',     date: '2023-12-21' }, // jeudi
        ]

        test("today stocké = jeudi, tâche jeudi 'fait' (strict) → plus de prochain créneau (même jour, pas de répétition)", () => {
            const task = { slotExpr: 'this_week jeudi', status: 'fait' }
            expect(getTaskNextSlotLabel(task, snapDatesTodayJeudi)).toBeNull()
        })

        test("today stocké = jeudi, tâche mercredi (jour de l'horloge) 'A faire' → considérée passée, pas 'aujourd'hui'", () => {
            const task = { slotExpr: 'this_week mercredi', status: 'A faire' }
            expect(getTaskNextSlotLabel(task, snapDatesTodayJeudi)).toBeNull()
        })

        test('sans snapDates → comportement inchangé, fallback horloge (non-régression)', () => {
            const task = { slotExpr: 'this_week mercredi', status: 'A faire' }
            expect(getTaskNextSlotLabel(task)).toBe('mercredi')
        })
    })

    describe('today stocké tombe le week-end — weight[jour] indéfini (bug potentiel)', () => {
        // this_week = lundi 2023-12-18, today = samedi 2023-12-23 (offset 5, cf. getCurrentWeekdayId)
        const snapDatesTodaySamedi = [
            { slotid: 'this_week', date: '2023-12-18' }, // lundi
            { slotid: 'today',     date: '2023-12-23' }, // samedi
        ]

        test("today stocké = samedi, tâche 'lundi' de cette semaine (passée, sans répétition) → plus de prochain créneau", () => {
            const task = { slotExpr: 'this_week lundi', status: 'A faire' }
            expect(getTaskNextSlotLabel(task, snapDatesTodaySamedi)).toBeNull()
        })

        test("today stocké = samedi, tâche répétée 'lundi' (passée cette semaine) → avance à la semaine suivante", () => {
            const task = { slotExpr: 'every 1 this_week lundi', status: 'A faire' }
            expect(getTaskNextSlotLabel(task, snapDatesTodaySamedi)).toBe('next_week')
        })
    })
})

describe('getNewOrder', () => {
    test('3 becomes 2', () => {
        const tasks = [ { id: 'id1', order: 2.0 },{ id: 'id2', order: 5.0 }, { id: 'id3', order: 7.0 } ];
        const result = getNewOrder(tasks, 'id3', 'id2');
        expect(result).toEqual(3.5);
    });
    test('1 becomes 2', () => {
        const tasks = [ { id: 'id1', order: 2.0 },{ id: 'id2', order: 5.0 }, { id: 'id3', order: 7.0 } ];
        const result = getNewOrder(tasks, 'id1', 'id2');
        expect(result).toEqual(6.0);
    });
    test('3 becomes 1', () => {
        const tasks = [ { id: 'id1', order: 0.5 },{ id: 'id2', order: 5.0 }, { id: 'id3', order: 7.0 } ];
        const result = getNewOrder(tasks, 'id3', 'id1');
        expect(result).toEqual(0.25);
    });
    test('1 becomes 3', () => {
        const tasks = [ { id: 'id1', order: 0.5 },{ id: 'id2', order: 5.0 }, { id: 'id3', order: 7.0 } ];
        const result = getNewOrder(tasks, 'id1', 'id3');
        expect(result).toEqual(8);
    })
});

describe('taskCompareOrder', () => {
    test('compare sur order seul, sans regarder le créneau', () => {
        expect(taskCompareOrder({ order: 1, slotExpr: 'this_week vendredi' }, { order: 2, slotExpr: 'this_week lundi' })).toBe(-1)
        expect(taskCompareOrder({ order: 3 }, { order: 2 })).toBe(1)
        expect(taskCompareOrder({ order: 2 }, { order: 2 })).toBe(0)
    })
    test('order nul ou absent vaut 999 : après les tâches ordonnées', () => {
        expect(taskCompareOrder({ order: null }, { order: 5 })).toBe(1)
        expect(taskCompareOrder({}, { order: 5 })).toBe(1)
        expect(taskCompareOrder({ order: 5 }, { order: undefined })).toBe(-1)
        expect(taskCompareOrder({ order: null }, {})).toBe(0)
    })
    test('order 0 est un vrai ordre : avant les tâches ordonnées', () => {
        expect(taskCompareOrder({ order: 0 }, { order: 1 })).toBe(-1)
    })
    test('trie une liste : les tâches sans order en fin', () => {
        const tasks = [{ id: 'a', order: null }, { id: 'b', order: 2 }, { id: 'c', order: 1 }]
        expect(tasks.sort(taskCompareOrder).map(t => t.id)).toEqual(['c', 'b', 'a'])
    })
})

describe('getTaskMovePatches', () => {
    // tâches affichées, déjà triées (créneau puis order) ; même créneau sauf mention
    const S = 'this_week jeudi'
    const t = (id, order, slotExpr = S) => ({ id, order, slotExpr })

    describe('place disponible : une seule écriture', () => {
        test('descendre : se place après la cible, entre cible et suivant', () => {
            const tasks = [t('a', 1), t('b', 2), t('c', 4)]
            expect(getTaskMovePatches(tasks, 'a', 'b')).toEqual([{ id: 'a', order: 3 }])
        })
        test('monter : se place avant la cible, entre précédent et cible', () => {
            const tasks = [t('a', 1), t('b', 2), t('c', 4)]
            expect(getTaskMovePatches(tasks, 'c', 'b')).toEqual([{ id: 'c', order: 1.5 }])
        })
        test('descendre en dernière position : cible + 1', () => {
            const tasks = [t('a', 1), t('b', 2), t('c', 4)]
            expect(getTaskMovePatches(tasks, 'a', 'c')).toEqual([{ id: 'a', order: 5 }])
        })
        test('monter en première position : cible - 1 (gère order 0)', () => {
            const tasks = [t('a', 0), t('b', 2), t('c', 4)]
            expect(getTaskMovePatches(tasks, 'c', 'a')).toEqual([{ id: 'c', order: -1 }])
        })
        test('order 0 comme voisin est un vrai ordre, pas une absence', () => {
            const tasks = [t('a', 0), t('b', 2), t('c', 4)]
            expect(getTaskMovePatches(tasks, 'c', 'b')).toEqual([{ id: 'c', order: 1 }])
        })
        test('ignore les tâches d\'un autre créneau pour trouver le voisin', () => {
            const tasks = [t('a', 1), t('x', 2, 'this_week vendredi'), t('b', 3), t('c', 10)]
            // a descend sur b : voisin suivant dans le même créneau = c, x est ignoré
            expect(getTaskMovePatches(tasks, 'a', 'b')).toEqual([{ id: 'a', order: 6.5 }])
        })
        test('monter sur la première tâche d\'un créneau à deux tâches : cible - 1', () => {
            const tasks = [t('a', 1), t('b', 2)]
            expect(getTaskMovePatches(tasks, 'b', 'a')).toEqual([{ id: 'b', order: 0 }])
        })
        test('order nul : descendre en dernière position donne 999 + 1', () => {
            const tasks = [t('a', 1), t('b', null), t('c', undefined)]
            expect(getTaskMovePatches(tasks, 'a', 'c')).toEqual([{ id: 'a', order: 1000 }])
        })
    })

    describe('tâches sans order en bout de créneau : une seule écriture', () => {
        test('descendre en dernière position : 999 + 1', () => {
            const tasks = [t('a', null), t('b', null), t('c', undefined)]
            expect(getTaskMovePatches(tasks, 'a', 'c')).toEqual([{ id: 'a', order: 1000 }])
        })
        test('monter en première position : 999 - 1', () => {
            const tasks = [t('a', null), t('b', null), t('c', null)]
            expect(getTaskMovePatches(tasks, 'c', 'a')).toEqual([{ id: 'c', order: 998 }])
        })
    })

    describe('pas de place (voisin ex aequo avec la cible) : renumérotation des tâches du créneau', () => {
        test('monter entre deux tâches sans order : toutes numérotées dans l\'ordre obtenu', () => {
            const tasks = [t('a', null), t('b', null), t('c', undefined)]
            // c monte sur b : voisin a ex aequo avec b → ordre obtenu a, c, b
            expect(getTaskMovePatches(tasks, 'c', 'b')).toEqual([
                { id: 'a', order: 1 }, { id: 'c', order: 2 }, { id: 'b', order: 3 } ])
        })
        test('descendre entre deux tâches sans order', () => {
            const tasks = [t('a', 1), t('b', null), t('c', null)]
            // a descend sur b : voisin c ex aequo avec b → ordre obtenu b, a, c
            expect(getTaskMovePatches(tasks, 'a', 'b')).toEqual([
                { id: 'b', order: 1 }, { id: 'a', order: 2 }, { id: 'c', order: 3 } ])
        })
        test('order identiques non nuls : même renumérotation', () => {
            const tasks = [t('a', 5), t('b', 5), t('c', 5)]
            expect(getTaskMovePatches(tasks, 'a', 'b')).toEqual([
                { id: 'b', order: 1 }, { id: 'a', order: 2 }, { id: 'c', order: 3 } ])
        })
        test('n\'écrit que les tâches dont l\'order change', () => {
            const tasks = [t('x', 1), t('a', 2), t('b', 2), t('c', 2)]
            // a descend sur b : voisin c ex aequo → ordre obtenu x, b, a, c = 1, 2, 3, 4 ; x et b valent déjà 1 et 2
            expect(getTaskMovePatches(tasks, 'a', 'b')).toEqual([
                { id: 'a', order: 3 }, { id: 'c', order: 4 } ])
        })
        test('la renumérotation ne touche que le créneau de la tâche', () => {
            const tasks = [t('a', null), t('x', null, 'this_week vendredi'), t('b', null), t('c', null)]
            expect(getTaskMovePatches(tasks, 'a', 'b')).toEqual([
                { id: 'b', order: 1 }, { id: 'a', order: 2 }, { id: 'c', order: 3 } ])
        })
        test.each([null, ''])('tâches sans créneau (slotExpr %s) et sans order', (empty) => {
            const tasks = [t('a', null, empty), t('b', null, empty), t('c', null, empty)]
            expect(getTaskMovePatches(tasks, 'c', 'b')).toEqual([
                { id: 'a', order: 1 }, { id: 'c', order: 2 }, { id: 'b', order: 3 } ])
        })
    })

    describe('tâches sans créneau avec order', () => {
        test.each([null, ''])('slotExpr %s : réordonnables', (empty) => {
            const tasks = [t('a', 1, empty), t('b', 2, empty), t('c', 4, empty)]
            expect(getTaskMovePatches(tasks, 'c', 'a')).toEqual([{ id: 'c', order: 0 }])
            expect(getTaskMovePatches(tasks, 'a', 'b')).toEqual([{ id: 'a', order: 3 }])
        })
        test('tâche sans créneau et tâche avec créneau : créneaux différents, aucune écriture', () => {
            const tasks = [t('a', 1, null), t('b', 2)]
            expect(getTaskMovePatches(tasks, 'a', 'b')).toEqual([])
        })
    })

    describe('drop invalide : aucune écriture', () => {
        test('cible d\'un autre créneau', () => {
            const tasks = [t('a', 1), t('x', 2, 'this_week vendredi')]
            expect(getTaskMovePatches(tasks, 'a', 'x')).toEqual([])
        })
        test('cible absente de la liste (autre groupe)', () => {
            const tasks = [t('a', 1), t('b', 2)]
            expect(getTaskMovePatches(tasks, 'a', 'inconnu')).toEqual([])
        })
        test('active absente de la liste', () => {
            const tasks = [t('a', 1), t('b', 2)]
            expect(getTaskMovePatches(tasks, 'inconnu', 'b')).toEqual([])
        })
        test('drop sur soi-même', () => {
            const tasks = [t('a', 1), t('b', 2)]
            expect(getTaskMovePatches(tasks, 'a', 'a')).toEqual([])
        })
    })
})

describe('isTaskImprecise', () => {
    // date mockée : mercredi 2023-12-20 → this_month, this_week
    const t = (slotExpr) => ({ slotExpr })

    describe('sans levelMaxIncluded (vue complète)', () => {
        test('this_month → imprecise', () => {
            expect(isTaskImprecise(t('this_month'), null)).toBe(true)
        })
        test('this_month this_week → imprecise', () => {
            expect(isTaskImprecise(t('this_month this_week'), null)).toBe(true)
        })
        test('this_month this_week mercredi → imprecise', () => {
            expect(isTaskImprecise(t('this_month this_week mercredi'), null)).toBe(true)
        })
        test('this_month this_week mercredi matin (heure) → non imprecise', () => {
            expect(isTaskImprecise(t('this_month this_week mercredi matin'), null)).toBe(false)
        })
        test('this_month next_week → non imprecise (hors branche this_week)', () => {
            expect(isTaskImprecise(t('this_month next_week'), null)).toBe(false)
        })
        test('next_month → non imprecise', () => {
            expect(isTaskImprecise(t('next_month'), null)).toBe(false)
        })
    })

    describe('avec levelMaxIncluded', () => {
        test('this_month avec levelMaxIncluded=1 → imprecise', () => {
            expect(isTaskImprecise(t('this_month'), 1)).toBe(true)
        })
        test('this_month this_week avec levelMaxIncluded=1 → non imprecise (niveau > max)', () => {
            expect(isTaskImprecise(t('this_month this_week'), 1)).toBe(false)
        })
        test('this_month this_week avec levelMaxIncluded=2 → imprecise', () => {
            expect(isTaskImprecise(t('this_month this_week'), 2)).toBe(true)
        })
        test('this_month this_week mercredi avec levelMaxIncluded=2 → non imprecise (niveau > max)', () => {
            expect(isTaskImprecise(t('this_month this_week mercredi'), 2)).toBe(false)
        })
    })

    describe('taskHasRelatifPresentDay — C2b-bis', () => {
        const t = slotExpr => ({ slotExpr })
        test('today → true', () => expect(taskHasRelatifPresentDay(t('today'))).toBe(true))
        test('tomorrow → true', () => expect(taskHasRelatifPresentDay(t('tomorrow'))).toBe(true))
        test('today matin → true', () => expect(taskHasRelatifPresentDay(t('today matin'))).toBe(true))
        test('every 1 today → true (tâche répétante)', () => expect(taskHasRelatifPresentDay(t('every 1 today'))).toBe(true))
        test('this_week mardi → false', () => expect(taskHasRelatifPresentDay(t('this_week mardi'))).toBe(false))
        test('this_week seul → false', () => expect(taskHasRelatifPresentDay(t('this_week'))).toBe(false))
        test('this_month seul → false', () => expect(taskHasRelatifPresentDay(t('this_month'))).toBe(false))
    })

    describe('taskHasPathWithoutWeekDay (au moins un créneau sans jour précis)', () => {
        const t = slotExpr => ({ slotExpr })
        test('this_week → true', () => expect(taskHasPathWithoutWeekDay(t('this_week'))).toBe(true))
        test('today → true', () => expect(taskHasPathWithoutWeekDay(t('today'))).toBe(true))
        test('tomorrow → true', () => expect(taskHasPathWithoutWeekDay(t('tomorrow'))).toBe(true))
        test('this_month → true', () => expect(taskHasPathWithoutWeekDay(t('this_month'))).toBe(true))
        test('next_week → true', () => expect(taskHasPathWithoutWeekDay(t('next_week'))).toBe(true))
        test('today aprem → true (heure ne disqualifie pas)', () => expect(taskHasPathWithoutWeekDay(t('today aprem'))).toBe(true))
        test('today jeudi → true (multi : alternative today)', () => expect(taskHasPathWithoutWeekDay(t('today jeudi'))).toBe(true))
        test('every 1 today → true', () => expect(taskHasPathWithoutWeekDay(t('every 1 today'))).toBe(true))
        test('this_week mardi → false (mardi sur le chemin)', () => expect(taskHasPathWithoutWeekDay(t('this_week mardi'))).toBe(false))
        test('next_week mercredi → false', () => expect(taskHasPathWithoutWeekDay(t('next_week mercredi'))).toBe(false))
        test('mercredi aprem → false (mercredi sur le chemin)', () => expect(taskHasPathWithoutWeekDay(t('mercredi aprem'))).toBe(false))
        test('mercredi jeudi → false (multi sans alternative sans weekday)', () => expect(taskHasPathWithoutWeekDay(t('mercredi jeudi'))).toBe(false))
        test('lundi seul → false (relatifParent)', () => expect(taskHasPathWithoutWeekDay(t('lundi'))).toBe(false))
    })

    describe('taskHasRelatifParentDay (routage vue tree/list)', () => {
        const task = slotExpr => ({ slotExpr })
        test('this_week mardi → true', () => {
            expect(taskHasRelatifParentDay(task('this_week mardi'))).toBe(true)
        })
        test('every 1 this_week mardi → true', () => {
            expect(taskHasRelatifParentDay(task('every 1 this_week mardi'))).toBe(true)
        })
        test('today → false', () => {
            expect(taskHasRelatifParentDay(task('today'))).toBe(false)
        })
        test('today matin → false', () => {
            expect(taskHasRelatifParentDay(task('today matin'))).toBe(false)
        })
        test('this_week seul → false', () => {
            expect(taskHasRelatifParentDay(task('this_week'))).toBe(false)
        })
        test('today vendredi → true (mixte)', () => {
            expect(taskHasRelatifParentDay(task('today vendredi'))).toBe(true)
        })
    })

    describe('routage tree/list — partition v2', () => {
        const t = slotExpr => ({ slotExpr })
        const forTree = t => taskHasRelatifParentDay(t)
        const forList = t => !taskHasRelatifParentDay(t) || taskHasRelatifPresentDay(t)

        test('this_week lundi → tree uniquement', () => {
            const task = t('this_week lundi')
            expect(forTree(task)).toBe(true)
            expect(forList(task)).toBe(false)
        })
        test('today → list uniquement', () => {
            const task = t('today')
            expect(forTree(task)).toBe(false)
            expect(forList(task)).toBe(true)
        })
        test('this_week seul → list uniquement', () => {
            const task = t('this_week')
            expect(forTree(task)).toBe(false)
            expect(forList(task)).toBe(true)
        })
        test('this_month seul → list uniquement', () => {
            const task = t('this_month')
            expect(forTree(task)).toBe(false)
            expect(forList(task)).toBe(true)
        })
        test('today vendredi → les deux vues (tâche mixte)', () => {
            const task = t('today vendredi')
            expect(forTree(task)).toBe(true)
            expect(forList(task)).toBe(true)
        })
    })

    describe('taskRelativePresentToParent — C2b projection tree', () => {
        // mock date : vendredi 2025-01-03 (isoWeek 1, isoWeekYear 2025)
        beforeEach(() => {
            vi.useFakeTimers()
            vi.setSystemTime(new Date(2025, 0, 3, 13, 35, 45))
        })
        afterEach(() => vi.useRealTimers())

        // snapDates explicites (today = vendredi)
        const snapDates = [
            { slotid: 'this_month', date: '2025-01' },
            { slotid: 'this_week',  date: '2024-12-30' },
            { slotid: 'today',      date: '2025-01-03' },
        ]
        // snapDates avec today = jeudi (pour tester tomorrow → vendredi)
        const snapDatesThursday = [
            { slotid: 'this_month', date: '2025-01' },
            { slotid: 'this_week',  date: '2024-12-30' },
            { slotid: 'today',      date: '2025-01-02' },
        ]
        // snapDates sans today (Phase E pas encore faite) + this_week périmée — cas réel de prod
        const snapDatesStaleWeek = [
            { slotid: 'this_month', date: '2025-01' },
            { slotid: 'this_week',  date: '2024-12-23' },  // lundi semaine PRÉCÉDENTE
            // pas de 'today' en base avant Phase E
        ]
        const t = slotExpr => ({ slotExpr, status: 'A faire', title: 'test' })

        test('today (vendredi) → vendredi this_week', () => {
            expect(taskRelativePresentToParent(t('today'), snapDates).slotExpr)
                .toBe('this_month this_week vendredi')
        })
        test('today matin → vendredi matin this_week', () => {
            expect(taskRelativePresentToParent(t('today matin'), snapDates).slotExpr)
                .toBe('this_month this_week vendredi matin')
        })
        test('tomorrow (vendredi → samedi) → null (weekend)', () => {
            expect(taskRelativePresentToParent(t('tomorrow'), snapDates)).toBeNull()
        })
        test('tomorrow (jeudi → vendredi) → vendredi this_week', () => {
            expect(taskRelativePresentToParent(t('tomorrow'), snapDatesThursday).slotExpr)
                .toBe('this_month this_week vendredi')
        })
        test('snapDate this_week périmée → contexte basé sur moment() courant', () => {
            expect(taskRelativePresentToParent(t('today'), snapDatesStaleWeek).slotExpr)
                .toBe('this_month this_week vendredi')
        })
        test('tâche relatifParent (mardi) → null', () => {
            expect(taskRelativePresentToParent(t('this_week mardi'), snapDates)).toBeNull()
        })
        test('tâche sans jour (this_week seul) → null', () => {
            expect(taskRelativePresentToParent(t('this_week'), snapDates)).toBeNull()
        })
        test('tâche mixte (lundi + today=jeudi) → phantom jeudi', () => {
            expect(taskRelativePresentToParent(t('this_month this_week lundi today'), snapDatesThursday).slotExpr)
                .toBe('this_month this_week jeudi')
        })
        test('les autres propriétés de la tâche sont préservées', () => {
            const result = taskRelativePresentToParent(t('today'), snapDates)
            expect(result.status).toBe('A faire')
            expect(result.title).toBe('test')
        })
        test('originalSlotExpr contient le slotExpr original', () => {
            const result = taskRelativePresentToParent(t('today'), snapDates)
            expect(result.originalSlotExpr).toBe('today')
        })
        test('invariant ?? t : tomorrow vendredi → null, fallback = tâche originale', () => {
            const task = t('tomorrow')
            // projection impossible (weekend) → null → l'appelant utilise ?? task
            const result = taskRelativePresentToParent(task, snapDates) ?? task
            expect(result).toBe(task)
        })
    })

    describe('taskRelativeParentToPresent — C2c', () => {
        // Fake timer : vendredi 2025-01-03 (isoWeekday=5, semaine du 2024-12-30)
        beforeEach(() => {
            vi.useFakeTimers()
            vi.setSystemTime(new Date(2025, 0, 3, 13, 35, 45))
        })
        afterEach(() => { vi.useRealTimers() })

        const t = slotExpr => ({ slotExpr, title: 'test', status: 'A faire' })

        // snapDates cohérents : today = vendredi 2025-01-03
        const snapDates = [
            { slotid: 'this_month', date: '2025-01' },
            { slotid: 'this_week',  date: '2024-12-30' },
            { slotid: 'today',      date: '2025-01-03' },
        ]
        // snapDates avec today = jeudi → vendredi = tomorrow
        const snapDatesThursday = [
            { slotid: 'this_month', date: '2025-01' },
            { slotid: 'this_week',  date: '2024-12-30' },
            { slotid: 'today',      date: '2025-01-02' },
        ]
        // snapDates sans today (avant Phase E)
        const snapDatesStaleWeek = [
            { slotid: 'this_month', date: '2024-12' },
            { slotid: 'this_week',  date: '2024-12-23' },
        ]

        test('vendredi (= today) → today', () => {
            expect(taskRelativeParentToPresent(t('this_week vendredi'), snapDates).slotExpr)
                .toBe('today')
        })
        test('vendredi matin (= today) → today matin (heure préservée)', () => {
            expect(taskRelativeParentToPresent(t('this_week vendredi matin'), snapDates).slotExpr)
                .toBe('today matin')
        })
        test('vendredi (= tomorrow) → tomorrow', () => {
            expect(taskRelativeParentToPresent(t('this_week vendredi'), snapDatesThursday).slotExpr)
                .toBe('tomorrow')
        })
        test('jeudi (offset ≥2, ≠ today/tomorrow) → this_month this_week (troncature)', () => {
            expect(taskRelativeParentToPresent(t('this_week jeudi'), snapDates).slotExpr)
                .toBe('this_month this_week')
        })
        test('lundi (offset <0, ≠ today/tomorrow) → this_month this_week (troncature)', () => {
            expect(taskRelativeParentToPresent(t('this_month this_week lundi'), snapDates).slotExpr)
                .toBe('this_month this_week')
        })
        test('jeudi matin → this_month this_week (heure jetée au fallback)', () => {
            expect(taskRelativeParentToPresent(t('this_week jeudi matin'), snapDates).slotExpr)
                .toBe('this_month this_week')
        })
        test('fallback : originalSlotExpr préservé', () => {
            expect(taskRelativeParentToPresent(t('this_week jeudi'), snapDates).originalSlotExpr)
                .toBe('this_week jeudi')
        })
        test('today (pas de relatifParent) → null', () => {
            expect(taskRelativeParentToPresent(t('today'), snapDates)).toBeNull()
        })
        test('next_week vendredi (today=vendredi) → next_week, PAS today (projection seulement depuis this_week)', () => {
            expect(taskRelativeParentToPresent(t('next_week vendredi'), snapDates).slotExpr)
                .toBe('this_month next_week')
        })
        test('next_week vendredi matin (today=vendredi) → next_week (heure jetée), PAS today matin', () => {
            expect(taskRelativeParentToPresent(t('next_week vendredi matin'), snapDates).slotExpr)
                .toBe('this_month next_week')
        })
        test('snapDate périmée (sans today) → getDefaultDates() → vendredi = today', () => {
            expect(taskRelativeParentToPresent(t('this_week vendredi'), snapDatesStaleWeek).slotExpr)
                .toBe('today')
        })
        test('les autres propriétés de la tâche sont préservées', () => {
            const result = taskRelativeParentToPresent(t('this_week vendredi'), snapDates)
            expect(result.status).toBe('A faire')
            expect(result.title).toBe('test')
        })
        test('originalSlotExpr contient le slotExpr original', () => {
            const result = taskRelativeParentToPresent(t('this_week vendredi'), snapDates)
            expect(result.originalSlotExpr).toBe('this_week vendredi')
        })
    })

    describe('getListTasks — partition vue list', () => {
        // Fake timer : vendredi 2025-01-03 (today = vendredi)
        beforeEach(() => {
            vi.useFakeTimers()
            vi.setSystemTime(new Date(2025, 0, 3, 13, 35, 45))
        })
        afterEach(() => { vi.useRealTimers() })

        const t = slotExpr => ({ slotExpr, title: slotExpr, status: 'A faire' })
        const snapDates = [
            { slotid: 'this_month', date: '2025-01' },
            { slotid: 'this_week',  date: '2024-12-30' },
            { slotid: 'today',      date: '2025-01-03' },
        ]
        const exprs = list => list.map(t => t.slotExpr).sort()

        const tasks = [
            t('today'),              // relatifPresent pur
            t('today vendredi'),     // mixte
            t('this_week'),          // imprécis
            t('this_week vendredi'), // relatifParent = today
            t('this_week lundi'),    // relatifParent offset <0
        ]

        test('includeWeekDays absent → base seule (pas de relatifParent pur)', () => {
            const result = getListTasks(tasks, {}, snapDates)
            expect(exprs(result)).toEqual(['this_week', 'today', 'today vendredi'])
        })

        test('includeWeekDays true → ajoute vendredi (→today) et lundi (→this_month this_week)', () => {
            const result = getListTasks(tasks, { includeWeekDays: true }, snapDates)
            expect(exprs(result)).toEqual([
                'this_month this_week', // this_week lundi tronqué
                'this_week',
                'today',                // base
                'today',                // this_week vendredi projeté
                'today vendredi',
            ])
        })

        test('includeWeekDays true → la tâche mixte n\'est pas dupliquée', () => {
            const result = getListTasks(tasks, { includeWeekDays: true }, snapDates)
            expect(result.filter(t => t.slotExpr === 'today vendredi')).toHaveLength(1)
        })

        test('projection préserve originalSlotExpr', () => {
            const result = getListTasks([t('this_week lundi')], { includeWeekDays: true }, snapDates)
            expect(result[0].originalSlotExpr).toBe('this_week lundi')
        })
    })

    describe('getListTasksFiltered — projection puis filtre (synchro panels)', () => {
        // Fake timer : vendredi 2025-01-03 (today = vendredi)
        beforeEach(() => {
            vi.useFakeTimers()
            vi.setSystemTime(new Date(2025, 0, 3, 13, 35, 45))
        })
        afterEach(() => { vi.useRealTimers() })

        const t = slotExpr => ({ slotExpr, title: slotExpr, status: 'A faire' })
        const snapDates = [
            { slotid: 'this_month', date: '2025-01' },
            { slotid: 'this_week',  date: '2024-12-30' },
            { slotid: 'today',      date: '2025-01-03' },
        ]
        const exprs = list => list.map(t => t.slotExpr).sort()

        const tasks = [
            t('today'),              // directement today
            t('this_week vendredi'), // relatifParent = today → projeté en today
            t('this_week lundi'),    // relatifParent passé
        ]
        const conf = { view: 'list', includeWeekDays: true }
        const filterToday = { expression: 'today' }

        test('filtre today : la tâche projetée (vendredi→today) reste visible', () => {
            const result = getListTasksFiltered(tasks, conf, filterToday, snapDates)
            // les deux tâches qui tombent sur today : la directe + la projetée
            expect(result.filter(x => x.slotExpr === 'today')).toHaveLength(2)
        })

        test('filtre today : la tâche directement today reste visible', () => {
            const result = getListTasksFiltered(tasks, conf, filterToday, snapDates)
            expect(result.some(x => x.slotExpr === 'today' && !x.originalSlotExpr)).toBe(true)
        })

        test('la tâche projetée garde son originalSlotExpr', () => {
            const result = getListTasksFiltered(tasks, conf, filterToday, snapDates)
            const projected = result.find(x => x.originalSlotExpr === 'this_week vendredi')
            expect(projected).toBeDefined()
            expect(projected.slotExpr).toBe('today')
        })

        test('vue tree : pas de projection, filtre sur slotExpr brut', () => {
            const result = getListTasksFiltered(tasks, { view: 'tree', includeWeekDays: true }, filterToday, snapDates)
            // seule la tâche directement today matche (pas de projection)
            expect(exprs(result)).toEqual(['today'])
        })

        test('filtre slot vendredi = filtre slot today quand today est vendredi', () => {
            const filterVendredi = { slot: 'this_month this_week vendredi' }
            const filterTodaySlot = { slot: 'this_month this_week today' }
            const resultVendredi = getListTasksFiltered(tasks, conf, filterVendredi, snapDates)
            const resultToday    = getListTasksFiltered(tasks, conf, filterTodaySlot, snapDates)
            expect(resultVendredi).toHaveLength(resultToday.length)
            expect(exprs(resultVendredi)).toEqual(exprs(resultToday))
        })
    })
});
