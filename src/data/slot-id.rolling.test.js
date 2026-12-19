import { describe, test, expect } from 'vitest';
import { rollingDayWeekday, rollingDayAt } from './slot-id';

// Correspondance jour glissant ↔ weekday, à partir du weekday de today (point unique : fusion today et colonnes).

describe('rollingDayWeekday — weekday où tombe un jour glissant', () => {
    test('today → le jour courant', () => {
        expect(rollingDayWeekday('today', 'mercredi')).toBe('mercredi');
        expect(rollingDayWeekday('today', 'lundi')).toBe('lundi');
        expect(rollingDayWeekday('today', 'vendredi')).toBe('vendredi');
    });
    test('tomorrow → le lendemain calendaire', () => {
        expect(rollingDayWeekday('tomorrow', 'mercredi')).toBe('jeudi');
        expect(rollingDayWeekday('tomorrow', 'lundi')).toBe('mardi');
    });
    test('jours décalés : tomorrow + n et today + n', () => {
        expect(rollingDayWeekday('tomorrow + 1', 'mercredi')).toBe('vendredi');
        expect(rollingDayWeekday('today + 2', 'mercredi')).toBe('vendredi');
        expect(rollingDayWeekday('tomorrow + 3', 'lundi')).toBe('vendredi');
    });
    test('hors lundi…vendredi (week-end, semaine suivante) : null', () => {
        expect(rollingDayWeekday('tomorrow', 'vendredi')).toBe(null);
        expect(rollingDayWeekday('tomorrow + 2', 'mercredi')).toBe(null);
        expect(rollingDayWeekday('today', 'samedi')).toBe(null);
        expect(rollingDayWeekday('today', 'dimanche')).toBe(null);
        expect(rollingDayWeekday('tomorrow', 'samedi')).toBe(null);
    });
    test('jour courant inconnu : null', () => {
        expect(rollingDayWeekday('today', null)).toBe(null);
        expect(rollingDayWeekday('today', '')).toBe(null);
    });
});

describe('rollingDayAt — jour glissant qui tombe un weekday (inverse, forme unique)', () => {
    test('today, tomorrow, tomorrow + n', () => {
        expect(rollingDayAt('mercredi', 'mercredi')).toBe('today');
        expect(rollingDayAt('jeudi', 'mercredi')).toBe('tomorrow');
        expect(rollingDayAt('vendredi', 'mercredi')).toBe('tomorrow + 1');
        expect(rollingDayAt('vendredi', 'lundi')).toBe('tomorrow + 3');
    });
    test('weekday avant today : null', () => {
        expect(rollingDayAt('lundi', 'mercredi')).toBe(null);
    });
    test('today le week-end ou inconnu : null', () => {
        expect(rollingDayAt('lundi', 'samedi')).toBe(null);
        expect(rollingDayAt('lundi', null)).toBe(null);
    });
    test('inverse de rollingDayWeekday', () => {
        for (const id of ['today', 'tomorrow', 'tomorrow + 1', 'tomorrow + 2']) {
            const weekday = rollingDayWeekday(id, 'mardi');
            expect(rollingDayAt(weekday, 'mardi')).toBe(id);
        }
    });
});

describe('rollingDayAt — la veille', () => {
    test('mardi un mercredi → today - 1', () => {
        expect(rollingDayAt('mardi', 'mercredi')).toBe('today - 1');
    });
    test('lundi un mercredi → aucun (avant la veille)', () => {
        expect(rollingDayAt('lundi', 'mercredi')).toBe(null);
    });
    test('vendredi un samedi → aucun (pas de fusion le week-end)', () => {
        expect(rollingDayAt('vendredi', 'samedi')).toBe(null);
    });
});

describe('rollingDayWeekday — décalage négatif (today - 1, la veille)', () => {
    test('today - 1 un mercredi → mardi', () => {
        expect(rollingDayWeekday('today - 1', 'mercredi')).toBe('mardi');
    });
    test('today - 1 un lundi → aucun (dimanche, week-end)', () => {
        expect(rollingDayWeekday('today - 1', 'lundi')).toBeNull();
    });
    test('today - 1 un samedi → vendredi', () => {
        expect(rollingDayWeekday('today - 1', 'samedi')).toBe('vendredi');
    });
});
