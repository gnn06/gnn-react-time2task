import { vi } from 'vitest';
import { Parser } from './parser';
import { branchApplyDayEquivalence, branchComplete, branchToExpr } from './slot-branch.js';

vi.useFakeTimers()
vi.setSystemTime(new Date('2023-12-20')) // mercredi

const parser = new Parser();
const EQ = 'mercredi';
const normalized = (expr, eq = EQ) => branchToExpr(branchApplyDayEquivalence(branchComplete(parser.parse(expr)), eq));

describe('branchApplyDayEquivalence — remplace today/tomorrow par leur weekday, en mémoire', () => {
    test.each([
        ['today',                'this_month this_week mercredi'],
        ['tomorrow',             'this_month this_week jeudi'],
        ['today matin (D3)',     'this_month this_week mercredi matin', 'today matin'],
        ['multi today + vendredi', 'this_month this_week mercredi this_month this_week vendredi', 'today vendredi'],
        ['multi sous préfixe commun', 'this_month this_week mercredi matin jeudi aprem', 'this_week today matin tomorrow aprem'],
        ['drapeau disable conservé', 'this_month this_week disable mercredi', 'disable today'],
        ['répétition conservée',  'this_month this_week every 2 mercredi', 'every 2 today'],
        ['weekday inchangé',      'this_month this_week mardi', 'mardi'],
        ['semaine inchangée',     'this_month next_week', 'next_week'],
    ])('%s', (_, expected, expr = _) => {
        expect(normalized(expr)).toBe(expected)
    })

    // Jours décalés : fusionnés avec le weekday où ils tombent (le décalage est consommé).
    test.each([
        ['tomorrow + 1',          'this_month this_week vendredi'],
        ['today + 2',             'this_month this_week vendredi'],
        ['tomorrow + 1 matin',    'this_month this_week vendredi matin'],
        ['this_week today + 2',   'this_month this_week vendredi'],
    ])('jour décalé %s → %s', (expr, expected) => {
        expect(normalized(expr)).toBe(expected)
    })

    test('jour décalé hors lundi…vendredi (tomorrow + 2 un mercredi = samedi) : inchangé', () => {
        expect(normalized('tomorrow + 2')).toBe('this_month this_week tomorrow + 2')
    })

    test('ancre décalée non glissante (following_week + 1) : inchangée', () => {
        expect(normalized('following_week + 1')).toBe('this_month following_week + 1')
    })

    test('id sans entrée dans la table (week-end) : inchangé', () => {
        expect(normalized('tomorrow', 'vendredi')).toBe('this_month this_week tomorrow')
    })

    test.each([['absent', undefined], ['vide', ''], ['null', null]])('jour de fusion %s : même arbre renvoyé (non-régression)', (_, eq) => {
        const tree = branchComplete(parser.parse('today matin'))
        expect(branchApplyDayEquivalence(tree, eq)).toBe(tree)
    })

    test('ne modifie pas l\'arbre d\'origine', () => {
        const tree = branchComplete(parser.parse('today jeudi'))
        const before = JSON.stringify(tree)
        branchApplyDayEquivalence(tree, EQ)
        expect(JSON.stringify(tree)).toBe(before)
    })

    test('branche indéfinie : indéfinie', () => {
        expect(branchApplyDayEquivalence(undefined, EQ)).toBeUndefined()
    })
})
