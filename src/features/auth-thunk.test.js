import { vi, describe, test, expect, beforeEach } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';

vi.mock('../services/supabase', () => ({
    supabase: { auth: { signInWithPassword: vi.fn() } }
}));
vi.mock('./loadConfThunk', () => ({
    loadAllUserConfThunk: vi.fn(() => () => Promise.resolve()),
}));
vi.mock('../services/browser-storage', () => ({
    localStoreAccessToken: vi.fn(),
    localStoreUser: vi.fn(),
    localRetrieveAccessToken: vi.fn(() => ''),
    localRetrieveUser: vi.fn(() => ({ id: '', email: '' })),
}));

import taskReducer from './taskSlice';
import { supabase } from '../services/supabase';
import { loadAllUserConfThunk } from './loadConfThunk';
import { localStoreAccessToken, localStoreUser } from '../services/browser-storage';
import { loginThunk, openSessionThunk } from './auth-thunk';

const SESSION = { access_token: 'at-123', user: { id: 'u1', email: 'user@test.com' } };
const createStore = () => configureStore({ reducer: { tasks: taskReducer } });

describe('openSessionThunk (E1)', () => {
    beforeEach(() => vi.clearAllMocks());

    test('stocke le jeton et l\'utilisateur (localStorage et store) puis charge la conf', async () => {
        const store = createStore();
        await store.dispatch(openSessionThunk(SESSION));
        expect(localStoreAccessToken).toHaveBeenCalledWith('at-123');
        expect(localStoreUser).toHaveBeenCalledWith('u1', 'user@test.com');
        expect(store.getState().tasks.accessToken).toBe('at-123');
        expect(store.getState().tasks.user).toMatchObject({ id: 'u1', email: 'user@test.com' });
        expect(loadAllUserConfThunk).toHaveBeenCalledWith('u1');
    });

    test('E2 : remplace la session déjà ouverte', async () => {
        const store = createStore();
        await store.dispatch(openSessionThunk({ access_token: 'old', user: { id: 'u0', email: 'old@test.com' } }));
        await store.dispatch(openSessionThunk(SESSION));
        expect(store.getState().tasks.accessToken).toBe('at-123');
        expect(store.getState().tasks.user).toMatchObject({ id: 'u1', email: 'user@test.com' });
    });
});

describe('loginThunk', () => {
    beforeEach(() => vi.clearAllMocks());

    test('s\'authentifie puis ouvre la session', async () => {
        supabase.auth.signInWithPassword.mockResolvedValue({ data: { session: SESSION, user: SESSION.user }, error: null });
        const store = createStore();
        await store.dispatch(loginThunk('user@test.com', 'secret'));
        expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'user@test.com', password: 'secret' });
        expect(store.getState().tasks.accessToken).toBe('at-123');
        expect(loadAllUserConfThunk).toHaveBeenCalledWith('u1');
    });

    test('lève l\'erreur d\'authentification sans ouvrir de session', async () => {
        supabase.auth.signInWithPassword.mockResolvedValue({ data: { session: null, user: null }, error: new Error('Invalid login credentials') });
        const store = createStore();
        await expect(store.dispatch(loginThunk('user@test.com', 'bad'))).rejects.toThrow('Invalid login credentials');
        expect(localStoreAccessToken).not.toHaveBeenCalled();
        expect(store.getState().tasks.accessToken).toBe('');
    });
});
