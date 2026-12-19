import { vi, describe, test, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';

const snapDatesResult = { current: undefined };
vi.mock('../features/apiSlice', async (importOriginal) => ({
    ...(await importOriginal()),
    useGetSnapDatesQuery: () => ({ data: snapDatesResult.current }),
}));

import { useFusionWeekday } from './useFusionWeekday';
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
    return { store, ...renderHook(() => useFusionWeekday(), { wrapper }) };
};

describe('useFusionWeekday', () => {
    test('fusion activée (réglage de la conf de vue) : table calculée depuis les snapDates stockées', () => {
        snapDatesResult.current = SNAP_WED;
        const { result } = renderWithStore(true);
        expect(result.current).toEqual('mercredi');
    });

    test('fusion désactivée : null', () => {
        snapDatesResult.current = SNAP_WED;
        const { result } = renderWithStore(false);
        expect(result.current).toBeNull();
    });

    test('snapDates pas encore chargées : null (pas de fusion)', () => {
        snapDatesResult.current = undefined;
        const { result } = renderWithStore(true);
        expect(result.current).toBeNull();
    });

    test('même référence d\'un rendu à l\'autre tant que snapDates et réglage ne changent pas', () => {
        snapDatesResult.current = SNAP_WED;
        const { result, rerender } = renderWithStore(true);
        const first = result.current;
        rerender();
        expect(result.current).toBe(first);
    });
});
