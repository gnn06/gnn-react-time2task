import { vi, describe, test, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

// Slot dépend de Redux/dnd/api ; on le stub pour tester la seule responsabilité de
// SlotViewTree : structure de la grille + section rollingDays (présence, alignement,
// overflow). Le placement des tâches est couvert par slotviewtree.placement.test.jsx et,
// au niveau data, par tree-view.test.js (placeTasks) et view-tasks.test.js (normalizeTasks).
vi.mock('./slot', () => ({
    default: ({ slot, impreciseTasks = [] }) => <span data-testid="slot" data-path={slot.path} data-imprecise={impreciseTasks.map(t => t.id).join(',')}>{slot.path}</span>
}));

vi.mock('./task-in-slot', () => ({
    default: ({ task, showSlotExpr }) => <span data-testid="other-task" data-show-slot-expr={String(!!showSlotExpr)}>{task.id}</span>
}));

import SlotViewTree from './slotviewtree';

const CONF = { collapse: [], remove: [], levelMin: null, levelMaxIncluded: null, view: 'tree' };
// this_week = lundi 2023-12-18 ; today stocké = mercredi 2023-12-20.
const SNAP_WED = [{ slotid: 'this_week', date: '2023-12-18' }, { slotid: 'today', date: '2023-12-20' }];
// today stocké = vendredi 2023-12-22.
const SNAP_FRI = [{ slotid: 'this_week', date: '2023-12-18' }, { slotid: 'today', date: '2023-12-22' }];
// today stocké = samedi 2023-12-23 : today ET tomorrow (dimanche) débordent → double overflow.
const SNAP_SAT = [{ slotid: 'this_week', date: '2023-12-18' }, { slotid: 'today', date: '2023-12-23' }];

const paths = () => screen.getAllByTestId('slot').map(el => el.getAttribute('data-path'));

afterEach(() => cleanup());

describe('SlotViewTree — section rollingDays', () => {
    test('sans tâche today/tomorrow : pas de section rollingDays', () => {
        render(<SlotViewTree tasks={[{ id: 1, title: 'a', slotExpr: 'this_week mardi' }]} conf={CONF} snapDates={SNAP_WED} />);
        expect(screen.queryByText(/rollingDays/)).not.toBeInTheDocument();
        expect(paths()).not.toContain('today');
    });

    test('une tâche today : section rollingDays avec le nœud today', () => {
        render(<SlotViewTree tasks={[{ id: 1, title: 'a', slotExpr: 'today' }]} conf={CONF} snapDates={SNAP_WED} />);
        expect(screen.getByText(/rollingDays/)).toBeInTheDocument();
        expect(paths()).toContain('today');
    });

    test('tâche tomorrow un vendredi : débordement → nœud tomorrow rendu (colonne overflow)', () => {
        render(<SlotViewTree tasks={[{ id: 1, title: 'a', slotExpr: 'tomorrow' }]} conf={CONF} snapDates={SNAP_FRI} />);
        expect(screen.getByText(/rollingDays/)).toBeInTheDocument();
        expect(paths()).toContain('tomorrow');
    });

    test('double débordement week-end : today ET tomorrow rendus dans la colonne overflow', () => {
        render(<SlotViewTree tasks={[
            { id: 1, title: 'a', slotExpr: 'today' },
            { id: 2, title: 'b', slotExpr: 'tomorrow' },
        ]} conf={CONF} snapDates={SNAP_SAT} />);
        expect(screen.getByText(/rollingDays/)).toBeInTheDocument();
        const p = paths();
        expect(p).toContain('today');
        expect(p).toContain('tomorrow');
    });

    test('niveau max = semaine (2) : pas de section rollingDays', () => {
        render(<SlotViewTree tasks={[{ id: 1, title: 'a', slotExpr: 'today' }]} conf={{ ...CONF, levelMaxIncluded: 2 }} snapDates={SNAP_WED} />);
        expect(screen.queryByText(/rollingDays/)).not.toBeInTheDocument();
    });

    test('type principal (weekDays) : lignes heure affichées même sans tâche ; rolling (secondaire) seulement si tâches', () => {
        const { container } = render(<SlotViewTree tasks={[{ id: 1, title: 'a', slotExpr: 'this_week mardi' }]} conf={CONF} snapDates={SNAP_WED} />);
        const headers = [...container.querySelectorAll('div')]
            .filter(d => /sideways/.test(d.getAttribute('style') || ''))
            .map(d => d.textContent.replace(/[‹\s]+$/, ''));
        // weekHours (primaire) présent bien qu'aucune tâche n'ait de créneau heure.
        expect(headers).toContain('weekHours');
        // rollingHours (secondaire) absent sans tâche today/tomorrow heure.
        expect(headers).not.toContain('rollingHours');
    });

    test('titres homogènes avec la vue list : weekHours / rollingHours', () => {
        const { container } = render(<SlotViewTree tasks={[
            { id: 1, title: 'a', slotExpr: 'this_week mercredi matin' },
            { id: 2, title: 'b', slotExpr: 'today aprem' },
        ]} conf={CONF} snapDates={SNAP_WED} />);
        const headers = [...container.querySelectorAll('div')]
            .filter(d => /sideways/.test(d.getAttribute('style') || ''))
            .map(d => d.textContent.replace(/[‹\s]+$/, ''));
        // Les lignes heure portent le libellé de famille (pas Matin/Aprem).
        expect(headers).not.toContain('Matin');
        expect(headers).not.toContain('Aprem');
        expect(headers).toContain('weekHours');
        expect(headers).toContain('rollingHours');
    });

    test('ordre des lignes : weekDays, rollingDays, puis les heures weekDay, puis les heures rollingDay', () => {
        const { container } = render(<SlotViewTree tasks={[
            { id: 1, title: 'a', slotExpr: 'this_week mercredi matin' },
            { id: 2, title: 'b', slotExpr: 'today aprem' },
        ]} conf={CONF} snapDates={SNAP_WED} />);

        // Labels des en-têtes de ligne dans l'ordre du DOM (chevrons retirés).
        const headers = [...container.querySelectorAll('div')]
            .filter(d => /sideways/.test(d.getAttribute('style') || ''))
            .map(d => d.textContent.replace(/[‹\s]+$/, ''));

        // La section rollingDays n'existe que sous la semaine courante → en-tête unique.
        const rolling = headers.indexOf('rollingDays');
        expect(rolling).toBeGreaterThan(-1);

        // Ligne jour weekDay immédiatement suivie de la ligne jour rollingDay,
        // puis les heures weekDay (Matin/Aprem), puis les heures rollingDay (Aprem).
        expect(headers.slice(rolling - 1, rolling + 4))
            .toEqual(['weekDays', 'rollingDays', 'weekHours', 'weekHours', 'rollingHours']);
    });
});

describe('SlotViewTree — fusion today (weekDays conservée, étape 4)', () => {
    const EQ_WED = 'mercredi';
    const rowHeaders = () => screen.queryAllByText(/rollingDays|rollingHours/);

    test('today mercredi, tâches today / today matin / tomorrow : ni ligne rollingDays ni rollingHours, cases today/tomorrow absentes', () => {
        render(<SlotViewTree tasks={[
            { id: 1, title: 'a', slotExpr: 'today' },
            { id: 2, title: 'c', slotExpr: 'today matin' },
            { id: 3, title: 'd', slotExpr: 'tomorrow' },
        ]} conf={CONF} snapDates={SNAP_WED} fusionWeekday={EQ_WED} />);
        expect(rowHeaders()).toHaveLength(0);
        const p = paths();
        expect(p).not.toContain('today');
        expect(p).not.toContain('tomorrow');
        // les 5 colonnes weekday restent, la case mercredi accueille les tâches today
        expect(p).toContain('this_month this_week mercredi');
        expect(p).toContain('this_month this_week mercredi matin');
    });

    test('vendredi : today fusionné, tomorrow (samedi) reste dans la colonne overflow', () => {
        render(<SlotViewTree tasks={[
            { id: 1, title: 'a', slotExpr: 'today' },
            { id: 2, title: 'b', slotExpr: 'tomorrow' },
        ]} conf={CONF} snapDates={SNAP_FRI} fusionWeekday={'vendredi'} />);
        expect(screen.getByText(/rollingDays/)).toBeInTheDocument();
        const p = paths();
        expect(p).not.toContain('today');
        expect(p).toContain('tomorrow');
        expect(screen.getByTestId('tcell-rolling-jour-overflow').textContent).toBe('tomorrow');
    });

    test('vendredi sans tâche tomorrow : pas de ligne rollingDays', () => {
        render(<SlotViewTree tasks={[{ id: 1, title: 'a', slotExpr: 'today' }]} conf={CONF} snapDates={SNAP_FRI} fusionWeekday={'vendredi'} />);
        expect(screen.queryByText(/rollingDays/)).not.toBeInTheDocument();
    });

    test('table vide (week-end) : affichage inchangé', () => {
        render(<SlotViewTree tasks={[
            { id: 1, title: 'a', slotExpr: 'today' },
            { id: 2, title: 'b', slotExpr: 'tomorrow' },
        ]} conf={CONF} snapDates={SNAP_SAT} fusionWeekday={{}} />);
        expect(screen.getByText(/rollingDays/)).toBeInTheDocument();
        expect(paths()).toContain('today');
    });
});

describe('SlotViewTree — zone « Autres créneaux » (mêmes règles que la vue ligne)', () => {
    const zoneCells = () => screen.getAllByTestId(/^tree-others-\d+$/);

    test('toujours affichée, même vide : puce « Autres créneaux · 0 » puis une cellule par colonne, en bas', () => {
        render(<SlotViewTree tasks={[{ id: 't1', slotExpr: 'this_week mardi' }]} conf={CONF} snapDates={SNAP_WED} />);
        expect(screen.getByTestId('others-header')).toHaveTextContent('Autres créneaux');
        expect(screen.getByTestId('others-count')).toHaveTextContent('0');
        expect(zoneCells()).toHaveLength(5);
        const lastSlot = screen.getAllByTestId('slot').at(-1);
        expect(lastSlot.compareDocumentPosition(screen.getByTestId('others-header')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(screen.getByTestId('others-header').compareDocumentPosition(zoneCells()[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    test('tâches sans créneau ou au créneau illisible : dans la zone, réparties en boucle, avec leur créneau', () => {
        const tasks = [{ id: 'vide', slotExpr: '', order: 1 }, { id: 'illisible', slotExpr: 'xyz', order: 2 }, { id: 'mardi', slotExpr: 'this_week mardi', order: 3 }];
        render(<SlotViewTree tasks={tasks} conf={CONF} snapDates={SNAP_WED} />);
        expect(screen.getByTestId('others-count')).toHaveTextContent('2');
        expect(screen.getByTestId('tree-others-0')).toHaveTextContent('vide');
        expect(screen.getByTestId('tree-others-1')).toHaveTextContent('illisible');
        expect(screen.getAllByTestId('other-task').every(el => el.getAttribute('data-show-slot-expr') === 'true')).toBe(true);
    });
});

describe('SlotViewTree — marqueur d\'imprécision (tâches posées sur la case, calculées au placement)', () => {
    const imprecise = (path) => screen.getAllByTestId('slot').find(el => el.getAttribute('data-path') === path)?.getAttribute('data-imprecise');

    test('FIX fusion today : la tâche today est marquée dans la case mercredi ; une tâche remontée ne l\'est pas', () => {
        const tasks = [{ id: 'td', slotExpr: 'today' }, { id: 'tm', slotExpr: 'today matin' }];
        render(<SlotViewTree tasks={tasks} conf={{ ...CONF, levelMaxIncluded: 4 }} snapDates={SNAP_WED} fusionWeekday="mercredi" />);
        expect(imprecise('this_month this_week mercredi')).toBe('td');
    });

    test('FIX tâche entièrement désactivée : marquée dans sa case', () => {
        render(<SlotViewTree tasks={[{ id: 'd', slotExpr: 'disable lundi' }]} conf={CONF} snapDates={SNAP_WED} />);
        expect(imprecise('this_month this_week lundi')).toBe('d');
    });
});
