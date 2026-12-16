import { describe, expect, test } from 'vitest'
import { Parser } from './parser'
import { branchToExpr, getBranchHash, branchComplete, branchApplyDayEquivalence } from './slot-branch'
import { slotCompare, isSlotEqualOrInclude, slotPathComplete } from './slot-expr'
import { getDate } from './slot-date'
import { IDizer } from '../utils/stringUtil'
import { getSlotIdIndex } from './slot-id'
import { getTaskNextSlotLabel } from './task'

// Décalage négatif (`today - 1`, corbeille de la veille) : cf. docs/yesterday.todo.md, étape 1.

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
