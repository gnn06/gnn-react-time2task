import { vi, describe, test, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Slot dépend de Redux/dnd/api : stub. On teste la seule responsabilité de SlotViewLine, la mise en forme des lignes
// calculées (créneaux affichés et placement couverts au niveau data, line-view.test.js).
vi.mock('./slot', () => ({
    default: ({ slot, placedTasks, readOnly }) => (
        <span data-testid="slot" data-path={slot.path} data-tasks={placedTasks.map(t => t.id).join(',')} data-readonly={String(!!readOnly)}>{slot.path}</span>
    )
}));

vi.mock('./task-in-slot', () => ({
    default: ({ task, showSlotExpr }) => <span data-testid="other-task" data-show-slot-expr={String(!!showSlotExpr)}>{task.id}</span>
}));

vi.mock('./line-filtered-slot', () => ({
    default: ({ filtered, crumbPrefix }) => <>
        {crumbPrefix}
        <span data-testid="line-filtered" data-path={filtered.slot.path} data-tasks={filtered.tasks.map(t => t.id).join(',')}>{filtered.title}</span>
    </>
}));

import SlotViewLine from './slotviewline';

const paths = () => screen.getAllByTestId('slot').map(el => el.getAttribute('data-path'));
const tasksOf = (path) => screen.getAllByTestId('slot').find(el => el.getAttribute('data-path') === path)?.getAttribute('data-tasks');

afterEach(() => cleanup());

describe('SlotViewLine', () => {
    test('filtre this_week : une case par jour, ligne weekDays', () => {
        // Famille fixée : sans snapDates, le jour courant viendrait de l'horloge (ligne rollingDays en semaine).
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: null, families: ['weekDays'] }} />);
        expect(paths()).toEqual([
            'this_month this_week lundi', 'this_month this_week mardi', 'this_month this_week mercredi',
            'this_month this_week jeudi', 'this_month this_week vendredi',
        ]);
    });

    test('sans en-têtes : ni « Créneau », ni titres de ligne (familles)', () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays', 'rollingDays'] }} snapDates={SNAP_WED} />);
        expect(screen.queryByText('Créneau')).not.toBeInTheDocument();
        expect(screen.queryByText(/weekDays|rollingDays/)).not.toBeInTheDocument();
    });

    test('les tâches placées sont passées à leur case', () => {
        const tasks = [{ id: 't1', slotExpr: 'this_month this_week mardi' }];
        render(<SlotViewLine tasks={tasks} filterSlots={['this_month this_week']} />);
        expect(tasksOf('this_month this_week mardi')).toBe('t1');
        expect(tasksOf('this_month this_week lundi')).toBe('');
    });

    test('niveau enregistré = semaine sous un filtre this_week : la seule case this_week', () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 2 }} />);
        expect(paths()).toEqual(['this_month this_week']);
    });

    // this_week = lundi 2023-12-18 ; today stocké = mercredi 2023-12-20.
    const SNAP_WED = [{ slotid: 'this_week', date: '2023-12-18' }, { slotid: 'today', date: '2023-12-20' }];

    test('deux familles, today stocké = mercredi : ligne rollingDays avec today sous mercredi', () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays', 'rollingDays'] }} snapDates={SNAP_WED} />);
        expect(screen.getByTestId('line-rollingDays-2')).toHaveTextContent('this_month this_week today');
    });

    test('famille rollingDays seule : pas de ligne weekDays', () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['rollingDays'] }} snapDates={SNAP_WED} />);
        expect(screen.queryByTestId(/^line-weekDays-/)).not.toBeInTheDocument();
        expect(paths()).toEqual(['this_month this_week today', 'this_month this_week tomorrow']);
    });

    test('fusion today : today, tomorrow et tomorrow + 1 remplacent leur weekday sur la ligne weekDays, pas de ligne rollingDays', () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays', 'rollingDays'] }}
            snapDates={SNAP_WED} fusionWeekday={'mercredi'} />);
        expect(screen.queryByTestId(/^line-rollingDays-/)).not.toBeInTheDocument();
        expect(paths()).toEqual(['this_month this_week lundi', 'this_month this_week mardi', 'this_month this_week today',
            'this_month this_week tomorrow', 'this_month this_week tomorrow + 1']);
    });

    const zoneCells = () => screen.getAllByTestId(/^line-others-\d+$/);

    test('zone « Autres créneaux » : dernière ligne, une cellule par colonne, présente même vide', () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays'] }} />);
        expect(zoneCells()).toHaveLength(5);
        expect(screen.getAllByTestId(/^line-\w+-\d+$/).at(-1)).toBe(zoneCells().at(-1));
    });

    test('zone « Autres créneaux » : puce « Autres créneaux · 0 » en tête, sur toute la largeur, même vide', () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays'] }} />);
        const header = screen.getByTestId('line-others-header');
        expect(header).toHaveTextContent('Autres créneaux');
        expect(screen.getByTestId('line-others-count')).toHaveTextContent('0');
        expect(header.closest('[style]')).toHaveStyle({ gridColumn: 'span 5' });
        expect(header.compareDocumentPosition(zoneCells()[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    test('zone « Autres créneaux » : le compteur donne le nombre de tâches de la zone', () => {
        const tasks = [{ id: 't1', slotExpr: 'this_month this_week today' }, { id: 't2', slotExpr: 'this_month this_week tomorrow' }];
        render(<SlotViewLine tasks={tasks} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays'] }} />);
        expect(screen.getByTestId('line-others-count')).toHaveTextContent('2');
    });

    test('zone « Autres créneaux » : info-bulle sur la puce', async () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays'] }} />);
        await userEvent.hover(screen.getByTestId('line-others-header'));
        expect(await screen.findByRole('tooltip')).toHaveTextContent('Tâches du filtre qui ne sont dans aucune case affichée');
    });

    test('zone « Autres créneaux » : reçoit la tâche remontée (famille non cochée), avec son créneau', () => {
        const tasks = [{ id: 't1', slotExpr: 'this_month this_week today' }];
        render(<SlotViewLine tasks={tasks} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays'] }} />);
        expect(screen.getByTestId('line-others-0')).toHaveTextContent('t1');
        expect(screen.getByTestId('other-task')).toHaveAttribute('data-show-slot-expr', 'true');
    });

    test('case du créneau filtré : « Sans jour », au-dessus des cases, avec la tâche posée sur le créneau filtré', () => {
        const tasks = [{ id: 't1', slotExpr: 'this_month this_week' }];
        render(<SlotViewLine tasks={tasks} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays'] }} />);
        const filtered = screen.getByTestId('line-filtered');
        expect(filtered).toHaveTextContent('Sans jour');
        expect(filtered).toHaveAttribute('data-tasks', 't1');
        expect(filtered.compareDocumentPosition(screen.getAllByTestId('slot')[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(screen.queryByTestId('other-task')).not.toBeInTheDocument();
    });

    test('case du créneau filtré : présente même vide ; absente au niveau du filtre', () => {
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays'] }} />);
        expect(screen.getByTestId('line-filtered')).toHaveAttribute('data-tasks', '');
        cleanup();
        render(<SlotViewLine tasks={[]} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 2 }} />);
        expect(screen.queryByTestId('line-filtered')).not.toBeInTheDocument();
    });

    test('zone « Autres créneaux » : tâches réparties sur les colonnes, dans l\'ordre', () => {
        const tasks = [1, 2, 3, 4, 5, 6].map(order => ({ id: `t${order}`, slotExpr: 'this_month this_week today', order }));
        render(<SlotViewLine tasks={tasks} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays'] }} />);
        expect(zoneCells().map(cell => cell.textContent)).toEqual(['t1t6', 't2', 't3', 't4', 't5']);
    });

    test('aucune case pour les familles cochées : tableau réduit à la zone, qui reçoit les tâches', () => {
        const tasks = [{ id: 't1', slotExpr: 'this_month next_week lundi' }];
        render(<SlotViewLine tasks={tasks} filterSlots={['this_month next_week']} conf={{ levelMaxIncluded: 3, families: ['rollingDays'] }} snapDates={SNAP_WED} />);
        expect(screen.queryAllByTestId('slot')).toHaveLength(0);
        expect(zoneCells()).toHaveLength(1);
        expect(screen.getByTestId('line-others-0')).toHaveTextContent('t1');
    });

    test('jour décalé tomorrow + 1 portant une tâche : case sous vendredi (today stocké = mercredi)', () => {
        const tasks = [{ id: 't1', slotExpr: 'today + 2' }];
        render(<SlotViewLine tasks={tasks} filterSlots={['this_month this_week']} conf={{ levelMaxIncluded: 3, families: ['weekDays', 'rollingDays'] }} snapDates={SNAP_WED} />);
        expect(screen.getByTestId('line-rollingDays-4')).toHaveTextContent('this_month this_week tomorrow + 1');
    });

    test('semaine décalée portant une tâche : colonne après following_week (filtre this_month, niveau Week)', () => {
        const tasks = [{ id: 't1', slotExpr: 'this_week + 3' }];
        render(<SlotViewLine tasks={tasks} filterSlots={['this_month']} conf={{ levelMaxIncluded: 2 }} />);
        expect(paths().at(-1)).toBe('this_month following_week + 1');
    });

    test('sans filtre créneau : aperçu grisé, message par-dessus de la vue today (fusion, Voir autour), cases en lecture seule', () => {
        const tasks = [{ id: 't1', slotExpr: 'this_month this_week lundi' }];
        render(<SlotViewLine tasks={tasks} filterSlots={[]} snapDates={SNAP_WED} />);
        // Message par-dessus l'aperçu, hors de la zone grisée (lisible, non masqué aux lecteurs d'écran).
        const message = screen.getByTestId('line-preview-message');
        expect(message).toHaveTextContent('Choisir un créneau à filtrer');
        expect(screen.getByTestId('line-preview')).toHaveAttribute('aria-hidden', 'true');
        expect(screen.getByTestId('line-preview')).not.toContainElement(message);
        expect(screen.queryByText(/Aperçu : aucun filtre créneau/)).not.toBeInTheDocument();
        expect(screen.getByTestId('line-others-count')).toHaveTextContent('0');
        // Parents et frères dépliés, puis la case today fusionnée ; aucune tâche, même si des tâches passent le filtre.
        expect(paths()).toEqual(['this_month', 'this_month this_week', 'this_month this_week mardi',
            'this_month this_week today', 'this_month this_week tomorrow']);
        expect(screen.getAllByTestId('slot').map(el => el.getAttribute('data-tasks'))).toEqual(['', '', '', '', '']);
        expect(screen.getAllByTestId('slot').every(el => el.getAttribute('data-readonly') === 'true')).toBe(true);
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    test('filtre à plusieurs créneaux : un message dit que la vue ne prend qu\'un créneau, pas de grille', () => {
        const tasks = [{ id: 't1', slotExpr: 'this_month this_week lundi' }];
        render(<SlotViewLine tasks={tasks} filterSlots={['this_month this_week lundi', 'this_month this_week mardi']}
            conf={{ levelMaxIncluded: 3 }} snapDates={SNAP_WED} />);
        expect(screen.queryAllByTestId('slot')).toHaveLength(0);
        expect(screen.queryAllByTestId(/^line-others-\d+$/)).toHaveLength(0);
        expect(screen.getByText(/n'affiche qu'un seul créneau/)).toBeInTheDocument();
    });
});

describe('SlotViewLine — « Voir autour »', () => {
    const W = 'this_month this_week';
    const AROUND = { filtered: `${W} mardi`, parents: ['this_month', W], before: [`${W} lundi`], after: [`${W} mercredi`] };
    const TASKS = [{ id: 'w', slotExpr: 'this_week' }, { id: 'l1', slotExpr: 'lundi' }, { id: 'l2', slotExpr: 'lundi matin' },
        { id: 'ma', slotExpr: 'mardi' }];
    const renderAround = (props = {}) => render(<SlotViewLine tasks={TASKS} filterSlots={[`${W} mardi`]}
        conf={{ levelMaxIncluded: 3, families: ['weekDays'] }} around={AROUND} {...props} />);

    test('parents et frères repliés : puces avec compteur, pas de case', () => {
        renderAround();
        expect(screen.getByTestId(`around-count-this_month`)).toHaveTextContent('0');
        expect(screen.getByTestId(`around-count-${W}`)).toHaveTextContent('1');
        expect(screen.getByTestId(`around-count-${W} lundi`)).toHaveTextContent('2');
        expect(screen.getByTestId(`around-count-${W} mercredi`)).toHaveTextContent('0');
        expect(paths()).toEqual([`${W} mardi`]);
    });

    test('deux voisins dans une colonne (un par famille) : deux puces empilées, chacune dépliable', async () => {
        const around = { ...AROUND, after: [`${W} mercredi`, `${W} today`] };
        render(<SlotViewLine tasks={TASKS} filterSlots={[`${W} mardi`]} conf={{ levelMaxIncluded: 3, families: ['weekDays'] }} around={around} />);
        const column = screen.getByTestId(`around-neighbor-${W} mercredi`);
        expect(column).toContainElement(screen.getByTestId(`around-crumb-${W} today`));
        await userEvent.click(screen.getByLabelText(`expand-${W} today`));
        expect(paths()).toContain(`${W} today`);
        expect(screen.getByTestId(`around-count-${W} mercredi`)).toBeInTheDocument();
    });

    test('créneau filtré : puce sans compteur ni bouton', () => {
        renderAround();
        expect(screen.getByTestId(`around-crumb-${W} mardi`)).toHaveTextContent('mardi');
        expect(screen.queryByTestId(`around-count-${W} mardi`)).not.toBeInTheDocument();
        expect(screen.queryByLabelText(`expand-${W} mardi`)).not.toBeInTheDocument();
    });

    test('déplier un frère : sa case au niveau direct, avec ses tâches et celles de ses sous-créneaux', async () => {
        renderAround();
        await userEvent.click(screen.getByLabelText(`expand-${W} lundi`));
        expect(tasksOf(`${W} lundi`)).toBe('l1,l2');
        expect(screen.queryByTestId(`around-count-${W} lundi`)).not.toBeInTheDocument();
    });

    test('déplier un parent : sa case avec ses seules tâches posées directement', async () => {
        renderAround();
        await userEvent.click(screen.getByLabelText(`expand-${W}`));
        expect(tasksOf(W)).toBe('w');
    });

    test('changement de filtre : les dépliages sont remis à zéro', async () => {
        const { rerender } = renderAround();
        await userEvent.click(screen.getByLabelText(`expand-${W} lundi`));
        const around = { filtered: `${W} jeudi`, parents: ['this_month', W], before: [`${W} mercredi`], after: [`${W} vendredi`] };
        rerender(<SlotViewLine tasks={TASKS} filterSlots={[`${W} jeudi`]} conf={{ levelMaxIncluded: 3, families: ['weekDays'] }} around={around} />);
        await userEvent.click(screen.getByLabelText(`expand-${W} mercredi`));
        rerender(<SlotViewLine tasks={TASKS} filterSlots={[`${W} mardi`]} conf={{ levelMaxIncluded: 3, families: ['weekDays'] }} around={AROUND} />);
        expect(screen.getByLabelText(`expand-${W} lundi`)).toBeInTheDocument();
    });

    test('niveau Hour : case « Sans heure » dans la cellule du créneau filtré, entre sa puce et ses cases', () => {
        renderAround({ conf: { levelMaxIncluded: 4, families: ['weekDays'] } });
        const cell = screen.getByTestId('around-filtered');
        const filtered = screen.getByTestId('line-filtered');
        expect(cell).toContainElement(filtered);
        expect(filtered).toHaveTextContent('Sans heure');
        expect(filtered).toHaveAttribute('data-tasks', 'ma');
        const crumb = screen.getByTestId(`around-crumb-${W} mardi`);
        expect(crumb.compareDocumentPosition(filtered) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(filtered.compareDocumentPosition(screen.getAllByTestId('slot')[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    const SNAP = [{ slotid: 'this_week', date: '2023-12-18' }, { slotid: 'today', date: '2023-12-20' }];
    const BOTH = { levelMaxIncluded: 3, families: ['weekDays', 'rollingDays'] };
    const before = (a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

    test('sans fusion, deux familles : une puce par jour de tête puis sa case, today (filtré) d\'abord, puce neutre pour mercredi, sans titres de famille', () => {
        const around = { filtered: `${W} today`, parents: ['this_month', W], before: [`${W} mardi`], after: [`${W} jeudi`, `${W} tomorrow`] };
        render(<SlotViewLine tasks={[]} filterSlots={[`${W} today`]} conf={BOTH} snapDates={SNAP} around={around} />);
        const cell = screen.getByTestId('around-filtered');
        const wedCrumb = screen.getByTestId(`around-crumb-${W} mercredi`);
        const todayCrumb = screen.getByTestId(`around-crumb-${W} today`);
        expect(cell).toContainElement(wedCrumb);
        expect(screen.queryByLabelText(`expand-${W} mercredi`)).not.toBeInTheDocument();
        expect(screen.queryByTestId(`around-count-${W} mercredi`)).not.toBeInTheDocument();
        const slot = (path) => screen.getAllByTestId('slot').find(el => el.getAttribute('data-path') === path);
        // Bloc du créneau filtré en premier : le fil d'Ariane est en haut de la cellule.
        expect(before(todayCrumb, slot(`${W} today`))).toBe(true);
        expect(before(slot(`${W} today`), wedCrumb)).toBe(true);
        expect(before(wedCrumb, slot(`${W} mercredi`))).toBe(true);
        expect(cell).not.toHaveTextContent(/weekDays|rollingDays/);
    });

    test('filtre semaine, deux familles : une seule puce, puis chaque ligne, sans titres ni en-têtes', () => {
        const around = { filtered: W, parents: ['this_month'], before: [], after: ['this_month next_week'] };
        render(<SlotViewLine tasks={[]} filterSlots={[W]} conf={BOTH} snapDates={SNAP} around={around} />);
        expect(screen.getAllByTestId(`around-crumb-${W}`)).toHaveLength(1);
        expect(screen.queryByText(/weekDays|rollingDays|Créneau|Au-dessus/)).not.toBeInTheDocument();
    });

    test('zone « Autres créneaux » : puce dans la colonne du créneau filtré, au-dessus de la zone', () => {
        const around = { filtered: `${W} mardi`, parents: ['this_month', W], before: [`${W} lundi`], after: [`${W} mercredi`] };
        render(<SlotViewLine tasks={[]} filterSlots={[`${W} mardi`]} conf={{ levelMaxIncluded: 3, families: ['weekDays'] }} around={around} />);
        const header = screen.getByTestId('line-others-header');
        expect(header).toHaveTextContent('Autres créneaux');
        expect(header.compareDocumentPosition(screen.getByTestId('line-others-0')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(header.closest('[style]')).toHaveStyle({ gridColumn: '2' });
    });

    test('sans voisinage : rendu habituel, sans puce', () => {
        render(<SlotViewLine tasks={TASKS} filterSlots={[`${W} mardi`]} conf={{ levelMaxIncluded: 3, families: ['weekDays'] }} />);
        expect(screen.queryByTestId(`around-crumb-${W} mardi`)).not.toBeInTheDocument();
    });
});
