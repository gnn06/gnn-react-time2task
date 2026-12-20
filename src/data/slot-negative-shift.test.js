import { describe, expect, test } from 'vitest'
import { Parser } from './parser'
import { branchToExpr, getBranchHash, branchComplete, branchApplyDayEquivalence } from './slot-branch'
import { slotCompare, isSlotEqualOrInclude, slotPathComplete, slotExprAdd } from './slot-expr'
import { exprToSelection, selectionToExpr, selectionToggle } from './slot-selection'
import { treeToSelection, selectionShift, selectionMove } from './selection-tree'
import { branchToTree } from './tree'
import { getDate } from './slot-date'
import { IDizer } from '../utils/stringUtil'
import { getSlotIdIndex, getSlotIdNextPrev } from './slot-id'
import { getTaskNextSlotLabel, taskShiftFilter } from './task'

// Période précédente (`today - 1`, `this_week - 1`, `this_month - 1`) : cf. docs/slot-model-spec.md (§ 3, § 6, § 8).

const parse = (expr) => new Parser().parse(expr)

describe('parser : décalage négatif', () => {
    test('today - 1 → today, shift -1', () => {
        expect(parse('today - 1')).toEqual({ type: 'branch', value: ['today'], shift: -1 })
    })

    test('today - 1 aprem : même forme que today + 1 aprem, décalage négatif', () => {
        const plus = parse('today + 1 aprem')
        expect(parse('today - 1 aprem')).toEqual(JSON.parse(JSON.stringify(plus).replace('"shift":1', '"shift":-1')))
    })

    test('tomorrow - 1 est lisible', () => {
        expect(parse('tomorrow - 1')).toEqual({ type: 'branch', value: ['tomorrow'], shift: -1 })
    })
})

describe('branchToExpr : décalage négatif', () => {
    test.each([
        ['today - 1', 'today - 1'],
        ['today - 1 aprem', 'today - 1 aprem'],
        ['this_month this_week today - 1', 'this_month this_week today - 1'],
        ['this_week - 1', 'this_week - 1'],
        ['tomorrow - 1', 'today'],
        ['next_week - 1', 'this_week'],
        ['tomorrow - 2', 'today - 1'],
        ['following_week - 3', 'this_week - 1'],
        ['next_month - 2', 'this_month - 1'],
    ])('%s → %s', (expr, expected) => {
        expect(branchToExpr(parse(expr))).toBe(expected)
    })
})

describe('chemin complet et hash', () => {
    test('slotPathComplete(today - 1) → this_month this_week today - 1', () => {
        expect(slotPathComplete('today - 1')).toBe('this_month this_week today - 1')
    })

    test('getBranchHash garde le signe', () => {
        expect(getBranchHash(parse('today - 1'))).toBe('today - 1')
    })

    test('IDizer garde today - 1 en un seul id', () => {
        expect(IDizer('this_week today - 1 aprem')).toEqual(['this_week', 'today - 1', 'aprem'])
        expect(IDizer('this_week today + 1')).toEqual(['this_week', 'today + 1'])
    })
})

describe('tri : today - 1 < today < tomorrow', () => {
    test.each([
        ['today - 1', 'today'],
        ['today - 1', 'tomorrow'],
        ['today - 1', 'today matin'],
        ['today - 1 aprem', 'today - 1'],
        ['today - 1', 'lundi'],
    ])('%s avant %s', (first, second) => {
        expect(slotCompare(first, second)).toBe(-1)
        expect(slotCompare(second, first)).toBe(1)
    })
})

describe('filtre', () => {
    test('le filtre this_week ramène today - 1', () => {
        expect(isSlotEqualOrInclude('this_month this_week today - 1', 'this_month this_week')).toBe(true)
        expect(isSlotEqualOrInclude('today - 1', 'this_week')).toBe(true)
    })

    test('le filtre today ne ramène pas today - 1, et inversement', () => {
        expect(isSlotEqualOrInclude('today - 1', 'today')).toBe(false)
        expect(isSlotEqualOrInclude('today', 'today - 1')).toBe(false)
    })

    test('le filtre par expression today - 1 ramène today - 1 aprem', () => {
        expect(isSlotEqualOrInclude('today - 1 aprem', 'today - 1')).toBe(true)
    })

    test('fusion (today = mercredi) : today - 1 équivaut à mardi, filtre dans les deux sens', () => {
        expect(isSlotEqualOrInclude('today - 1', 'today', false, 'mercredi')).toBe(false)
        expect(isSlotEqualOrInclude('today - 1', 'mardi', false, 'mercredi')).toBe(true)
        expect(isSlotEqualOrInclude('this_week mardi', 'today - 1', false, 'mercredi')).toBe(true)
        expect(isSlotEqualOrInclude('today - 1 aprem', 'mardi', false, 'mercredi')).toBe(true)
        expect(isSlotEqualOrInclude('today - 1', 'mercredi', false, 'mercredi')).toBe(false)
    })

    test('fusion : today - 1 remplacé par le weekday de la veille, décalage consommé', () => {
        expect(branchToExpr(branchApplyDayEquivalence(branchComplete(parse('today - 1 aprem')), 'mercredi')))
            .toBe('this_month this_week mardi aprem')
    })

    test('fusion un lundi : la veille tombe un dimanche, today - 1 reste tel quel', () => {
        expect(branchApplyDayEquivalence(branchComplete(parse('today - 1')), 'lundi'))
            .toEqual(branchComplete(parse('today - 1')))
        expect(isSlotEqualOrInclude('today - 1', 'lundi', false, 'lundi')).toBe(false)
    })
})

describe('vraie date', () => {
    const snapDates = [
        { slotid: 'this_month', date: '2025-01' },
        { slotid: 'this_week',  date: '2024-12-30' },
        { slotid: 'today',      date: '2025-01-03' },
    ]

    test('today - 1 → la veille', () => {
        expect(getDate({ id: 'today - 1' }, snapDates)).toBe('2025-01-02')
    })

    test('today + 1 inchangé', () => {
        expect(getDate({ id: 'today + 1' }, snapDates)).toBe('2025-01-04')
    })
})

describe('variantes : lecture du signe', () => {
    test('getSlotIdIndex lit le décalage négatif', () => {
        expect(getSlotIdIndex('today - 1')).toBe(-1)
        expect(getSlotIdIndex('this_week - 1')).toBe(-1)
        expect(getSlotIdIndex('today + 2')).toBe(2)
    })

    test('prochain créneau d\'une tâche today - 1 : aucun (la veille est passée)', () => {
        const snapDates = [
            { slotid: 'this_month', date: '2025-01' },
            { slotid: 'this_week',  date: '2024-12-30' },
            { slotid: 'today',      date: '2025-01-01' },
        ]
        expect(getTaskNextSlotLabel({ slotExpr: 'today - 1', status: 'A faire' }, snapDates)).toBeNull()
        expect(getTaskNextSlotLabel({ slotExpr: 'today - 1 aprem', status: 'A faire' }, snapDates)).toBeNull()
    })
})

describe('dépôt d\'une tâche today - 1 sur une case (slotExprAdd) : la case s\'ajoute, comme pour toute tâche', () => {
    test.each([
        ['today - 1', 'this_month this_week today', 'this_month this_week today - 1 today'],
        ['today - 1', 'this_month this_week tomorrow', 'this_month this_week today - 1 tomorrow'],
        ['today - 1', 'this_month this_week jeudi', 'this_month this_week today - 1 jeudi'],
        ['today - 1', 'this_month next_week', 'this_month this_week today - 1 next_week'],
        ['today - 1 aprem', 'this_month this_week tomorrow', 'this_month this_week today - 1 aprem tomorrow'],
    ])('%s déposée sur %s → %s', (expr, dest, expected) => {
        expect(slotExprAdd(expr, dest)).toBe(expected)
    })

    test('variante : un jour décalé n\'est plus confondu avec son ancre (tomorrow + 1 déposée sur tomorrow)', () => {
        expect(slotExprAdd('tomorrow + 1', 'this_month this_week tomorrow')).toBe('this_month this_week tomorrow + 1 tomorrow')
    })

    test('déposer sur la case today - 1 : ajout, comme sur toute case', () => {
        expect(slotExprAdd('today', 'this_month this_week today - 1')).toBe('this_month this_week today today - 1')
    })
})

describe('sélecteur de créneau ouvert sur une tâche today - 1 : today - 1 est sélectionné', () => {
    test('la sélection contient today - 1, avec ses sous-créneaux et les autres créneaux', () => {
        expect([...exprToSelection('today - 1').keys()]).toEqual(['this_month this_week today - 1'])
        expect([...exprToSelection('today - 1 aprem').keys()]).toEqual(['this_month this_week today - 1 aprem'])
        expect([...exprToSelection('this_week today - 1 vendredi').keys()])
            .toEqual(['this_month this_week today - 1', 'this_month this_week vendredi'])
    })

    test('cliquer today - 1 le décoche', () => {
        expect(selectionToExpr(selectionToggle(exprToSelection('today - 1'), 'this_month this_week today - 1'))).toBe('')
    })

    test('choisir un autre créneau l\'ajoute, comme pour toute tâche', () => {
        const selection = selectionToggle(exprToSelection('today - 1'), 'this_month this_week jeudi')
        expect(selectionToExpr(selection)).toBe('this_month this_week today - 1 jeudi')
    })

    test('variante : la sélection lit et écrit le signe d\'un décalage', () => {
        const selection = new Map([['this_month this_week today - 1', { selected: true }]])
        expect(selectionToExpr(selection)).toBe('this_month this_week today - 1')
        expect(treeToSelection(branchToTree(branchComplete(parse('today - 1'), 1))).map(([key]) => key))
            .toEqual(['this_month this_week today - 1'])
    })
})

describe('sélecteur : décaler ou glisser une case today - 1', () => {
    test('getSlotIdNextPrev lit le décalage négatif', () => {
        expect(getSlotIdNextPrev('today - 1', 1)).toBe('today')
        expect(getSlotIdNextPrev('today - 1', 2)).toBe('tomorrow')
        expect(getSlotIdNextPrev('today - 1', 3)).toBe('today + 2')  // = tomorrow + 1, comme getSlotIdNextPrev('today', 2)
    })

    test('flèche arrière sur today - 1 : reste today - 1, comme today reste today', () => {
        expect(getSlotIdNextPrev('today - 1', -1)).toBe('today - 1')
        expect(getSlotIdNextPrev('today', -1)).toBe('today')
    })

    test('flèche avant sur today - 1 → today', () => {
        const selection = new Map([['this_month this_week today - 1', { selected: true }]])
        expect([...selectionShift(selection, 'this_month this_week today - 1', 1).keys()]).toEqual(['this_month this_week today'])
    })

    test('glisser today - 1 sur today → today', () => {
        const selection = new Map([['this_month this_week today - 1 aprem', { selected: true }]])
        expect([...selectionMove(selection, 'this_month this_week today - 1', 'this_month this_week today').keys()])
            .toEqual(['this_month this_week today aprem'])
    })
})

describe('roulement « Démarrer Jour » : today → today - 1, plancher', () => {
    const roll = (slotExpr, level = 'day', status = 'A faire') => {
        const [shifted] = taskShiftFilter([{ id: 'a', slotExpr, status }], level)
        return shifted ? shifted.slotExpr : slotExpr
    }

    test.each([
        ['today', 'today - 1'],
        ['today aprem', 'today - 1 aprem'],
        ['this_week today', 'this_week today - 1'],
        ['this_month this_week today aprem', 'this_month this_week today - 1 aprem'],
        ['this_week today mardi', 'this_week today - 1 mardi'],
        ['disable today', 'disable today - 1'],
        ['tomorrow', 'today'],
        ['tomorrow aprem', 'today aprem'],
        ['tomorrow + 1', 'tomorrow'],
    ])('%s → %s', (expr, expected) => {
        expect(roll(expr)).toBe(expected)
    })

    test.each(['today - 1', 'today - 1 aprem', 'this_month this_week today - 1'])('plancher : %s reste tel quel', (expr) => {
        expect(taskShiftFilter([{ id: 'a', slotExpr: expr }], 'day')).toEqual([])
    })

    test('répétitions : every 2 today ne passe jamais en today - 1', () => {
        expect(roll('every 2 today')).not.toContain('- 1')
        expect(roll('every 1 today')).not.toContain('- 1')
        expect(roll('chaque today')).toBe('chaque today')
    })

    test('tâche faite : roule aussi', () => {
        expect(roll('today', 'day', 'Fait')).toBe('today - 1')
    })

    test('roulement semaine : today inchangé', () => {
        expect(roll('today', 'week')).toBe('today')
    })
})

describe('période précédente aux niveaux semaine et mois (this_week - 1, this_month - 1)', () => {
    const snapDates = [
        { slotid: 'this_month', date: '2025-01' },
        { slotid: 'this_week',  date: '2024-12-30' },
        { slotid: 'today',      date: '2025-01-01' },
    ]

    test('date : lundi de la semaine précédente, mois précédent', () => {
        expect(getDate({ id: 'this_week - 1' }, snapDates)).toBe('2024-12-23')
        expect(getDate({ id: 'this_month - 1' }, snapDates)).toBe('2024-12')
        expect(getDate({ id: 'this_week' }, snapDates)).toBe('2024-12-30')
        expect(getDate({ id: 'following_week + 1' }, snapDates)).toBe('2025-01-20')
    })

    test('date du joker week : la semaine courante', () => {
        expect(getDate({ id: 'week' }, snapDates)).toBe('2024-12-30')
    })

    test('date d\'un jour de la semaine précédente : dans sa semaine', () => {
        expect(getDate({ id: 'mardi', path: 'this_month this_week - 1 mardi' }, snapDates)).toBe('2024-12-24')
    })

    test.each([
        ['this_week - 1', 'this_week'],
        ['this_week - 1 vendredi', 'this_week lundi'],
        ['this_week - 1', 'this_week today'],
        ['this_month - 1', 'this_month'],
        ['this_month - 1', 'this_month this_week'],
    ])('tri : %s avant %s', (first, second) => {
        expect(slotCompare(first, second)).toBe(-1)
        expect(slotCompare(second, first)).toBe(1)
    })

    test('filtres : this_week ne ramène pas this_week - 1 ; this_month ramène this_month this_week - 1', () => {
        expect(isSlotEqualOrInclude('this_week - 1', 'this_week')).toBe(false)
        expect(isSlotEqualOrInclude('this_week - 1 mardi', 'this_week - 1')).toBe(true)
        expect(isSlotEqualOrInclude('this_month this_week - 1', 'this_month')).toBe(true)
        expect(isSlotEqualOrInclude('this_month - 1', 'this_month')).toBe(false)
    })

    test('sélecteur : flèche avant → l\'ancre, flèche arrière sans effet', () => {
        expect(getSlotIdNextPrev('this_week - 1', 1)).toBe('this_week')
        expect(getSlotIdNextPrev('this_month - 1', 1)).toBe('this_month')
        expect(getSlotIdNextPrev('this_week - 1', -1)).toBe('this_week - 1')
    })

    test('prochain créneau : aucun (période passée)', () => {
        for (const slotExpr of ['this_week - 1', 'this_week - 1 mardi', 'this_month - 1', 'this_month - 1 this_week'])
            expect(getTaskNextSlotLabel({ slotExpr, status: 'A faire' }, snapDates)).toBeNull()
    })
})

describe('roulement « Démarrer Semaine » et « Démarrer Mois » : ancre courante → - 1, plancher', () => {
    const roll = (slotExpr, level) => {
        const [shifted] = taskShiftFilter([{ id: 'a', slotExpr }], level)
        return shifted ? shifted.slotExpr : slotExpr
    }

    test.each([
        ['this_week', 'this_week - 1'],
        ['this_week mardi', 'this_week - 1 mardi'],
        ['this_week today', 'this_week - 1 today'],
        ['this_month this_week', 'this_month this_week - 1'],
        ['this_month this_week today aprem', 'this_month this_week - 1 today aprem'],
        ['this_week - 1', 'this_week - 1'],
        ['this_week - 1 mardi', 'this_week - 1 mardi'],
        ['next_week', 'this_week'],
        ['next_week mardi', 'this_week mardi'],
        ['today', 'today'],
    ])('semaine : %s → %s', (expr, expected) => {
        expect(roll(expr, 'week')).toBe(expected)
    })

    test.each([
        ['this_month', 'this_month - 1'],
        ['this_month this_week mardi', 'this_month - 1 this_week mardi'],
        ['this_month - 1', 'this_month - 1'],
        ['next_month', 'this_month'],
        ['next_month this_week', 'this_month this_week'],
    ])('mois : %s → %s', (expr, expected) => {
        expect(roll(expr, 'month')).toBe(expected)
    })

    test('répétitions : jamais - 1', () => {
        expect(roll('every 1 this_week', 'week')).not.toContain('- 1')
        expect(roll('every 1 this_week mardi', 'week')).not.toContain('- 1')
        expect(roll('every 1 this_month', 'month')).not.toContain('- 1')
        expect(roll('chaque this_week', 'week')).toBe('chaque this_week')
    })
})
