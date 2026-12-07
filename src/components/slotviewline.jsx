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
            <DashedCell style={span} data-testid="line-others">
                <div className="rounded p-1 bg-gray-200">
                    <div className="italic text-sm">
                        {others.filterSlotId ? `Tâches de ${others.filterSlotId} sans case affichée` : 'Tâches sans case affichée'}
                    </div>
                    {/* Pas de réordonnancement dans la zone : ses tâches viennent de créneaux différents. Cartes sur une grille
                        alignée sur les colonnes du tableau (une carte = largeur d'une colonne), retour à la ligne. */}
                    <div data-testid="line-others-tasks" className="grid gap-x-2"
                        style={{ gridTemplateColumns: `repeat(${Math.max(columns, 1)}, minmax(0, 1fr))` }}>
                        {others.tasks.slice().sort(taskCompareOrder).map(task => <TaskInSlot key={task.id} task={task} showSlotExpr />)}
                    </div>
                </div>
            </DashedCell>
        </DashedTable>
    );
}
