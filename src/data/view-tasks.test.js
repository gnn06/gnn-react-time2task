import { describe, test, expect } from 'vitest';
import { normalizeTasks } from './view-tasks';
import { branchToExpr } from './slot-branch';

const t = (id, slotExpr) => ({ id, slotExpr });
// alternatives lisibles : expressions complètes
const exprs = (normalized) => normalized.map(n => [n.task.id, n.alternatives.map(branchToExpr)]);

const EQ_WED = { today: 'mercredi', tomorrow: 'jeudi' };

describe('normalizeTasks — étape A du pipeline des vues (une tâche → ses alternatives, une fois)', () => {
    test('tâche simple : une alternative, complétée', () => {
        expect(exprs(normalizeTasks([t(1, 'this_week mardi')]))).toEqual([
            [1, ['this_month this_week mardi']],
        ]);
    });

    test('tâche multiple : une alternative par créneau', () => {
        expect(exprs(normalizeTasks([t(1, 'this_week mardi | this_week jeudi aprem')]))).toEqual([
            [1, ['this_month this_week mardi', 'this_month this_week jeudi aprem']],
        ]);
    });

    test('la tâche d\'origine est conservée telle quelle', () => {
        const task = t(1, 'today');
        expect(normalizeTasks([task])[0].task).toBe(task);
    });

    test('créneau illisible ou vide : aucune alternative', () => {
        expect(exprs(normalizeTasks([t(1, '')]))).toEqual([[1, []]]);
    });

    describe('alternatives imbriquées : seule la plus précise reste (affiner remplace)', () => {
        test('this_week | this_week vendredi → this_week vendredi', () => {
            expect(exprs(normalizeTasks([t(1, 'this_week | this_week vendredi')]))).toEqual([
                [1, ['this_month this_week vendredi']],
            ]);
        });

        test('l\'ordre n\'importe pas : this_week vendredi | this_week → this_week vendredi', () => {
            expect(exprs(normalizeTasks([t(1, 'this_week vendredi | this_week')]))).toEqual([
                [1, ['this_month this_week vendredi']],
            ]);
        });

        test('un parent de plusieurs jours : il disparaît, les jours restent', () => {
            expect(exprs(normalizeTasks([t(1, 'this_week | this_week lundi | this_week mardi')]))).toEqual([
                [1, ['this_month this_week lundi', 'this_month this_week mardi']],
            ]);
        });

        test('sur plusieurs niveaux : this_week | this_week mardi | this_week mardi aprem → this_week mardi aprem', () => {
            expect(exprs(normalizeTasks([t(1, 'this_week | this_week mardi | this_week mardi aprem')]))).toEqual([
                [1, ['this_month this_week mardi aprem']],
            ]);
        });

        test('créneaux disjoints : tous gardés', () => {
            expect(exprs(normalizeTasks([t(1, 'this_week lundi | next_week mardi')]))).toEqual([
                [1, ['this_month this_week lundi', 'this_month next_week mardi']],
            ]);
        });

        test('créneaux égaux : un seul gardé', () => {
            expect(exprs(normalizeTasks([t(1, 'this_week mardi | this_week mardi')]))).toEqual([
                [1, ['this_month this_week mardi']],
            ]);
        });

        test('fusion today : today | this_week mercredi deviennent égaux, un seul gardé ; sans table, deux', () => {
            expect(exprs(normalizeTasks([t(1, 'today | this_week mercredi')], { dayEquivalence: EQ_WED }))).toEqual([
                [1, ['this_month this_week mercredi']],
            ]);
            expect(exprs(normalizeTasks([t(1, 'today | this_week mercredi')]))[0][1]).toHaveLength(2);
        });

        test('désactivé retiré d\'abord : this_week | disable this_week mardi → this_week', () => {
            expect(exprs(normalizeTasks([t(1, 'this_week | disable this_week mardi')]))).toEqual([
                [1, ['this_month this_week']],
            ]);
        });
    });

    describe('alternatives désactivées (disable)', () => {
        test('tâche simple désactivée : garde son créneau, placée comme une tâche active (vérité unique)', () => {
            expect(exprs(normalizeTasks([t(1, 'disable this_week mardi')]))).toEqual([[1, ['this_month this_week mardi']]]);
        });

        test('tâche multiple entièrement désactivée : garde tous ses créneaux', () => {
            expect(exprs(normalizeTasks([t(1, 'disable this_week lundi | disable this_week jeudi')]))).toEqual([
                [1, ['this_month this_week lundi', 'this_month this_week jeudi']],
            ]);
        });

        test('tâche multiple avec un créneau actif : seule l\'alternative désactivée est retirée', () => {
            expect(exprs(normalizeTasks([t(1, 'this_week lundi | disable this_week jeudi')]))).toEqual([
                [1, ['this_month this_week lundi']],
            ]);
        });
    });

    describe('fusion today', () => {
        test('table : today/tomorrow remplacés par leur weekday', () => {
            expect(exprs(normalizeTasks([t(1, 'today matin'), t(2, 'tomorrow')], { dayEquivalence: EQ_WED }))).toEqual([
                [1, ['this_month this_week mercredi matin']],
                [2, ['this_month this_week jeudi']],
            ]);
        });

        test('table vide : today/tomorrow conservés', () => {
            expect(exprs(normalizeTasks([t(1, 'today')], { dayEquivalence: {} }))).toEqual([
                [1, ['this_month this_week today']],
            ]);
        });
    });

    describe('filtre créneau', () => {
        test('tâche multiple : seules les alternatives liées au filtre (égales, contenues ou contenantes) restent', () => {
            expect(exprs(normalizeTasks([t(1, 'this_week mardi | this_week jeudi aprem | this_week vendredi | next_week')], {
                filterSlots: ['this_month this_week mardi aprem', 'this_month this_week jeudi', 'this_month this_week vendredi'],
            }))).toEqual([
                [1, ['this_month this_week mardi', 'this_month this_week jeudi aprem', 'this_month this_week vendredi']],
            ]);
        });

        test('tâche simple : inchangée, même hors filtre (le filtre de la liste a déjà décidé de sa visibilité)', () => {
            expect(exprs(normalizeTasks([t(1, 'this_week jeudi')], { filterSlots: ['this_month this_week mardi'] }))).toEqual([
                [1, ['this_month this_week jeudi']],
            ]);
        });

        test('filtre et tâche comparés après fusion : filtre today garde l\'alternative mercredi', () => {
            expect(exprs(normalizeTasks([t(1, 'this_week mercredi | this_week lundi')], {
                dayEquivalence: EQ_WED, filterSlots: ['today'],
            }))).toEqual([
                [1, ['this_month this_week mercredi']],
            ]);
        });

        test('sans filtre : toutes les alternatives', () => {
            expect(exprs(normalizeTasks([t(1, 'this_week mardi | this_week jeudi')], { filterSlots: [] }))).toEqual([
                [1, ['this_month this_week mardi', 'this_month this_week jeudi']],
            ]);
        });
    });
});
