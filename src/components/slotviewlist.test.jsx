import { vi, describe, test, expect, afterEach, beforeAll } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

// Slot dépend de Redux/dnd/api ; on le stub pour tester la seule responsabilité de
// SlotViewList : structure des lignes (sections rollingDays / weekDays, ordre B,
// cellules week-end, lignes heure conditionnelles). Le placement des tâches (bubbling)
// est couvert au niveau data (slot-view.test.js, task.test.js).
vi.mock('./slot', () => ({
    default: ({ slot }) => (
        <span data-testid="slot" data-path={slot.path} data-inner={(slot.inner ?? []).map(s => s.id).join(',')}>
            {slot.path}
        </span>
    )
}));

vi.mock('./task-in-slot', () => ({
    default: ({ task, showSlotExpr }) => <span data-testid="other-task" data-show-slot-expr={String(!!showSlotExpr)}>{task.id}</span>
}));

import SlotViewList from './slotviewlist';

beforeAll(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2023-12-20')); // mercredi, aligné sur SNAP_WED
});

const CONF = { collapse: [], remove: [], levelMin: null, levelMaxIncluded: null, view: 'list' };
// this_week = lundi 2023-12-18 ; today stocké = mercredi 2023-12-20 → tomorrow = jeudi.
const SNAP_WED = [{ slotid: 'this_week', date: '2023-12-18' }, { slotid: 'today', date: '2023-12-20' }];
// today stocké = vendredi → tomorrow = samedi (hors plage).
const SNAP_FRI = [{ slotid: 'this_week', date: '2023-12-18' }, { slotid: 'today', date: '2023-12-22' }];
// today stocké = samedi → today ET tomorrow hors plage.
const SNAP_SAT = [{ slotid: 'this_week', date: '2023-12-18' }, { slotid: 'today', date: '2023-12-23' }];

const paths = () => screen.getAllByTestId('slot').map(el => el.getAttribute('data-path'));
const innerOf = (path) => screen.getAllByTestId('slot').find(el => el.getAttribute('data-path') === path)?.getAttribute('data-inner');
const headerTexts = () => screen.getAllByText(/rollingDays|weekDays|Mois|Semaine|rollingHours|weekHours/).map(el => el.textContent.replace(/[‹\s]/g, ''));
const rowKeys = () => screen.getAllByTestId(/^row-/).map(el => el.getAttribute('data-testid').replace('row-', ''));

afterEach(() => cleanup());

describe('SlotViewList — sections rollingDays / weekDays', () => {
    test('sans tâche : lignes rollingDays et weekDays présentes, today/tomorrow et le present mercredi mappés', () => {
        render(<SlotViewList tasks={[]} conf={CONF} snapDates={SNAP_WED} />);
        expect(screen.getByText(/rollingDays/)).toBeInTheDocument();
        expect(screen.getByText(/weekDays/)).toBeInTheDocument();
        const p = paths();
        // rollingDays (principal) : today/tomorrow structurels, affichés même vides.
        expect(p).toContain('today');
        expect(p).toContain('tomorrow');
        // weekDays (secondaire) : seul le present (mercredi) est affiché sans tâche ; jeudi
        // (future) est masqué faute de tâche (cf. describe dédié plus bas).
        expect(p).toContain('this_month this_week mercredi');
        expect(p).not.toContain('this_month this_week jeudi');
    });

    test('ordre B : rollingDays → weekDays → Semaine → Mois (du plus profond au plus superficiel)', () => {
        render(<SlotViewList tasks={[]} conf={CONF} snapDates={SNAP_WED} />);
        const h = headerTexts();
        expect(h.indexOf('rollingDays')).toBeLessThan(h.indexOf('weekDays'));
        expect(h.indexOf('weekDays')).toBeLessThan(h.indexOf('Semaine'));
        expect(h.indexOf('Semaine')).toBeLessThan(h.indexOf('Mois'));
    });

    test('week-end (today=vendredi) : weekDays present=vendredi, future vide', () => {
        render(<SlotViewList tasks={[]} conf={CONF} snapDates={SNAP_FRI} />);
        expect(screen.getByText(/weekDays/)).toBeInTheDocument();
        const p = paths();
        expect(p).toContain('this_month this_week vendredi');
        expect(p).not.toContain('this_month this_week samedi');
    });

    // Les 5 weekdays portent une tâche → tous affichés en Past (today=samedi).
    const TASKS_ALL_WEEKDAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi']
        .map((d, i) => ({ id: i + 1, title: d, slotExpr: `this_week ${d}` }));

    test('week-end (today=samedi) : Present/Future vides, Past = les weekdays passés porteurs de tâche (ligne weekDays affichée)', () => {
        render(<SlotViewList tasks={TASKS_ALL_WEEKDAYS} conf={CONF} snapDates={SNAP_SAT} />);
        expect(screen.getByText(/rollingDays/)).toBeInTheDocument();
        expect(screen.getByText(/weekDays/)).toBeInTheDocument();
        const p = paths();
        expect(p).toContain('this_month this_week lundi');
        expect(p).toContain('this_month this_week vendredi');
    });

    test('colonne Past : les weekdays passés (porteurs de tâche) sont empilés de bas en haut (vendredi en haut, lundi en bas)', () => {
        render(<SlotViewList tasks={TASKS_ALL_WEEKDAYS} conf={CONF} snapDates={SNAP_SAT} />);
        const p = paths();
        // today=samedi → les 5 weekdays sont en Past. Ordre vertical inversé : le plus
        // récent (vendredi) en haut (index DOM le plus petit), le plus ancien (lundi) en bas.
        expect(p.indexOf('this_month this_week vendredi'))
            .toBeLessThan(p.indexOf('this_month this_week jeudi'));
        expect(p.indexOf('this_month this_week jeudi'))
            .toBeLessThan(p.indexOf('this_month this_week lundi'));
    });

    test('ligne heure rolling (primaire) toujours affichée même sans tâche ; weekHours (secondaire) seulement si tâches', () => {
        render(<SlotViewList tasks={[]} conf={CONF} snapDates={SNAP_WED} />);
        // rollingDays = type de jour PRINCIPAL de la vue list → sa ligne heure est structurelle.
        expect(screen.getByText(/rollingHours/)).toBeInTheDocument();
        // weekDays = type SECONDAIRE → pas de ligne heure sans tâche heure weekday.
        expect(screen.queryByText(/weekHours/)).not.toBeInTheDocument();
        cleanup();
        render(<SlotViewList tasks={[{ id: 1, title: 'a', slotExpr: 'today matin' }]} conf={CONF} snapDates={SNAP_WED} />);
        expect(screen.getByText(/rollingHours/)).toBeInTheDocument();
        expect(paths()).toContain('today matin');
    });

    test('une seule ligne heure par section : matin et aprem cohabitent dans la même ligne (Present/Future)', () => {
        render(<SlotViewList tasks={[
            { id: 1, title: 'a', slotExpr: 'today matin' },
            { id: 2, title: 'b', slotExpr: 'today aprem' },
        ]} conf={CONF} snapDates={SNAP_WED} />);
        expect(rowKeys().filter(k => k === 'rolling-heure')).toHaveLength(1);
        const p = paths();
        expect(p).toContain('today matin');
        expect(p).toContain('today aprem');
    });

    test('entrelacement heure : rolling puis weekDays', () => {
        render(<SlotViewList tasks={[
            { id: 1, title: 'a', slotExpr: 'today matin' },
            { id: 2, title: 'b', slotExpr: 'this_week mercredi matin' },
        ]} conf={CONF} snapDates={SNAP_WED} />);
        const p = paths();
        expect(p).toContain('today matin');
        expect(p).toContain('this_month this_week mercredi matin');
        // rollingDays (jour) avant weekDays (jour), puis heure rolling avant heure weekDays
        expect(p.indexOf('today matin')).toBeLessThan(p.indexOf('this_month this_week mercredi matin'));
    });

    test('niveau heure (rollingHours) au-dessus du niveau jour (rollingDays/weekDays)', () => {
        render(<SlotViewList tasks={[{ id: 1, title: 'a', slotExpr: 'today matin' }]} conf={CONF} snapDates={SNAP_WED} />);
        const h = headerTexts();
        expect(h.indexOf('rollingHours')).toBeLessThan(h.indexOf('rollingDays'));
    });

    test('rollingDays précède toujours weekDays (garanti par construction, pas par le hasard des données)', () => {
        render(<SlotViewList tasks={[]} conf={CONF} snapDates={SNAP_WED} />);
        const keys = rowKeys();
        expect(keys.indexOf('rolling-jour')).toBeLessThan(keys.indexOf('weekdays-jour'));
    });

    test('rolling précède weekdays au niveau heure quand les deux ont des tâches', () => {
        render(<SlotViewList tasks={[
            { id: 1, title: 'a', slotExpr: 'today matin' },
            { id: 2, title: 'b', slotExpr: 'this_week mercredi matin' },
            { id: 3, title: 'c', slotExpr: 'today aprem' },
            { id: 4, title: 'd', slotExpr: 'this_week mercredi aprem' },
        ]} conf={CONF} snapDates={SNAP_WED} />);
        const keys = rowKeys();
        expect(keys.indexOf('rolling-heure')).toBeLessThan(keys.indexOf('weekdays-heure'));
        expect(keys.indexOf('rolling-jour')).toBeLessThan(keys.indexOf('weekdays-jour'));
    });

    test('niveau max = jour (3) : pas de ligne heure, mais les cases today/mercredi restent sans inner pour que les tâches heure y bubblent (ne disparaissent pas)', () => {
        render(<SlotViewList tasks={[
            { id: 1, title: 'a', slotExpr: 'today matin' },
            { id: 2, title: 'b', slotExpr: 'this_week mercredi aprem' },
        ]} conf={{ ...CONF, levelMaxIncluded: 3 }} snapDates={SNAP_WED} />);
        expect(rowKeys()).not.toContain('rolling-heure');
        expect(rowKeys()).not.toContain('weekdays-heure');
        // inner vide : sinon le placement (placeTasks) mettrait ces tâches heure dans une case heure absente
        // de la mise en page, et elles disparaîtraient.
        expect(innerOf('today')).toBe('');
        expect(innerOf('this_month this_week mercredi')).toBe('');
    });

    test('niveau max = heure (4, sans restriction) : les cases today/mercredi gardent matin/aprem en inner', () => {
        render(<SlotViewList tasks={[
            { id: 1, title: 'a', slotExpr: 'today matin' },
            { id: 2, title: 'b', slotExpr: 'this_week mercredi aprem' },
        ]} conf={CONF} snapDates={SNAP_WED} />);
        expect(innerOf('today')).toBe('matin,aprem');
        expect(innerOf('this_month this_week mercredi')).toBe('matin,aprem');
    });

    test('niveau max = semaine (2) : pas de lignes rollingDays / weekDays', () => {
        render(<SlotViewList tasks={[]} conf={{ ...CONF, levelMaxIncluded: 2 }} snapDates={SNAP_WED} />);
        expect(screen.queryByText(/rollingDays/)).not.toBeInTheDocument();
        expect(screen.queryByText(/weekDays/)).not.toBeInTheDocument();
    });

    test('tâche sur un jour passé (mardi aprem, today=mercredi) : pas de ligne heure weekDays (secondaire), bubble sur weekDays', () => {
        render(<SlotViewList tasks={[
            { id: 1, title: 'a', slotExpr: 'this_week mardi aprem' },
        ]} conf={CONF} snapDates={SNAP_WED} />);
        // Section secondaire : la tâche du jour passé ne crée pas de ligne 'weekdays-heure'.
        expect(screen.queryByText(/weekHours/)).not.toBeInTheDocument();
        const keys = rowKeys();
        expect(keys).not.toContain('weekdays-heure');
        // La ligne weekDays reste affichée avec la case mardi (Past) : la tâche y bubble.
        expect(keys).toContain('weekdays-jour');
        expect(paths()).toContain('this_month this_week mardi');
    });

    test('tâche sur un jour futur (vendredi aprem, today=mercredi) : symétrique, pas de ligne heure weekDays non plus', () => {
        render(<SlotViewList tasks={[
            { id: 1, title: 'a', slotExpr: 'this_week vendredi aprem' },
        ]} conf={CONF} snapDates={SNAP_WED} />);
        expect(screen.queryByText(/weekHours/)).not.toBeInTheDocument();
        expect(rowKeys()).not.toContain('weekdays-heure');
        expect(paths()).toContain('this_month this_week vendredi');
    });

    test('tâche sur tomorrow aprem (jour futur rolling) : la ligne heure rolling (primaire) reste toujours affichée', () => {
        render(<SlotViewList tasks={[
            { id: 1, title: 'a', slotExpr: 'tomorrow aprem' },
        ]} conf={CONF} snapDates={SNAP_WED} />);
        // rollingHours (primaire) toujours présente ; weekHours (secondaire) absente.
        expect(screen.getByText(/rollingHours/)).toBeInTheDocument();
        expect(screen.queryByText(/weekHours/)).not.toBeInTheDocument();
        expect(rowKeys()).toContain('rolling-heure');
        expect(paths()).toContain('tomorrow');
    });
});

describe('SlotViewList — weekDays (secondaire) : slots Past/Future masqués sans tâche', () => {
    test('sans tâche (today=mercredi) : present (mercredi) affiché, mais jeudi (future vide) masqué', () => {
        render(<SlotViewList tasks={[]} conf={CONF} snapDates={SNAP_WED} />);
        const p = paths();
        expect(p).toContain('this_month this_week mercredi'); // present : toujours affiché
        expect(p).not.toContain('this_month this_week jeudi'); // future vide : masqué
    });

    test('jour futur vide masqué, jour futur avec tâche affiché (today=mercredi)', () => {
        // vendredi porte une tâche → affiché ; jeudi reste vide → masqué.
        render(<SlotViewList tasks={[
            { id: 1, title: 'a', slotExpr: 'this_week vendredi' },
        ]} conf={CONF} snapDates={SNAP_WED} />);
        const p = paths();
        expect(p).toContain('this_month this_week vendredi');
        expect(p).not.toContain('this_month this_week jeudi');
    });

    test('filtre créneau actif : la tâche multiple ne fait plus afficher le slot de son autre créneau', () => {
        // tâche sur jeudi ET vendredi, filtre sur vendredi : jeudi ne porte plus la tâche → masqué.
        const tasks = [{ id: 1, title: 'a', slotExpr: 'this_week jeudi vendredi' }];
        render(<SlotViewList tasks={tasks} conf={CONF} snapDates={SNAP_WED} filterSlots={['this_month this_week vendredi']} />);
        const p = paths();
        expect(p).toContain('this_month this_week vendredi');
        expect(p).not.toContain('this_month this_week jeudi');
    });

    test('sans filtre créneau : la tâche multiple fait afficher les deux slots', () => {
        const tasks = [{ id: 1, title: 'a', slotExpr: 'this_week jeudi vendredi' }];
        render(<SlotViewList tasks={tasks} conf={CONF} snapDates={SNAP_WED} filterSlots={[]} />);
        const p = paths();
        expect(p).toContain('this_month this_week vendredi');
        expect(p).toContain('this_month this_week jeudi');
    });

    test('jour passé vide masqué, jour passé avec tâche affiché (today=mercredi)', () => {
        // mardi porte une tâche → affiché ; lundi reste vide → masqué.
        render(<SlotViewList tasks={[
            { id: 1, title: 'a', slotExpr: 'this_week mardi aprem' },
        ]} conf={CONF} snapDates={SNAP_WED} />);
        const p = paths();
        expect(p).toContain('this_month this_week mardi');
        expect(p).not.toContain('this_month this_week lundi');
    });

    test('week-end (today=samedi) sans tâche : aucun weekday à afficher → ligne weekDays omise', () => {
        render(<SlotViewList tasks={[]} conf={CONF} snapDates={SNAP_SAT} />);
        expect(screen.getByText(/rollingDays/)).toBeInTheDocument();
        expect(screen.queryByText(/weekDays/)).not.toBeInTheDocument();
    });
});

describe('SlotViewList — fusion today (rollingDays conservée, étape 3)', () => {
    const EQ_WED = 'mercredi';

    test('sans tâche : ni case mercredi ni jeudi, ligne weekDays omise (plus de Present forcé)', () => {
        render(<SlotViewList tasks={[]} conf={CONF} snapDates={SNAP_WED} fusionWeekday={EQ_WED} />);
        const p = paths();
        expect(p).toContain('today');
        expect(p).toContain('tomorrow');
        expect(p).not.toContain('this_month this_week mercredi');
        expect(rowKeys()).not.toContain('weekdays-jour');
    });

    test('tâches sur mercredi, mercredi matin et jeudi : aucune case weekday, pas de ligne weekHours', () => {
        const tasks = [
            { id: 1, slotExpr: 'this_week mercredi' },
            { id: 2, slotExpr: 'this_week mercredi matin' },
            { id: 3, slotExpr: 'this_week jeudi' },
        ];
        render(<SlotViewList tasks={tasks} conf={CONF} snapDates={SNAP_WED} fusionWeekday={EQ_WED} />);
        const p = paths();
        expect(p).not.toContain('this_month this_week mercredi');
        expect(p).not.toContain('this_month this_week jeudi');
        expect(rowKeys()).not.toContain('weekdays-jour');
        expect(rowKeys()).not.toContain('weekdays-heure');
        expect(rowKeys()).toContain('rolling-heure');
    });

    test('tâche sur un jour restant (lundi) : ligne weekDays affichée avec lundi seul, en Past', () => {
        render(<SlotViewList tasks={[{ id: 1, slotExpr: 'this_week lundi' }]} conf={CONF} snapDates={SNAP_WED} fusionWeekday={EQ_WED} />);
        expect(rowKeys()).toContain('weekdays-jour');
        expect(screen.getByTestId('lcell-weekdays-jour-past').textContent).toBe('this_month this_week lundi');
        expect(screen.getByTestId('lcell-weekdays-jour-present').textContent).toBe('');
        expect(screen.getByTestId('lcell-weekdays-jour-future').textContent).toBe('');
    });

    test('table vide (week-end) : affichage inchangé', () => {
        render(<SlotViewList tasks={[]} conf={CONF} snapDates={SNAP_WED} fusionWeekday={{}} />);
        expect(paths()).toContain('this_month this_week mercredi');
        expect(rowKeys()).toContain('weekdays-jour');
    });
});

describe('SlotViewList — zone « Autres créneaux » (mêmes règles que la vue ligne)', () => {
    const zoneCells = () => screen.getAllByTestId(/^list-others-\d+$/);

    test('toujours affichée, même vide : puce « Autres créneaux · 0 » puis une cellule par colonne, en bas', () => {
        render(<SlotViewList tasks={[{ id: 't1', slotExpr: 'this_week mardi' }]} conf={CONF} snapDates={SNAP_WED} />);
        expect(screen.getByTestId('others-header')).toHaveTextContent('Autres créneaux');
        expect(screen.getByTestId('others-count')).toHaveTextContent('0');
        expect(zoneCells()).toHaveLength(3);
        const lastSlot = screen.getAllByTestId('slot').at(-1);
        expect(lastSlot.compareDocumentPosition(screen.getByTestId('others-header')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(screen.getByTestId('others-header').compareDocumentPosition(zoneCells()[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    test('tâches sans créneau ou au créneau illisible : dans la zone, réparties en boucle, avec leur créneau', () => {
        const tasks = [{ id: 'vide', slotExpr: '', order: 1 }, { id: 'illisible', slotExpr: 'xyz', order: 2 }, { id: 'mardi', slotExpr: 'this_week mardi', order: 3 }];
        render(<SlotViewList tasks={tasks} conf={CONF} snapDates={SNAP_WED} />);
        expect(screen.getByTestId('others-count')).toHaveTextContent('2');
        expect(screen.getByTestId('list-others-0')).toHaveTextContent('vide');
        expect(screen.getByTestId('list-others-1')).toHaveTextContent('illisible');
        expect(screen.getAllByTestId('other-task').every(el => el.getAttribute('data-show-slot-expr') === 'true')).toBe(true);
    });
});
