import Slot from "./slot";
import TaskInSlot from "./task-in-slot";
import { taskCompareOrder } from "../data/task";
import { DashedTable, DashedColumnHeader, DashedRowHeader, DashedCell } from "./dashed-table";
import { normalizeTasks } from "../data/view-tasks";
import { placeTasks } from "../data/view-placement";
import { buildLineGrid, layoutLine, lineCells } from "../data/line-view";
import { getCurrentWeekdayId } from "../data/slot-date";
import { rowLabel } from "./level-label";

const NO_TASKS = [];

/**
 * Vue ligne : rendu du pipeline A (normalizeTasks) → B (buildLineGrid) → C (placeTasks) → D (layoutLine),
 * cf. docs/vue-refactor.md et docs/line-view-spec.md. Le composant ne fait que la mise en forme des lignes calculées.
 * @param {tasks} tasks après filtrage
 * @param {conf} conf issue du store (levelMaxIncluded : niveau enregistré, ramené dans les niveaux proposés ; families)
 * @param snapDates le jour courant vient du today STOCKÉ, pas de l'horloge système
 * @param {string[]} filterSlots chemins du filtre créneau actif : la vue n'affiche que des créneaux qu'il contient
 */
export default function SlotViewLine({ tasks, conf, snapDates, filterSlots = [], dayEquivalence }) {
    const normalized = normalizeTasks(tasks, { dayEquivalence, filterSlots });
    const cells = lineCells(filterSlots, { levelMaxIncluded: conf?.levelMaxIncluded ?? null, families: conf?.families }, getCurrentWeekdayId(snapDates), dayEquivalence);
    const { grid, tasksByPath } = placeTasks(buildLineGrid(cells), normalized, dayEquivalence);
    const { columns, rows, others } = layoutLine(grid, cells, tasksByPath);

    // Aucun filtre (étape 3 de la spec) hors périmètre : la vue ligne suit le filtre créneau.
    if (!others) return <div className="p-2">Choisir un créneau à filtrer pour afficher la vue ligne.</div>;
    // Sans case pour les familles cochées, le tableau est réduit à la zone « Autres créneaux » (une colonne).
    const span = { gridColumn: `span ${Math.max(columns, 1)}` };

    return (
        <DashedTable columns={Math.max(columns, 1)}>
            <DashedColumnHeader style={span}>Créneau</DashedColumnHeader>
            {rows.flatMap(row => [
                <DashedRowHeader key={row.key + "-h"}>{rowLabel(row.titleKey)}</DashedRowHeader>,
                ...row.cells.map(cell =>
                    <DashedCell key={cell.testId} data-testid={cell.testId}>
                        {cell.slots.map(slot => <Slot key={slot.path} slot={slot} placedTasks={tasksByPath.get(slot.path) ?? NO_TASKS} />)}
                    </DashedCell>),
            ])}
            <DashedRowHeader>{rowLabel('autres')}</DashedRowHeader>
            {/* Sous-grille : la zone reprend les colonnes du tableau, une carte par colonne avec la même marge qu'une
                cellule (px-2), retour à la ligne. Pas de réordonnancement : ses tâches viennent de créneaux différents. */}
            <DashedCell style={{ ...span, display: 'grid', gridTemplateColumns: 'subgrid', padding: '0 0 8px 0', position: 'relative' }}
                data-testid="line-others">
                {/* Encadré gris arrondi posé derrière, en absolu : ses marges ne décalent pas les colonnes de la sous-grille. */}
                <div data-testid="line-others-bg" aria-hidden className="absolute rounded bg-gray-200" style={{ inset: 4 }} />
                <div className="relative italic text-sm px-2 pt-2" style={{ gridColumn: '1 / -1' }}>
                    {others.filterSlotId ? `Tâches de ${others.filterSlotId} sans case affichée` : 'Tâches sans case affichée'}
                </div>
                {others.tasks.slice().sort(taskCompareOrder).map(task =>
                    <div key={task.id} className="relative px-2" data-testid="line-others-task">
                        {/* Même encombrement qu'une case : marge droite mr-1 du Slot, bordure de 1 px des cellules. */}
                        <div className="mr-1" style={{ borderRight: '1px solid transparent' }}><TaskInSlot task={task} showSlotExpr /></div>
                    </div>)}
            </DashedCell>
        </DashedTable>
    );
}
