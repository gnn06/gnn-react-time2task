import { vi, describe, test, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';

const snapDatesResult = { current: undefined };
vi.mock('../features/apiSlice', async (importOriginal) => ({
    ...(await importOriginal()),
    useGetSnapDatesQuery: () => ({ data: snapDatesResult.current }),
}));

import { useDayEquivalence } from './useDayEquivalence';
import taskSlice, { setSlotViewFilterConfMergeToday } from '../features/taskSlice';

// this_week = lundi 2023-12-18 ; today = mercredi 2023-12-20
const SNAP_WED = [
    { slotid: 'this_week', date: '2023-12-18' },
    { slotid: 'today',     date: '2023-12-20' },
];

const renderWithStore = (mergeToday = true) => {
    const store = configureStore({ reducer: { tasks: taskSlice } });
    store.dispatch(setSlotViewFilterConfMergeToday({ mergeToday }));
    const wrapper = ({ children }) => <Provider store={store}>{children}</Provider>;
    return { store, ...renderHook(() => useDayEquivalence(), { wrapper }) };
};

describe('useDayEquivalence', () => {
    test('fusion activée (réglage de la conf de vue) : table calculée depuis les snapDates stockées', () => {
        snapDatesResult.current = SNAP_WED;
        const { result } = renderWithStore(true);
        expect(result.current).toEqual({ today: 'mercredi', tomorrow: 'jeudi' });
    });

    test('fusion désactivée : table vide', () => {
        snapDatesResult.current = SNAP_WED;
        const { result } = renderWithStore(false);
        expect(result.current).toEqual({});
    });

    test('snapDates pas encore chargées : table vide (pas de fusion)', () => {
        snapDatesResult.current = undefined;
        const { result } = renderWithStore(true);
        expect(result.current).toEqual({});
    });

    test('même référence d\'un rendu à l\'autre tant que snapDates et réglage ne changent pas', () => {
        snapDatesResult.current = SNAP_WED;
        const { result, rerender } = renderWithStore(true);
        const first = result.current;
        rerender();
        expect(result.current).toBe(first);
    });
});
