import { vi, describe, test, expect, afterEach, afterAll } from 'vitest';
import { render, cleanup, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { DndContext } from '@dnd-kit/core';

/*
 * Non-régression du placement de la vue list (refactor des vues, cf. docs/vue-refactor.md).
 * Le vrai <Slot> est rendu ; seule la liste de tâches est simplifiée pour relever « quelles tâches dans quelle
 * cellule ». Le résultat porte sur ce qui est affiché, pas sur la structure intermédiaire : il doit rester
 * identique quand le moteur de placement est remplacé. L'horloge est figée : la ligne heure répartit matin/aprem
 * selon l'heure courante.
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

import SlotViewList from './slotviewlist';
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
// horloge alignée sur le today stocké ; matin par défaut
const WED_MORNING = '2023-12-20T09:00:00';
const WED_AFTERNOON = '2023-12-20T15:00:00';

const CONF = { ...DEFAULT_CONF, view: 'list' };

const t = (title, slotExpr) => ({ id: title, title, slotExpr, order: 0 });

/**
 * Rend la vue list et la sérialise dans l'ordre du DOM :
 * `# clé de ligne` pour un en-tête, `chemin [cellule] : t1,t2` pour une case.
 */
function renderList({ tasks, conf = CONF, snapDates = WED, now = WED_MORNING, dayEquivalence = {}, filterSlots = [] }) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(now));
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
            <SlotViewList tasks={tasks} conf={conf} snapDates={snapDates} filterSlots={filterSlots} dayEquivalence={dayEquivalence} />
        </DndContext></Provider>
    );
    return [...container.querySelectorAll('[data-slot-path], [data-testid^="row-"]')].map(el => {
        if (!el.hasAttribute('data-slot-path')) return '# ' + el.getAttribute('data-testid').replace('row-', '');
        const cell = el.closest('[data-testid^="lcell-"]')?.getAttribute('data-testid').replace('lcell-', '');
        const titles = el.querySelector('ul[data-tasks]').getAttribute('data-tasks');
        return `${el.getAttribute('data-slot-path')} [${cell}] : ${titles}`;
    });
}

afterEach(() => cleanup());
afterAll(() => vi.useRealTimers());

describe('SlotViewList — placement (non-régression)', () => {
    test('bubbling : jours passés/futurs avec tâche, semaine et mois', () => {
        expect(renderList({ tasks: [
            t('mois', 'this_month'),
            t('semaine', 'this_week'),
            t('lundi', 'this_week lundi'),
            t('lundi-matin', 'this_week lundi matin'),
            t('vendredi', 'this_week vendredi'),
            t('next', 'next_week'),
            t('next-jeudi', 'next_week jeudi'),
            t('mois-suivant', 'next_month'),
        ] })).toMatchInlineSnapshot(`
          [
            "# rolling-heure",
            "today matin [rolling-heure-present] : ",
            "today aprem [rolling-heure-future] : ",
            "# rolling-jour",
            "today [rolling-jour-present] : ",
            "tomorrow [rolling-jour-future] : ",
            "# weekdays-jour",
            "this_month this_week lundi [weekdays-jour-past] : lundi,lundi-matin",
            "this_month this_week mercredi [weekdays-jour-present] : ",
            "this_month this_week vendredi [weekdays-jour-future] : vendredi",
            "# gen-2",
            "this_month this_week [gen-2-present] : semaine",
            "this_month next_week [gen-2-future] : next,next-jeudi",
            "# gen-1",
            "this_month [gen-1-present] : mois",
            "next_month [gen-1-future] : mois-suivant",
          ]
        `);
    });

    test('today/tomorrow et heures (matin courant) ; tomorrow n\'a pas d\'heure', () => {
        expect(renderList({ tasks: [
            t('today', 'today'),
            t('today-matin', 'today matin'),
            t('today-aprem', 'today aprem'),
            t('tomorrow', 'tomorrow'),
            t('tomorrow-matin', 'tomorrow matin'),
            t('mercredi-aprem', 'this_week mercredi aprem'),
        ] })).toMatchInlineSnapshot(`
          [
            "# rolling-heure",
            "today matin [rolling-heure-present] : today-matin",
            "today aprem [rolling-heure-future] : today-aprem",
            "# weekdays-heure",
            "this_month this_week mercredi matin [weekdays-heure-present] : ",
            "this_month this_week mercredi aprem [weekdays-heure-future] : mercredi-aprem",
            "# rolling-jour",
            "today [rolling-jour-present] : today",
            "tomorrow [rolling-jour-future] : tomorrow,tomorrow-matin",
            "# weekdays-jour",
            "this_month this_week mercredi [weekdays-jour-present] : ",
            "# gen-2",
            "this_month this_week [gen-2-present] : ",
            "this_month next_week [gen-2-future] : ",
            "# gen-1",
            "this_month [gen-1-present] : ",
            "next_month [gen-1-future] : ",
          ]
        `);
    });

    test('l\'après-midi : matin passe en Past, aprem en Present', () => {
        expect(renderList({ now: WED_AFTERNOON, tasks: [
            t('today-matin', 'today matin'),
            t('today-aprem', 'today aprem'),
        ] })).toMatchInlineSnapshot(`
          [
            "# rolling-heure",
            "today matin [rolling-heure-past] : today-matin",
            "today aprem [rolling-heure-present] : today-aprem",
            "# rolling-jour",
            "today [rolling-jour-present] : ",
            "tomorrow [rolling-jour-future] : ",
            "# weekdays-jour",
            "this_month this_week mercredi [weekdays-jour-present] : ",
            "# gen-2",
            "this_month this_week [gen-2-present] : ",
            "this_month next_week [gen-2-future] : ",
            "# gen-1",
            "this_month [gen-1-present] : ",
            "next_month [gen-1-future] : ",
          ]
        `);
    });

    test('créneaux absents de la vue par défaut : injectés jusqu\'au niveau semaine', () => {
        expect(renderList({ tasks: [
            t('fw', 'following_week'),
            t('fw1-lundi', 'following_week + 1 lundi'),
            t('nm-sem', 'next_month this_week'),
            t('nm1', 'next_month + 1'),
        ] })).toMatchInlineSnapshot(`
          [
            "# rolling-heure",
            "today matin [rolling-heure-present] : ",
            "today aprem [rolling-heure-future] : ",
            "# rolling-jour",
            "today [rolling-jour-present] : ",
            "tomorrow [rolling-jour-future] : ",
            "# weekdays-jour",
            "this_month this_week mercredi [weekdays-jour-present] : ",
            "# gen-2",
            "this_month this_week [gen-2-present] : ",
            "this_month next_week [gen-2-future] : ",
            "this_month following_week [gen-2-future] : fw",
            "this_month following_week + 1 [gen-2-future] : fw1-lundi",
            "next_month this_week [gen-2-future] : nm-sem",
            "# gen-1",
            "this_month [gen-1-present] : ",
            "next_month [gen-1-future] : ",
            "next_month + 1 [gen-1-future] : nm1",
          ]
        `);
    });

    test('levelMax = jour : les heures remontent dans leur jour', () => {
        expect(renderList({ conf: { ...CONF, levelMaxIncluded: 3 }, tasks: [
            t('today-matin', 'today matin'),
            t('mercredi-matin', 'this_week mercredi matin'),
        ] })).toMatchInlineSnapshot(`
          [
            "# rolling-jour",
            "today [rolling-jour-present] : today-matin",
            "tomorrow [rolling-jour-future] : ",
            "# weekdays-jour",
            "this_month this_week mercredi [weekdays-jour-present] : mercredi-matin",
            "# gen-2",
            "this_month this_week [gen-2-present] : ",
            "this_month next_week [gen-2-future] : ",
            "# gen-1",
            "this_month [gen-1-present] : ",
            "next_month [gen-1-future] : ",
          ]
        `);
    });

    test('levelMax = semaine : jours et heures remontent dans la semaine', () => {
        expect(renderList({ conf: { ...CONF, levelMaxIncluded: 2 }, tasks: [
            t('today', 'today'),
            t('lundi', 'this_week lundi'),
        ] })).toMatchInlineSnapshot(`
          [
            "# gen-2",
            "this_month this_week [gen-2-present] : today,lundi",
            "this_month next_week [gen-2-future] : ",
            "# gen-1",
            "this_month [gen-1-present] : ",
            "next_month [gen-1-future] : ",
          ]
        `);
    });

    test('tâche multiple sans filtre : sur chacun de ses créneaux ; un créneau contenant un autre est ignoré (affiner remplace)', () => {
        expect(renderList({ tasks: [
            t('multi', 'this_week lundi | this_week vendredi'),
            t('multi-inclus', 'this_week | this_week lundi'),
        ] })).toMatchInlineSnapshot(`
          [
            "# rolling-heure",
            "today matin [rolling-heure-present] : ",
            "today aprem [rolling-heure-future] : ",
            "# rolling-jour",
            "today [rolling-jour-present] : ",
            "tomorrow [rolling-jour-future] : ",
            "# weekdays-jour",
            "this_month this_week lundi [weekdays-jour-past] : multi,multi-inclus",
            "this_month this_week mercredi [weekdays-jour-present] : ",
            "this_month this_week vendredi [weekdays-jour-future] : multi",
            "# gen-2",
            "this_month this_week [gen-2-present] : ",
            "this_month next_week [gen-2-future] : ",
            "# gen-1",
            "this_month [gen-1-present] : ",
            "next_month [gen-1-future] : ",
          ]
        `);
    });

    test('tâche multiple sous filtre créneau : seulement au créneau filtré', () => {
        expect(renderList({ filterSlots: ['this_month this_week lundi'], tasks: [
            t('multi', 'this_week lundi | this_week vendredi'),
        ] })).toMatchInlineSnapshot(`
          [
            "# rolling-heure",
            "today matin [rolling-heure-present] : ",
            "today aprem [rolling-heure-future] : ",
            "# rolling-jour",
            "today [rolling-jour-present] : ",
            "tomorrow [rolling-jour-future] : ",
            "# weekdays-jour",
            "this_month this_week lundi [weekdays-jour-past] : multi",
            "this_month this_week mercredi [weekdays-jour-present] : ",
            "# gen-2",
            "this_month this_week [gen-2-present] : ",
            "this_month next_week [gen-2-future] : ",
            "# gen-1",
            "this_month [gen-1-present] : ",
            "next_month [gen-1-future] : ",
          ]
        `);
    });

    test('tâche entièrement désactivée : placée comme une tâche active ; tâche multiple : seule l\'alternative active est affichée', () => {
        expect(renderList({ tasks: [
            t('off', 'disable this_week lundi'),
            t('multi-off', 'this_week vendredi | disable this_week lundi'),
        ] })).toMatchInlineSnapshot(`
          [
            "# rolling-heure",
            "today matin [rolling-heure-present] : ",
            "today aprem [rolling-heure-future] : ",
            "# rolling-jour",
            "today [rolling-jour-present] : ",
            "tomorrow [rolling-jour-future] : ",
            "# weekdays-jour",
            "this_month this_week lundi [weekdays-jour-past] : off",
            "this_month this_week mercredi [weekdays-jour-present] : ",
            "this_month this_week vendredi [weekdays-jour-future] : multi-off",
            "# gen-2",
            "this_month this_week [gen-2-present] : ",
            "this_month next_week [gen-2-future] : ",
            "# gen-1",
            "this_month [gen-1-present] : ",
            "next_month [gen-1-future] : ",
          ]
        `);
    });

    test('fusion today (mercredi) : mercredi et jeudi rejoignent today/tomorrow', () => {
        expect(renderList({ dayEquivalence: EQ_WED, tasks: [
            t('today', 'today'),
            t('mercredi', 'this_week mercredi'),
            t('mercredi-matin', 'this_week mercredi matin'),
            t('jeudi', 'this_week jeudi'),
            t('lundi', 'this_week lundi'),
        ] })).toMatchInlineSnapshot(`
          [
            "# rolling-heure",
            "today matin [rolling-heure-present] : mercredi-matin",
            "today aprem [rolling-heure-future] : ",
            "# rolling-jour",
            "today [rolling-jour-present] : today,mercredi",
            "tomorrow [rolling-jour-future] : jeudi",
            "# weekdays-jour",
            "this_month this_week lundi [weekdays-jour-past] : lundi",
            "# gen-2",
            "this_month this_week [gen-2-present] : ",
            "this_month next_week [gen-2-future] : ",
            "# gen-1",
            "this_month [gen-1-present] : ",
            "next_month [gen-1-future] : ",
          ]
        `);
    });

    test('fusion today + filtre today sur tâche multiple', () => {
        expect(renderList({ dayEquivalence: EQ_WED, filterSlots: ['today'], tasks: [
            t('multi', 'this_week mercredi | this_week lundi'),
        ] })).toMatchInlineSnapshot(`
          [
            "# rolling-heure",
            "today matin [rolling-heure-present] : ",
            "today aprem [rolling-heure-future] : ",
            "# rolling-jour",
            "today [rolling-jour-present] : multi",
            "tomorrow [rolling-jour-future] : ",
            "# gen-2",
            "this_month this_week [gen-2-present] : ",
            "this_month next_week [gen-2-future] : ",
            "# gen-1",
            "this_month [gen-1-present] : ",
            "next_month [gen-1-future] : ",
          ]
        `);
    });

    test('vendredi avec fusion : tomorrow (samedi) sans équivalent', () => {
        expect(renderList({ snapDates: FRI, now: '2023-12-22T09:00:00', dayEquivalence: EQ_FRI, tasks: [
            t('today', 'today'),
            t('vendredi', 'this_week vendredi'),
            t('tomorrow', 'tomorrow'),
            t('lundi', 'this_week lundi'),
        ] })).toMatchInlineSnapshot(`
          [
            "# rolling-heure",
            "today matin [rolling-heure-present] : ",
            "today aprem [rolling-heure-future] : ",
            "# rolling-jour",
            "today [rolling-jour-present] : today,vendredi",
            "tomorrow [rolling-jour-future] : tomorrow",
            "# weekdays-jour",
            "this_month this_week lundi [weekdays-jour-past] : lundi",
            "# gen-2",
            "this_month this_week [gen-2-present] : ",
            "this_month next_week [gen-2-future] : ",
            "# gen-1",
            "this_month [gen-1-present] : ",
            "next_month [gen-1-future] : ",
          ]
        `);
    });

    test('week-end (table vide) : tous les weekdays sont passés', () => {
        expect(renderList({ snapDates: SAT, now: '2023-12-23T09:00:00', tasks: [
            t('today', 'today'),
            t('lundi', 'this_week lundi'),
            t('vendredi', 'this_week vendredi'),
        ] })).toMatchInlineSnapshot(`
          [
            "# rolling-heure",
            "today matin [rolling-heure-present] : ",
            "today aprem [rolling-heure-future] : ",
            "# rolling-jour",
            "today [rolling-jour-present] : today",
            "tomorrow [rolling-jour-future] : ",
            "# weekdays-jour",
            "this_month this_week vendredi [weekdays-jour-past] : vendredi",
            "this_month this_week lundi [weekdays-jour-past] : lundi",
            "# gen-2",
            "this_month this_week [gen-2-present] : ",
            "this_month next_week [gen-2-future] : ",
            "# gen-1",
            "this_month [gen-1-present] : ",
            "next_month [gen-1-future] : ",
          ]
        `);
    });
});

describe('SlotViewList — repli', () => {
    test('la vue list ignore le repli : aucune case n\'a de bouton collapse/expand', () => {
        renderList({ tasks: [t('a', 'this_week mardi')] });
        expect(screen.queryAllByRole('button', { name: /^(collapse|expand)$/ })).toEqual([]);
    });
});
