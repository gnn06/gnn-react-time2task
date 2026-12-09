import { createSlice } from '@reduxjs/toolkit';

import { arrayPut } from '../utils/arrayUtil';
import { DEFAULT_CONF, reduceCollapseOnConf } from '../data/slot-view';
import { isSlotEqual } from '../data/slot-expr';
import { toggleFilterSlots, selectFilterSlot } from '../data/filter-conf';

const initialState = {
    tasks : [],
    selectedTaskId: [],
    currentFilter: {
        expression: '',
        isMulti: false,
        isDisable: false,
        isStatusARepo: false,
        genericFilters: {},
        isError: false,
        slots: [],
        taskId: null,
    },
    slotViewFilterConf: DEFAULT_CONF,
    // true une fois la conf utilisateur (vue + filtres) restaurée : l'AppLoader reste affiché
    // jusque-là pour éviter de montrer la vue par défaut puis de la voir sauter.
    userConfLoaded: false,
    selectedSlotId: [],
    association: {},
    user: {
        id :    '',
        email : ''
    },
    accessToken: '',
    currentActivity: null,
    editTask: null,
    isDragging: false,
};

export const taskSlice = createSlice({
    name: 'tasks',
    initialState,
    reducers: {
        selectTask: (state, action) => {
            const taskId = action.payload;
            arrayPut(state.selectedTaskId, taskId);
        },
        selectSlot: (state, action) => {
            const slotId = action.payload;
            arrayPut(state.selectedSlotId, slotId);
        },
        associate: (state, action) => {
            const {task, slot} = action.payload;
            state.association[task] = slot;
        },
        associateSelected: (state, action) => {
            const selectedTask = state.selectedTapskId;
            const selectedSlot = state.selectedSlotId[0];
            selectedTask.every(task => state.association[task] = selectedSlot);
            state.selectedTaskId = [];
            state.selectedSlotId = [];
        },
        setTaskFilter: (state, action) => {
            state.currentFilter = {...state.currentFilter, expression: action.payload.filter }
        },
        setFilterIsMulti: (state, action) => {
            state.currentFilter = {...state.currentFilter, isMulti: action.payload.filter }
        },
        setFilterIsDisable: (state, action) => {
            state.currentFilter = {...state.currentFilter, isDisable: action.payload.filter }
        },
        setFilterIsStatusARepo: (state, action) => {
            state.currentFilter = {...state.currentFilter, isStatusARepo: action.payload.filter }
        },
        setFilterGeneric: (state, action) => {
            const filters = action.payload;
            state.currentFilter = {...state.currentFilter, genericFilters: filters }
        },
        setFilterSlot: (state, action) => {
            const path = action.payload
            if (!path) {
                state.currentFilter = {...state.currentFilter, slots: [] }
                return
            }
            // Un seul créneau filtré (icône cible des cases) : le créneau choisi remplace le précédent ;
            // rechoisir le même retire le filtre. Le sélecteur de créneau, lui, accepte deux créneaux
            // (cf. toggleFilterSlot).
            const current = state.currentFilter.slots
            // même créneau, même sous une autre forme (court `today` / localisé `this_month this_week today`)
            const isSame = current.length === 1 && isSlotEqual(current[0], path)
            state.currentFilter = {...state.currentFilter, slots: isSame ? [] : [path] }
            // ANCIENNE RÈGLE (deux créneaux au plus, le plus ancien remplacé) conservée en commentaire, au cas où
            // la fusion today serait désactivée par réglage (étape 5) et le besoin de deux créneaux reviendrait :
            // const idx = current.indexOf(path)
            // if (idx !== -1) {
            //     // toggle off
            //     state.currentFilter = {...state.currentFilter, slots: current.filter(s => s !== path) }
            // } else if (current.length < 2) {
            //     state.currentFilter = {...state.currentFilter, slots: [...current, path] }
            // } else {
            //     // FIFO : replace oldest
            //     state.currentFilter = {...state.currentFilter, slots: [current[1], path] }
            // }
        },
        /* Sélecteur de créneau du filtre. Clic simple : un seul créneau (selectFilterSlot). Ctrl+clic (multi) :
           deux créneaux au plus (toggleFilterSlots). setFilterSlot reste à un seul créneau, pour l'icône cible
           des cases. ÉCART CONNU : setFilterSlot et selectFilterSlot sont deux règles « un seul créneau »
           (setFilterSlot ignore l'équivalence today). À harmoniser si l'icône cible évolue. */
        toggleFilterSlot: (state, action) => {
            const { path, fusionWeekday, multi } = action.payload
            const choose = multi ? toggleFilterSlots : selectFilterSlot
            state.currentFilter = {...state.currentFilter, slots: choose(state.currentFilter.slots, path, fusionWeekday) }
        },
        /* Restauration depuis la conf persistée : remplace uniquement la partie persistée du filtre */
        setFilterConf: (state, action) => {
            const { expression, slots, genericFilters } = action.payload
            state.currentFilter = {...state.currentFilter, expression, slots, genericFilters }
        },
        setFilterTaskId: (state, action) => {
            const taskId = action.payload
            state.currentFilter = {...state.currentFilter, taskId: taskId }
        },
        login: (state, action) => {
            state.user = action.payload;
        },
        logout: (state) => {
            state.user = { id: '', email: '' };
            state.accessToken = '';
            state.userConfLoaded = false;
        },
        setUserConfLoaded: (state, action) => {
            state.userConfLoaded = action.payload;
        },
        accessToken: (state, action) => {
            state.accessToken = action.payload;
        },
        setActivity: (state, action) => {
            state.currentActivity = action.payload.activity;
        },
        setSlotViewFilterConfLevel: (state, action) => {
            state.slotViewFilterConf = { ...state.slotViewFilterConf, levelMaxIncluded: action.payload.level };
        },
        setSlotViewFilterConfView: (state, action) => {
            state.slotViewFilterConf = { ...state.slotViewFilterConf, view: action.payload.view };
        },
        setSlotViewFilterConfFamilies: (state, action) => {
            state.slotViewFilterConf = { ...state.slotViewFilterConf, families: action.payload.families };
        },
        setSlotViewFilterConfMergeToday: (state, action) => {
            state.slotViewFilterConf = { ...state.slotViewFilterConf, mergeToday: action.payload.mergeToday };
        },
        setSlotViewFilterConfAround: (state, action) => {
            state.slotViewFilterConf = { ...state.slotViewFilterConf, around: action.payload.around };
        },
        setSlotViewFilterConf: (state, action) => {
            state.slotViewFilterConf = action.payload.conf;
        },
        confBranch: (state, action) =>  {
            const { path } = action.payload;
            const newConf = reduceCollapseOnConf(state.slotViewFilterConf, path)
            state.slotViewFilterConf = newConf;
        },
        editTask: (state, action) => {
            const task = action.payload;
            state.editTask = task;
        },
        dragging: (state, action) => {
            state.isDragging = action.payload;
        },
    }
})

export const { selectTask, selectSlot, associateSelected, setTaskFilter, setFilterIsMulti, setFilterIsDisable, setFilterIsStatusARepo, login, logout, accessToken, setActivity,
    setSlotViewFilterConfLevel, setSlotViewFilterConf, setSlotViewFilterConfView, setSlotViewFilterConfFamilies, setSlotViewFilterConfMergeToday, setSlotViewFilterConfAround,
    confBranch, setFilterSlot, toggleFilterSlot, setFilterTaskId, setFilterGeneric, setFilterConf, setUserConfLoaded,
    editTask, dragging
} = taskSlice.actions

export default taskSlice.reducer