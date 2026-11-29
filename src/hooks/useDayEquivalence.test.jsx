import { vi, describe, test, expect } from 'vitest';
import { renderHook } from '@testing-library/react';

const snapDatesResult = { current: undefined };
vi.mock('../features/apiSlice', () => ({
    useGetSnapDatesQuery: () => ({ data: snapDatesResult.current }),
}));

import { useDayEquivalence, FUSION_TODAY_ENABLED } from './useDayEquivalence';

// this_week = lundi 2023-12-18 ; today = mercredi 2023-12-20
const SNAP_WED = [
    { slotid: 'this_week', date: '2023-12-18' },
    { slotid: 'today',     date: '2023-12-20' },
];

describe('useDayEquivalence', () => {
    test('fusion activée en dur pour l\'étape 2', () => {
        expect(FUSION_TODAY_ENABLED).toBe(true);
    });

    test('renvoie la table calculée depuis les snapDates stockées', () => {
        snapDatesResult.current = SNAP_WED;
        const { result } = renderHook(() => useDayEquivalence());
        expect(result.current).toEqual({ today: 'mercredi', tomorrow: 'jeudi' });
    });

    test('snapDates pas encore chargées : table vide (pas de fusion)', () => {
        snapDatesResult.current = undefined;
        const { result } = renderHook(() => useDayEquivalence());
        expect(result.current).toEqual({});
    });

    test('même référence d\'un rendu à l\'autre tant que les snapDates ne changent pas', () => {
        snapDatesResult.current = SNAP_WED;
        const { result, rerender } = renderHook(() => useDayEquivalence());
        const first = result.current;
        rerender();
        expect(result.current).toBe(first);
    });
});
