import { vi, describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';

import SlotPanel from './slot-panel';
import taskSlice, { login, setFilterSlot, setSlotViewFilterConfView, setSlotViewFilterConfLevel, setSlotViewFilterConfFamilies } from '../features/taskSlice';
import { DEFAULT_CONF } from '../data/slot-view';

// Mock the apiSlice module
const { mockUpsertUserConfInitiate } = vi.hoisted(() => {
    return { mockUpsertUserConfInitiate: vi.fn() };
});

vi.mock('../features/apiSlice', () => ({
    apiSlice: {
        endpoints: {
            upsertUserConf: {
                initiate: mockUpsertUserConfInitiate
            },
            getSnapDates: {
                initiate: vi.fn()
            },
            getTasks: {
                initiate: vi.fn()
            },
            updateTask: {
                initiate: vi.fn()
            },
            addTask: {
                initiate: vi.fn()
            },
            deleteTask: {
                initiate: vi.fn()
            },
            getActivities: {
                initiate: vi.fn()
            },
            updateActivity: {
                initiate: vi.fn()
            },
            addActivity: {
                initiate: vi.fn()
            },
            deleteActivity: {
                initiate: vi.fn()
            },
            updateSnapDate: {
                initiate: vi.fn()
            }
        },
        reducer: {},
        reducerPath: 'api',
        middleware: () => (next) => (action) => next(action)
    },
    useUpsertUserConfMutation: () => [vi.fn(), { isLoading: false, error: null }],
    useGetSnapDatesQuery: () => ({ data: [], isLoading: false, error: null }),
    useGetTasksQuery: () => ({ data: [], isLoading: false, error: null }),
    useUpdateTaskMutation: () => [vi.fn(), { isLoading: false, error: null }],
    useAddTaskMutation: () => [vi.fn(), { isLoading: false, error: null }],
    useDeleteTaskMutation: () => [vi.fn(), { isLoading: false, error: null }],
    useGetActivitiesQuery: () => ({ data: [], isLoading: false, error: null }),
    useUpdateActivityMutation: () => [vi.fn(), { isLoading: false, error: null }],
    useAddActivityMutation: () => [vi.fn(), { isLoading: false, error: null }],
    useDeleteActivityMutation: () => [vi.fn(), { isLoading: false, error: null }],
    useUpdateSnapDateMutation: () => [vi.fn(), { isLoading: false, error: null }]
}));

describe('SlotPanel', () => {
    let store;
    const mockTasks = [];

    beforeEach(() => {
        // Reset mocks
        vi.clearAllMocks();
        
        // Create a fresh store for each test
        store = configureStore({
            reducer: {
                tasks: taskSlice,
                api: {}
            },
            middleware: (getDefaultMiddleware) =>
                getDefaultMiddleware({
                    serializableCheck: false,
                })
        });

        // Setup default state with user
        store.dispatch(login({ id: 'user123', email: 'test@example.com' }));
    });

    // Helper function to setup mock API call
    const setupMockApiCall = () => {
        const mockApiCall = {
            unwrap: vi.fn().mockResolvedValue({ success: true })
        };
        mockUpsertUserConfInitiate.mockReturnValue(mockApiCall);
        return mockApiCall;
    };

    // Helper function to render SlotPanel component
    const renderSlotPanel = () => {
        render(
            <Provider store={store}>
                <SlotPanel tasks={mockTasks} />
            </Provider>
        );
    };

    // Helper function to test configuration change
    const testConfigurationChange = async (
        elementSelector,
        interaction,
        configKey,
        expectedValue,
        setupStore = () => {}
    ) => {
        setupMockApiCall();
        setupStore();
        renderSlotPanel();

        // Check store before test
        const initialState = store.getState();
        expect(initialState.tasks.slotViewFilterConf[configKey]).not.toBe(expectedValue);

        // Get element using selector function
        const element = typeof elementSelector === 'function' ? elementSelector() : elementSelector;

        // Perform interaction
        await interaction(element);

        // Wait for async operations
        await new Promise(resolve => setTimeout(resolve, 0));

        const expectedConf = { ...DEFAULT_CONF, [configKey]: expectedValue };

        // Verify that store was modified
        const newState = store.getState();
        expect(newState.tasks.slotViewFilterConf[configKey]).toBe(expectedValue);

        // Verify that upsertUserConf.initiate was called with correct parameters
        expect(mockUpsertUserConfInitiate).toHaveBeenCalledWith({
            userId: 'user123',
            conf: 'slotviewconf',
            value: { slotViewFilterConf: expectedConf }
        });
    };

    it('should call upsertUserConf.initiate when onViewChange is triggered', async () => {
        await testConfigurationChange(
            () => screen.getByLabelText('slot-view-select'),
            async (element) => {
                await userEvent.click(element);
                const listOption = screen.getByText('List');
                await userEvent.click(listOption);
            },
            'view',
            'list'
        );
    });

    describe('menu Niveau en vue ligne', () => {
        const levelOptions = async () => {
            await userEvent.click(screen.getByLabelText('slot-level-max-select'));
            return screen.getAllByRole('option').map(option => option.textContent);
        };

        it('filtre this_week : ne propose que Week et Day, affiche Day pour la valeur null', async () => {
            store.dispatch(setSlotViewFilterConfView({ view: 'line' }));
            store.dispatch(setFilterSlot('this_month this_week'));
            renderSlotPanel();
            expect(screen.getByLabelText('slot-level-max-select')).toHaveTextContent('Day');
            expect(await levelOptions()).toEqual(['Week', 'Day']);
        });

        it('filtre au niveau heure : ne propose que Hour', async () => {
            store.dispatch(setSlotViewFilterConfView({ view: 'line' }));
            store.dispatch(setFilterSlot('this_month this_week mercredi matin'));
            renderSlotPanel();
            expect(await levelOptions()).toEqual(['Hour']);
        });

        it('valeur enregistrée hors plage : affichée ramenée dans la plage, sans réécrire la conf', () => {
            store.dispatch(setSlotViewFilterConfView({ view: 'line' }));
            store.dispatch(setSlotViewFilterConfLevel({ level: 4 }));
            store.dispatch(setFilterSlot('this_month this_week'));
            renderSlotPanel();
            expect(screen.getByLabelText('slot-level-max-select')).toHaveTextContent('Day');
            expect(store.getState().tasks.slotViewFilterConf.levelMaxIncluded).toBe(4);
        });

        it('vue arbre : les quatre niveaux restent proposés', async () => {
            store.dispatch(setFilterSlot('this_month this_week'));
            renderSlotPanel();
            expect(await levelOptions()).toEqual(['Month', 'Week', 'Day', 'Hour']);
        });
    });

    describe('menu Familles (vue ligne)', () => {
        const openFamilies = async () => {
            await userEvent.click(screen.getByLabelText('slot-families-select'));
            return screen.getAllByRole('option');
        };

        beforeEach(() => {
            setupMockApiCall();
            store.dispatch(setSlotViewFilterConfView({ view: 'line' }));
            store.dispatch(setFilterSlot('this_month this_week'));
        });

        it('fermé : « Familles : Toutes » ; ouvert : trois options à choix unique, sans case à cocher', async () => {
            renderSlotPanel();
            expect(screen.getByLabelText('slot-families-select')).toHaveTextContent('Familles : Toutes');
            const options = await openFamilies();
            expect(options.map(option => option.textContent)).toEqual(['Toutes les familles', 'Jours de la semaine (lun→ven)', 'Jours glissants (today, tomorrow)']);
            expect(options.map(option => option.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
            expect(options.some(option => option.querySelector('input[type="checkbox"]'))).toBe(false);
        });

        it('choisir une famille : seule famille enregistrée dans la conf et sauvegardée', async () => {
            renderSlotPanel();
            await openFamilies();
            await userEvent.click(screen.getByRole('option', { name: /Jours glissants/ }));
            await new Promise(resolve => setTimeout(resolve, 0));
            expect(store.getState().tasks.slotViewFilterConf.families).toEqual(['rollingDays']);
            expect(mockUpsertUserConfInitiate).toHaveBeenCalled();
            expect(screen.getByLabelText('slot-families-select')).toHaveTextContent('Familles : Jours glissants (today, tomorrow)');
        });

        it('passer d\'une famille à l\'autre : l\'autre famille seule', async () => {
            store.dispatch(setSlotViewFilterConfFamilies({ families: ['rollingDays'] }));
            renderSlotPanel();
            await openFamilies();
            await userEvent.click(screen.getByRole('option', { name: /Jours de la semaine/ }));
            expect(store.getState().tasks.slotViewFilterConf.families).toEqual(['weekDays']);
            expect(screen.getByLabelText('slot-families-select')).toHaveTextContent('Familles : Jours de la semaine (lun→ven)');
        });

        it('Toutes les familles : les deux familles', async () => {
            store.dispatch(setSlotViewFilterConfFamilies({ families: ['rollingDays'] }));
            renderSlotPanel();
            await openFamilies();
            await userEvent.click(screen.getByRole('option', { name: /Toutes les familles/ }));
            expect(store.getState().tasks.slotViewFilterConf.families).toEqual(['weekDays', 'rollingDays']);
        });

        it('vue arbre : menu Familles présent mais grisé', () => {
            store.dispatch(setSlotViewFilterConfView({ view: 'tree' }));
            renderSlotPanel();
            expect(screen.getByLabelText('slot-families-select')).toHaveAttribute('aria-disabled', 'true');
        });
    });

    describe('barre de contrôles (étape 4)', () => {
        const LABELS = ['slot-view-select', 'slot-level-max-select', 'slot-families-select', 'merge-today-switch'];
        const position = (label) => screen.getByLabelText(label).compareDocumentPosition.bind(screen.getByLabelText(label));

        it('ordre : Vue → Niveau → Familles → Fusion today, dans toutes les vues', () => {
            renderSlotPanel();
            LABELS.slice(1).forEach((label, i) =>
                expect(position(LABELS[i])(screen.getByLabelText(label)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy());
        });

        it('vue ligne, niveau jour : Familles et Fusion today actifs', () => {
            store.dispatch(setSlotViewFilterConfView({ view: 'line' }));
            store.dispatch(setFilterSlot('this_month this_week'));
            renderSlotPanel();
            expect(screen.getByLabelText('slot-families-select')).not.toHaveAttribute('aria-disabled');
            expect(screen.getByLabelText('merge-today-switch')).toBeEnabled();
        });

        it('vue ligne, niveau semaine : Familles et Fusion today grisés', () => {
            store.dispatch(setSlotViewFilterConfView({ view: 'line' }));
            store.dispatch(setSlotViewFilterConfLevel({ level: 2 }));
            store.dispatch(setFilterSlot('this_month this_week'));
            renderSlotPanel();
            expect(screen.getByLabelText('slot-families-select')).toHaveAttribute('aria-disabled', 'true');
            expect(screen.getByLabelText('merge-today-switch')).toBeDisabled();
        });

        it('vue ligne sans filtre créneau (aperçu) : Niveau, Familles, Fusion today et Voir autour grisés, Vue actif', () => {
            store.dispatch(setSlotViewFilterConfView({ view: 'line' }));
            store.dispatch(setFilterSlot(''));
            renderSlotPanel();
            expect(screen.getByLabelText('slot-view-select')).not.toHaveAttribute('aria-disabled');
            expect(screen.getByLabelText('slot-level-max-select')).toHaveAttribute('aria-disabled', 'true');
            expect(screen.getByLabelText('slot-families-select')).toHaveAttribute('aria-disabled', 'true');
            expect(screen.getByLabelText('merge-today-switch')).toBeDisabled();
            expect(screen.getByLabelText('around-switch')).toBeDisabled();
        });

        it('vue arbre sans filtre créneau : Niveau et Fusion today actifs', () => {
            store.dispatch(setFilterSlot(''));
            renderSlotPanel();
            expect(screen.getByLabelText('slot-level-max-select')).not.toHaveAttribute('aria-disabled');
            expect(screen.getByLabelText('merge-today-switch')).toBeEnabled();
        });

        it('vue arbre : Fusion today reste actif', () => {
            renderSlotPanel();
            expect(screen.getByLabelText('merge-today-switch')).toBeEnabled();
        });

        it('info-bulle du menu Niveau : ne réapparaît pas après un choix dans le menu', async () => {
            setupMockApiCall();
            renderSlotPanel();
            await userEvent.hover(screen.getByLabelText('slot-level-max-select'));
            expect(await screen.findByRole('tooltip')).toBeInTheDocument();
            await userEvent.click(screen.getByLabelText('slot-level-max-select'));
            await userEvent.click(screen.getByRole('option', { name: 'Week' }));
            await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
            await new Promise(resolve => setTimeout(resolve, 300));
            expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
        });

        it('info-bulle du menu Niveau masquée tant que le menu est ouvert', async () => {
            renderSlotPanel();
            await userEvent.hover(screen.getByLabelText('slot-level-max-select'));
            expect(await screen.findByRole('tooltip')).toBeInTheDocument();
            await userEvent.click(screen.getByLabelText('slot-level-max-select'));
            await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());
        });
    });

    it('interrupteur « Fusion today » : coché par défaut, le basculer désactive la fusion et sauvegarde la conf', async () => {
        await testConfigurationChange(
            () => screen.getByLabelText('merge-today-switch'),
            async (element) => {
                expect(element).toBeChecked();
                await userEvent.click(element);
            },
            'mergeToday',
            false
        );
        expect(screen.getByLabelText('merge-today-switch')).not.toBeChecked();
    });
});
