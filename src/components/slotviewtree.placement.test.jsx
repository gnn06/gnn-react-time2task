import { vi, describe, test, expect, afterEach } from 'vitest';
import { render, cleanup, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { DndContext } from '@dnd-kit/core';

/*
 * Non-régression du placement de la vue tree (refactor des vues, cf. docs/vue-refactor.md).
 * Le vrai <Slot> est rendu ; seule la liste de tâches est simplifiée pour relever « quelles tâches dans quelle
 * case ». Le résultat porte sur ce qui est affiché, pas sur la structure intermédiaire : il doit rester identique
 * quand le moteur de placement est remplacé.
 */

const env = vi.hoisted(() => ({ snapDates: undefined, dayEquivalence: {} }));

vi.mock('../features/apiSlice', async (importOriginal) => ({
    ...(await importOriginal()),
    useGetSnapDatesQuery: () => ({ data: env.snapDates, isSuccess: !!env.snapDates }),
}));
vi.mock('../hooks/useDayEquivalence', () => ({ useDayEquivalence: () => env.dayEquivalence }));
vi.mock('./sorted-task-list', () => ({
    SortedTaskList: ({ tasks }) => <ul data-tasks={tasks.map(t => t.title).join(',')} />,
}));

import SlotViewTree from './slotviewtree';
import taskSlice from '../features/taskSlice';
import { apiSlice } from '../features/apiSlice';
import { DEFAULT_CONF } from '../data/slot-view';

// this_week = lundi 2023-12-18
const SNAP = (today) => [
    { slotid: 'this_month', date: '2023-12' },
    { slotid: 'this_week', date: '2023-12-18' },
    { slotid: 'today', date: today },
];
const WED = SNAP('2023-12-20');
const FRI = SNAP('2023-12-22');
const SAT = SNAP('2023-12-23');
const EQ_WED = { today: 'mercredi', tomorrow: 'jeudi' };
const EQ_FRI = { today: 'vendredi' };

const CONF = { ...DEFAULT_CONF };

const t = (title, slotExpr) => ({ id: title, title, slotExpr, order: 0 });

/**
 * Rend la vue tree et la sérialise dans l'ordre du DOM :
 * `# libellé` pour un en-tête de ligne, `chemin [cellule] : t1,t2` pour une case (cellule = data-testid de la
 * colonne quand il existe).
 */
function renderTree({ tasks, conf = CONF, snapDates = WED, dayEquivalence = {}, filterSlots = [] }) {
    env.snapDates = snapDates;
    env.dayEquivalence = dayEquivalence;
    const initial = taskSlice(undefined, { type: '@@init' });
    const store = configureStore({
        reducer: { tasks: taskSlice, [apiSlice.reducerPath]: apiSlice.reducer },
        preloadedState: { tasks: { ...initial, currentFilter: { ...initial.currentFilter, slots: filterSlots } } },
        middleware: gdm => gdm().concat(apiSlice.middleware),
    });
    const { container } = render(
        <Provider store={store}><DndContext>
            <SlotViewTree tasks={tasks} conf={conf} snapDates={snapDates} filterSlots={filterSlots} dayEquivalence={dayEquivalence} />
        </DndContext></Provider>
    );
    return [...container.querySelectorAll('[data-slot-path], div[style*="sideways"]')].map(el => {
        if (!el.hasAttribute('data-slot-path')) return '# ' + el.textContent.replace(/[‹\s]+$/, '');
        const cell = el.closest('[data-testid^="tcell-"]')?.getAttribute('data-testid');
        const titles = el.querySelector('ul[data-tasks]').getAttribute('data-tasks');
        return `${el.getAttribute('data-slot-path')}${cell ? ` [${cell}]` : ''} : ${titles}`;
    });
}

afterEach(() => cleanup());

describe('SlotViewTree — placement (non-régression)', () => {
    test('bubbling : chaque tâche dans la case la plus précise qui existe, collapse remonte au parent', () => {
        expect(renderTree({ tasks: [
            t('mois', 'this_month'),
            t('semaine', 'this_week'),
            t('mardi', 'this_week mardi'),
            t('mardi-matin', 'this_week mardi matin'),
            t('lundi-aprem', 'this_week lundi aprem'),
            t('next-jeudi', 'next_week jeudi'),
            t('mois-suivant', 'next_month'),
            t('mois-suivant-sem', 'next_month this_week'),
        ] })).toMatchInlineSnapshot(`
          [
            "# Mois",
            "this_month : mois",
            "# Semaine",
            "this_month this_week : semaine",
            "# weekDays",
            "this_month this_week lundi [tcell-weekdays-jour-lundi] : ",
            "this_month this_week mardi [tcell-weekdays-jour-mardi] : mardi",
            "this_month this_week mercredi [tcell-weekdays-jour-mercredi] : ",
            "this_month this_week jeudi [tcell-weekdays-jour-jeudi] : ",
            "this_month this_week vendredi [tcell-weekdays-jour-vendredi] : ",
            "# weekHours",
            "this_month this_week lundi matin : ",
            "this_month this_week mardi matin : mardi-matin",
            "this_month this_week mercredi matin : ",
            "this_month this_week jeudi matin : ",
            "this_month this_week vendredi matin : ",
            "# weekHours",
            "this_month this_week lundi aprem : lundi-aprem",
            "this_month this_week mardi aprem : ",
            "this_month this_week mercredi aprem : ",
            "this_month this_week jeudi aprem : ",
            "this_month this_week vendredi aprem : ",
            "# Semaine",
            "this_month next_week : next-jeudi",
            "# Semaine",
            "this_month following_week : ",
            "# Mois",
            "next_month : mois-suivant,mois-suivant-sem",
          ]
        `);
    });

    test('tâche entièrement désactivée (disable) : placée comme une tâche active ; tâche multiple : seule l\'alternative active est affichée', () => {
        expect(renderTree({ tasks: [
            t('off', 'disable this_week mardi'),
            t('multi-off', 'this_week lundi | disable this_week jeudi'),
        ] })).toMatchInlineSnapshot(`
          [
            "# Mois",
            "this_month : ",
            "# Semaine",
            "this_month this_week : ",
            "# weekDays",
            "this_month this_week lundi [tcell-weekdays-jour-lundi] : multi-off",
            "this_month this_week mardi [tcell-weekdays-jour-mardi] : off",
            "this_month this_week mercredi [tcell-weekdays-jour-mercredi] : ",
            "this_month this_week jeudi [tcell-weekdays-jour-jeudi] : ",
            "this_month this_week vendredi [tcell-weekdays-jour-vendredi] : ",
            "# weekHours",
            "this_month this_week lundi matin : ",
            "this_month this_week mardi matin : ",
            "this_month this_week mercredi matin : ",
            "this_month this_week jeudi matin : ",
            "this_month this_week vendredi matin : ",
            "# weekHours",
            "this_month this_week lundi aprem : ",
            "this_month this_week mardi aprem : ",
            "this_month this_week mercredi aprem : ",
            "this_month this_week jeudi aprem : ",
            "this_month this_week vendredi aprem : ",
            "# Semaine",
            "this_month next_week : ",
            "# Semaine",
            "this_month following_week : ",
            "# Mois",
            "next_month : ",
          ]
        `);
    });

    test('tâche multiple dont un créneau contient l\'autre : seul le plus précis est placé (affiner remplace)', () => {
        expect(renderTree({ tasks: [
            t('multi', 'this_week | this_week mardi'),
        ] })).toMatchInlineSnapshot(`
          [
            "# Mois",
            "this_month : ",
            "# Semaine",
            "this_month this_week : ",
            "# weekDays",
            "this_month this_week lundi [tcell-weekdays-jour-lundi] : ",
            "this_month this_week mardi [tcell-weekdays-jour-mardi] : multi",
            "this_month this_week mercredi [tcell-weekdays-jour-mercredi] : ",
            "this_month this_week jeudi [tcell-weekdays-jour-jeudi] : ",
            "this_month this_week vendredi [tcell-weekdays-jour-vendredi] : ",
            "# weekHours",
            "this_month this_week lundi matin : ",
            "this_month this_week mardi matin : ",
            "this_month this_week mercredi matin : ",
            "this_month this_week jeudi matin : ",
            "this_month this_week vendredi matin : ",
            "# weekHours",
            "this_month this_week lundi aprem : ",
            "this_month this_week mardi aprem : ",
            "this_month this_week mercredi aprem : ",
            "this_month this_week jeudi aprem : ",
            "this_month this_week vendredi aprem : ",
            "# Semaine",
            "this_month next_week : ",
            "# Semaine",
            "this_month following_week : ",
            "# Mois",
            "next_month : ",
          ]
        `);
    });

    test('tâche multiple sur une semaine repliée', () => {
        expect(renderTree({ tasks: [
            t('multi', 'next_week jeudi | next_week vendredi'),
        ] })).toMatchInlineSnapshot(`
          [
            "# Mois",
            "this_month : ",
            "# Semaine",
            "this_month this_week : ",
            "# weekDays",
            "this_month this_week lundi [tcell-weekdays-jour-lundi] : ",
            "this_month this_week mardi [tcell-weekdays-jour-mardi] : ",
            "this_month this_week mercredi [tcell-weekdays-jour-mercredi] : ",
            "this_month this_week jeudi [tcell-weekdays-jour-jeudi] : ",
            "this_month this_week vendredi [tcell-weekdays-jour-vendredi] : ",
            "# weekHours",
            "this_month this_week lundi matin : ",
            "this_month this_week mardi matin : ",
            "this_month this_week mercredi matin : ",
            "this_month this_week jeudi matin : ",
            "this_month this_week vendredi matin : ",
            "# weekHours",
            "this_month this_week lundi aprem : ",
            "this_month this_week mardi aprem : ",
            "this_month this_week mercredi aprem : ",
            "this_month this_week jeudi aprem : ",
            "this_month this_week vendredi aprem : ",
            "# Semaine",
            "this_month next_week : multi",
            "# Semaine",
            "this_month following_week : ",
            "# Mois",
            "next_month : ",
          ]
        `);
    });

    test('créneaux absents de la vue par défaut : injectés', () => {
        expect(renderTree({ conf: { ...CONF, levelMaxIncluded: 2 }, tasks: [
            t('fw1', 'following_week + 1'),
            t('fw1-lundi', 'following_week + 1 lundi'),
            t('nm1', 'next_month + 1'),
        ] })).toMatchInlineSnapshot(`
          [
            "# Mois",
            "this_month : ",
            "# Semaine",
            "this_month this_week : ",
            "# Semaine",
            "this_month next_week : ",
            "# Semaine",
            "this_month following_week : ",
            "# Semaine",
            "this_month following_week + 1 : fw1,fw1-lundi",
            "# Mois",
            "next_month : ",
            "# Mois",
            "next_month + 1 : nm1",
          ]
        `);
    });

    test('this_week repliée : today/tomorrow remontent dans la semaine', () => {
        expect(renderTree({ conf: { ...CONF, collapse: [...CONF.collapse, 'this_month this_week'] }, tasks: [
            t('today', 'today'),
            t('mardi', 'this_week mardi'),
        ] })).toMatchInlineSnapshot(`
          [
            "# Mois",
            "this_month : ",
            "# Semaine",
            "this_month this_week : today,mardi",
            "# Semaine",
            "this_month next_week : ",
            "# Semaine",
            "this_month following_week : ",
            "# Mois",
            "next_month : ",
          ]
        `);
    });

    test('levelMax = jour : les tâches heure remontent dans leur jour', () => {
        expect(renderTree({ conf: { ...CONF, levelMaxIncluded: 3 }, tasks: [
            t('mardi', 'this_week mardi'),
            t('mardi-matin', 'this_week mardi matin'),
            t('today-aprem', 'today aprem'),
        ] })).toMatchInlineSnapshot(`
          [
            "# Mois",
            "this_month : ",
            "# Semaine",
            "this_month this_week : ",
            "# weekDays",
            "this_month this_week lundi [tcell-weekdays-jour-lundi] : ",
            "this_month this_week mardi [tcell-weekdays-jour-mardi] : mardi,mardi-matin",
            "this_month this_week mercredi [tcell-weekdays-jour-mercredi] : ",
            "this_month this_week jeudi [tcell-weekdays-jour-jeudi] : ",
            "this_month this_week vendredi [tcell-weekdays-jour-vendredi] : ",
            "# rollingDays",
            "today [tcell-rolling-jour-mercredi] : today-aprem",
            "# Semaine",
            "this_month next_week : ",
            "# Semaine",
            "this_month following_week : ",
            "# Mois",
            "next_month : ",
          ]
        `);
    });

    test('levelMax = semaine : jours, heures et today remontent dans la semaine', () => {
        expect(renderTree({ conf: { ...CONF, levelMaxIncluded: 2 }, tasks: [
            t('mardi-matin', 'this_week mardi matin'),
            t('today', 'today'),
        ] })).toMatchInlineSnapshot(`
          [
            "# Mois",
            "this_month : ",
            "# Semaine",
            "this_month this_week : mardi-matin,today",
            "# Semaine",
            "this_month next_week : ",
            "# Semaine",
            "this_month following_week : ",
            "# Mois",
            "next_month : ",
          ]
        `);
    });

    test('tâche multiple sans filtre : affichée sur chacun de ses créneaux', () => {
        expect(renderTree({ tasks: [
            t('multi', 'this_week mardi | this_week jeudi aprem'),
        ] })).toMatchInlineSnapshot(`
          [
            "# Mois",
            "this_month : ",
            "# Semaine",
            "this_month this_week : ",
            "# weekDays",
            "this_month this_week lundi [tcell-weekdays-jour-lundi] : ",
            "this_month this_week mardi [tcell-weekdays-jour-mardi] : multi",
            "this_month this_week mercredi [tcell-weekdays-jour-mercredi] : ",
            "this_month this_week jeudi [tcell-weekdays-jour-jeudi] : ",
            "this_month this_week vendredi [tcell-weekdays-jour-vendredi] : ",
            "# weekHours",
            "this_month this_week lundi matin : ",
            "this_month this_week mardi matin : ",
            "this_month this_week mercredi matin : ",
            "this_month this_week jeudi matin : ",
            "this_month this_week vendredi matin : ",
            "# weekHours",
            "this_month this_week lundi aprem : ",
            "this_month this_week mardi aprem : ",
            "this_month this_week mercredi aprem : ",
            "this_month this_week jeudi aprem : multi",
            "this_month this_week vendredi aprem : ",
            "# Semaine",
            "this_month next_week : ",
            "# Semaine",
            "this_month following_week : ",
            "# Mois",
            "next_month : ",
          ]
        `);
    });

    test('tâche multiple sous filtre créneau : affichée seulement sur le créneau filtré', () => {
        expect(renderTree({ filterSlots: ['this_month this_week mardi'], tasks: [
            t('multi', 'this_week mardi | this_week jeudi aprem'),
            t('mardi-matin', 'this_week mardi matin'),
        ] })).toMatchInlineSnapshot(`
          [
            "# Mois",
            "this_month : ",
            "# Semaine",
            "this_month this_week : ",
            "# weekDays",
            "this_month this_week lundi [tcell-weekdays-jour-lundi] : ",
            "this_month this_week mardi [tcell-weekdays-jour-mardi] : multi",
            "this_month this_week mercredi [tcell-weekdays-jour-mercredi] : ",
            "this_month this_week jeudi [tcell-weekdays-jour-jeudi] : ",
            "this_month this_week vendredi [tcell-weekdays-jour-vendredi] : ",
            "# weekHours",
            "this_month this_week lundi matin : ",
            "this_month this_week mardi matin : mardi-matin",
            "this_month this_week mercredi matin : ",
            "this_month this_week jeudi matin : ",
            "this_month this_week vendredi matin : ",
            "# weekHours",
            "this_month this_week lundi aprem : ",
            "this_month this_week mardi aprem : ",
            "this_month this_week mercredi aprem : ",
            "this_month this_week jeudi aprem : ",
            "this_month this_week vendredi aprem : ",
            "# Semaine",
            "this_month next_week : ",
            "# Semaine",
            "this_month following_week : ",
            "# Mois",
            "next_month : ",
          ]
        `);
    });

    test('sans fusion (mercredi, table vide) : section rollingDays alignée sur mercredi/jeudi', () => {
        expect(renderTree({ tasks: [
            t('today', 'today'),
            t('today-matin', 'today matin'),
            t('tomorrow', 'tomorrow'),
            t('mercredi', 'this_week mercredi'),
            t('jeudi-aprem', 'this_week jeudi aprem'),
        ] })).toMatchInlineSnapshot(`
          [
            "# Mois",
            "this_month : ",
            "# Semaine",
            "this_month this_week : ",
            "# weekDays",
            "this_month this_week lundi [tcell-weekdays-jour-lundi] : ",
            "this_month this_week mardi [tcell-weekdays-jour-mardi] : ",
            "this_month this_week mercredi [tcell-weekdays-jour-mercredi] : mercredi",
            "this_month this_week jeudi [tcell-weekdays-jour-jeudi] : ",
            "this_month this_week vendredi [tcell-weekdays-jour-vendredi] : ",
            "# rollingDays",
            "today [tcell-rolling-jour-mercredi] : today",
            "tomorrow [tcell-rolling-jour-jeudi] : tomorrow",
            "# weekHours",
            "this_month this_week lundi matin : ",
            "this_month this_week mardi matin : ",
            "this_month this_week mercredi matin : ",
            "this_month this_week jeudi matin : ",
            "this_month this_week vendredi matin : ",
            "# weekHours",
            "this_month this_week lundi aprem : ",
            "this_month this_week mardi aprem : ",
            "this_month this_week mercredi aprem : ",
            "this_month this_week jeudi aprem : jeudi-aprem",
            "this_month this_week vendredi aprem : ",
            "# rollingHours",
            "today matin : today-matin",
            "tomorrow matin : ",
            "# Semaine",
            "this_month next_week : ",
            "# Semaine",
            "this_month following_week : ",
            "# Mois",
            "next_month : ",
          ]
        `);
    });

    test('fusion today (mercredi) : today/tomorrow dans les cases mercredi/jeudi, pas de section rollingDays', () => {
        expect(renderTree({ dayEquivalence: EQ_WED, tasks: [
            t('today', 'today'),
            t('today-matin', 'today matin'),
            t('tomorrow', 'tomorrow'),
            t('mercredi', 'this_week mercredi'),
            t('jeudi-aprem', 'this_week jeudi aprem'),
        ] })).toMatchInlineSnapshot(`
          [
            "# Mois",
            "this_month : ",
            "# Semaine",
            "this_month this_week : ",
            "# weekDays",
            "this_month this_week lundi [tcell-weekdays-jour-lundi] : ",
            "this_month this_week mardi [tcell-weekdays-jour-mardi] : ",
            "this_month this_week mercredi [tcell-weekdays-jour-mercredi] : today,mercredi",
            "this_month this_week jeudi [tcell-weekdays-jour-jeudi] : tomorrow",
            "this_month this_week vendredi [tcell-weekdays-jour-vendredi] : ",
            "# weekHours",
            "this_month this_week lundi matin : ",
            "this_month this_week mardi matin : ",
            "this_month this_week mercredi matin : today-matin",
            "this_month this_week jeudi matin : ",
            "this_month this_week vendredi matin : ",
            "# weekHours",
            "this_month this_week lundi aprem : ",
            "this_month this_week mardi aprem : ",
            "this_month this_week mercredi aprem : ",
            "this_month this_week jeudi aprem : jeudi-aprem",
            "this_month this_week vendredi aprem : ",
            "# Semaine",
            "this_month next_week : ",
            "# Semaine",
            "this_month following_week : ",
            "# Mois",
            "next_month : ",
          ]
        `);
    });

    test('fusion today + filtre today sur tâche multiple : seul le créneau today (mercredi) l\'affiche', () => {
        expect(renderTree({ dayEquivalence: EQ_WED, filterSlots: ['today'], tasks: [
            t('multi', 'today | this_week lundi'),
            t('today', 'today'),
        ] })).toMatchInlineSnapshot(`
          [
            "# Mois",
            "this_month : ",
            "# Semaine",
            "this_month this_week : ",
            "# weekDays",
            "this_month this_week lundi [tcell-weekdays-jour-lundi] : ",
            "this_month this_week mardi [tcell-weekdays-jour-mardi] : ",
            "this_month this_week mercredi [tcell-weekdays-jour-mercredi] : multi,today",
            "this_month this_week jeudi [tcell-weekdays-jour-jeudi] : ",
            "this_month this_week vendredi [tcell-weekdays-jour-vendredi] : ",
            "# weekHours",
            "this_month this_week lundi matin : ",
            "this_month this_week mardi matin : ",
            "this_month this_week mercredi matin : ",
            "this_month this_week jeudi matin : ",
            "this_month this_week vendredi matin : ",
            "# weekHours",
            "this_month this_week lundi aprem : ",
            "this_month this_week mardi aprem : ",
            "this_month this_week mercredi aprem : ",
            "this_month this_week jeudi aprem : ",
            "this_month this_week vendredi aprem : ",
            "# Semaine",
            "this_month next_week : ",
            "# Semaine",
            "this_month following_week : ",
            "# Mois",
            "next_month : ",
          ]
        `);
    });

    test('vendredi avec fusion : today dans vendredi, tomorrow (samedi) en colonne overflow', () => {
        expect(renderTree({ snapDates: FRI, dayEquivalence: EQ_FRI, tasks: [
            t('today', 'today'),
            t('tomorrow', 'tomorrow'),
            t('tomorrow-matin', 'tomorrow matin'),
        ] })).toMatchInlineSnapshot(`
          [
            "# Mois",
            "this_month : ",
            "# Semaine",
            "this_month this_week : ",
            "# weekDays",
            "this_month this_week lundi [tcell-weekdays-jour-lundi] : ",
            "this_month this_week mardi [tcell-weekdays-jour-mardi] : ",
            "this_month this_week mercredi [tcell-weekdays-jour-mercredi] : ",
            "this_month this_week jeudi [tcell-weekdays-jour-jeudi] : ",
            "this_month this_week vendredi [tcell-weekdays-jour-vendredi] : today",
            "# rollingDays",
            "tomorrow [tcell-rolling-jour-overflow] : tomorrow",
            "# weekHours",
            "this_month this_week lundi matin : ",
            "this_month this_week mardi matin : ",
            "this_month this_week mercredi matin : ",
            "this_month this_week jeudi matin : ",
            "this_month this_week vendredi matin : ",
            "# weekHours",
            "this_month this_week lundi aprem : ",
            "this_month this_week mardi aprem : ",
            "this_month this_week mercredi aprem : ",
            "this_month this_week jeudi aprem : ",
            "this_month this_week vendredi aprem : ",
            "# rollingHours",
            "tomorrow matin : tomorrow-matin",
            "# Semaine",
            "this_month next_week : ",
            "# Semaine",
            "this_month following_week : ",
            "# Mois",
            "next_month : ",
          ]
        `);
    });

    test('week-end (table vide) : today et tomorrow en colonne overflow', () => {
        expect(renderTree({ snapDates: SAT, tasks: [
            t('today', 'today'),
            t('tomorrow-aprem', 'tomorrow aprem'),
            t('lundi', 'this_week lundi'),
        ] })).toMatchInlineSnapshot(`
          [
            "# Mois",
            "this_month : ",
            "# Semaine",
            "this_month this_week : ",
            "# weekDays",
            "this_month this_week lundi [tcell-weekdays-jour-lundi] : lundi",
            "this_month this_week mardi [tcell-weekdays-jour-mardi] : ",
            "this_month this_week mercredi [tcell-weekdays-jour-mercredi] : ",
            "this_month this_week jeudi [tcell-weekdays-jour-jeudi] : ",
            "this_month this_week vendredi [tcell-weekdays-jour-vendredi] : ",
            "# rollingDays",
            "today [tcell-rolling-jour-overflow] : today",
            "tomorrow [tcell-rolling-jour-overflow] : ",
            "# weekHours",
            "this_month this_week lundi matin : ",
            "this_month this_week mardi matin : ",
            "this_month this_week mercredi matin : ",
            "this_month this_week jeudi matin : ",
            "this_month this_week vendredi matin : ",
            "# weekHours",
            "this_month this_week lundi aprem : ",
            "this_month this_week mardi aprem : ",
            "this_month this_week mercredi aprem : ",
            "this_month this_week jeudi aprem : ",
            "this_month this_week vendredi aprem : ",
            "# rollingHours",
            "today aprem : ",
            "tomorrow aprem : tomorrow-aprem",
            "# Semaine",
            "this_month next_week : ",
            "# Semaine",
            "this_month following_week : ",
            "# Mois",
            "next_month : ",
          ]
        `);
    });
});

describe('SlotViewTree — repli', () => {
    test('les cases mois, semaine et jour ont un bouton collapse/expand', () => {
        renderTree({ tasks: [] });
        expect(screen.getAllByRole('button', { name: 'collapse' }).length).toBeGreaterThan(0);
        expect(screen.getAllByRole('button', { name: 'expand' }).length).toBeGreaterThan(0);
    });
});
