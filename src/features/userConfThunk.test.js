import { vi, describe, it, expect, beforeEach, afterEach, beforeAll, afterAll } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { saveUserConfThunk, restoreViewConfThunk } from './userConfThunk';
import taskSlice, { login, logout } from './taskSlice';

// Mock console.error to avoid noise in tests
const mockConsoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

// Mock the apiSlice module
vi.mock('./apiSlice', () => ({
    apiSlice: {
        endpoints: {
            upsertUserConf: {
                initiate: vi.fn()
            }
        },
        reducer: {},
        reducerPath: 'api',
        middleware: () => (next) => (action) => next(action)
    }
}));

// Import after mocking
import { apiSlice } from './apiSlice';
import { DEFAULT_CONF } from '../data/slot-view';

describe('restoreViewConfThunk', () => {
    const makeStore = () => configureStore({
        reducer: { tasks: taskSlice, [apiSlice.reducerPath]: apiSlice.reducer },
        middleware: (gdm) => gdm({ serializableCheck: false }).concat(apiSlice.middleware),
    });

    it('restaure la conf de vue depuis la valeur enveloppée { slotViewFilterConf }', async () => {
        const store = makeStore();
        const conf = { ...DEFAULT_CONF, view: 'tree', levelMaxIncluded: 2 };

        await store.dispatch(restoreViewConfThunk({ slotViewFilterConf: conf }));

        expect(store.getState().tasks.slotViewFilterConf).toEqual(conf);
    });

    it('accepte aussi une valeur non enveloppée', async () => {
        const store = makeStore();
        const conf = { ...DEFAULT_CONF, view: 'tree' };

        await store.dispatch(restoreViewConfThunk(conf));

        expect(store.getState().tasks.slotViewFilterConf).toEqual(conf);
    });

    it('conf ancienne sans mergeToday : fusion activée, champs manquants complétés par DEFAULT_CONF', async () => {
        const store = makeStore();
        await store.dispatch(restoreViewConfThunk({ slotViewFilterConf: { view: 'list', levelMaxIncluded: 3 } }));
        expect(store.getState().tasks.slotViewFilterConf).toEqual({ ...DEFAULT_CONF, view: 'list', levelMaxIncluded: 3, mergeToday: true });
    });

    it('mergeToday à false est conservé', async () => {
        const store = makeStore();
        await store.dispatch(restoreViewConfThunk({ slotViewFilterConf: { ...DEFAULT_CONF, mergeToday: false } }));
        expect(store.getState().tasks.slotViewFilterConf.mergeToday).toBe(false);
    });

    it('conf ancienne sans around : « Voir autour » désactivé', async () => {
        const store = makeStore();
        await store.dispatch(restoreViewConfThunk({ slotViewFilterConf: { view: 'line' } }));
        expect(store.getState().tasks.slotViewFilterConf.around).toBe(false);
    });

    it.each([['true', true, true], ['false', false, false], ['chaîne', 'oui', false], ['null', null, false]])('around %s : restauré à %s si booléen, sinon désactivé', async (_, value, expected) => {
        const store = makeStore();
        await store.dispatch(restoreViewConfThunk({ slotViewFilterConf: { ...DEFAULT_CONF, around: value } }));
        expect(store.getState().tasks.slotViewFilterConf.around).toBe(expected);
    });

    it.each([['chaîne', 'non'], ['nombre', 0], ['null', null]])('mergeToday invalide (%s) : traité comme absent, fusion activée', async (_, value) => {
        const store = makeStore();
        await store.dispatch(restoreViewConfThunk({ slotViewFilterConf: { ...DEFAULT_CONF, mergeToday: value } }));
        expect(store.getState().tasks.slotViewFilterConf.mergeToday).toBe(true);
    });

    it('vue ligne : familles enregistrées conservées', async () => {
        const store = makeStore();
        await store.dispatch(restoreViewConfThunk({ slotViewFilterConf: { ...DEFAULT_CONF, families: ['rollingDays'] } }));
        expect(store.getState().tasks.slotViewFilterConf.families).toEqual(['rollingDays']);
    });

    it.each([['absentes', undefined], ['vides', []], ['inconnues', ['lundi']], ['pas une liste', 'weekDays']])(
        'vue ligne : familles %s → toutes cochées', async (_, value) => {
        const store = makeStore();
        await store.dispatch(restoreViewConfThunk({ slotViewFilterConf: { ...DEFAULT_CONF, families: value } }));
        expect(store.getState().tasks.slotViewFilterConf.families).toEqual(['weekDays', 'rollingDays']);
    });

    it.each([['null', null], ['undefined', undefined]])('ne change rien sans valeur persistée (%s)', async (_, value) => {
        const store = makeStore();
        const before = store.getState().tasks.slotViewFilterConf;

        await store.dispatch(restoreViewConfThunk(value));

        expect(store.getState().tasks.slotViewFilterConf).toEqual(before);
    });
});

describe('saveUserConfThunk', () => {
    let store;

    beforeEach(() => {
        // Reset mocks
        vi.clearAllMocks();
        
        // Create a fresh store for each test using the same pattern as the real store
        store = configureStore({
            reducer: {
                tasks: taskSlice,
                [apiSlice.reducerPath]: apiSlice.reducer
            },
            middleware: (getDefaultMiddleware) =>
                getDefaultMiddleware({
                    serializableCheck: false,
                }).concat(apiSlice.middleware)
        });

        // Setup default state with user
        store.dispatch(login({ id: 'user123', email: 'test@example.com' }));
    });

    afterAll(() => {
        mockConsoleError.mockRestore();
    });

    it('should call API when user is logged in', async () => {
        const mockApiCall = {
            unwrap: vi.fn().mockResolvedValue({ success: true })
        };
        apiSlice.endpoints.upsertUserConf.initiate.mockReturnValue(mockApiCall);

        const state = store.getState();

        // When
        await store.dispatch(saveUserConfThunk());

        // Check that API was called with correct parameters
        expect(apiSlice.endpoints.upsertUserConf.initiate).toHaveBeenCalledWith({
            userId: 'user123',
            conf: 'slotviewconf',
            value: { slotViewFilterConf: state.tasks.slotViewFilterConf }
        });
    });

    it('should return early when no user is logged in', async () => {
        // Logout user
        store.dispatch(logout());

        await store.dispatch(saveUserConfThunk());

        // API should not be called
        expect(apiSlice.endpoints.upsertUserConf.initiate).not.toHaveBeenCalled();
    });

    it('should handle API errors gracefully', async () => {
        const mockError = new Error('API Error');
        const mockApiCall = {
            unwrap: vi.fn().mockRejectedValue(mockError)
        };
        apiSlice.endpoints.upsertUserConf.initiate.mockReturnValue(mockApiCall);

        await store.dispatch(saveUserConfThunk());

        // Should log the error (checking that console.error was called)
        expect(mockConsoleError).toHaveBeenCalled();
    });

    it('should not call API if userId is missing', async () => {
        // Create store without user login
        const storeWithoutUser = configureStore({
            reducer: {
                tasks: taskSlice,
                [apiSlice.reducerPath]: apiSlice.reducer
            },
            middleware: (getDefaultMiddleware) =>
                getDefaultMiddleware({
                    serializableCheck: false,
                }).concat(apiSlice.middleware)
        });

        await storeWithoutUser.dispatch(saveUserConfThunk());

        // API should not be called
        expect(apiSlice.endpoints.upsertUserConf.initiate).not.toHaveBeenCalled();
    });
});
