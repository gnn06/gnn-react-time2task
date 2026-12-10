import { Tooltip } from "@mui/material";
import Slot from "./slot";
import TaskInSlot from "./task-in-slot";
import { DashedTable, DashedColumnHeader, DashedRowHeader, DashedCell } from "./dashed-table";
import { normalizeTasks } from "../data/view-tasks";
import { placeTasks } from "../data/view-placement";
import { buildLineGrid, layoutLine, lineAroundScope, lineCells, lineShiftedSlots } from "../data/line-view";
import LineAround from "./line-around";
import LineFilteredSlot from "./line-filtered-slot";
import { fusedDayLabel } from "../data/slot-view";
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
 * @param around « Voir autour » (cf. useLineAround) : parents et frères voisins du créneau filtré ; null sans l'option
 */
export default function SlotViewLine({ tasks, conf, snapDates, filterSlots = [], fusionWeekday, around = null }) {
    const scope = around ? lineAroundScope(around, fusionWeekday) : undefined;
    const normalized = normalizeTasks(tasks, { fusionWeekday, filterSlots, scope });
    const cells = lineCells(filterSlots, { levelMaxIncluded: conf?.levelMaxIncluded ?? null, families: conf?.families, shiftedSlots: lineShiftedSlots(normalized) }, getCurrentWeekdayId(snapDates), fusionWeekday);
    const placement = placeTasks(buildLineGrid(cells, around), normalized, fusionWeekday);
    const { tasksByPath } = placement;
    const layout = layoutLine(placement, cells, around);
    const { columns, rows, others, filtered } = layout;

    // Aucun filtre (étape 3 de la spec) hors périmètre : la vue ligne suit le filtre créneau.
    if (!others) return <div className="p-2">Choisir un créneau à filtrer pour afficher la vue ligne.</div>;
    const othersHint = others.filterSlotId ? `Tâches de ${others.filterSlotId} sans case affichée` : 'Tâches sans case affichée';
    // « Voir autour » : l'état déplié est remis à zéro à chaque changement de filtre (key).
    if (layout.around) return <LineAround key={filterSlots.join('|')} layout={layout} tasksByPath={tasksByPath} fusionWeekday={fusionWeekday} othersHint={othersHint} />;
    // Sans case pour les familles cochées, le tableau est réduit à la zone « Autres créneaux » (une colonne).
    const span = { gridColumn: `span ${Math.max(columns, 1)}` };

    return (
        <DashedTable columns={Math.max(columns, 1)}>
            <DashedColumnHeader style={span}>Créneau</DashedColumnHeader>
            {/* Case du créneau filtré, au-dessus des cases du niveau affiché, sur toute la largeur. */}
            {filtered && <>
                <DashedRowHeader>{fusedDayLabel(filtered.slot, fusionWeekday) ?? filtered.slot.id}</DashedRowHeader>
                {/* Dépliage remis à zéro à chaque changement de filtre (key). */}
                <DashedCell style={span}><LineFilteredSlot key={filterSlots.join('|')} filtered={filtered} /></DashedCell>
            </>}
            {rows.flatMap(row => [
                <DashedRowHeader key={row.key + "-h"}>{rowLabel(row.titleKey)}</DashedRowHeader>,
                ...row.cells.map(cell =>
                    <DashedCell key={cell.testId} data-testid={cell.testId}>
                        {cell.slots.map(slot => <Slot key={slot.path} slot={slot} placedTasks={tasksByPath.get(slot.path) ?? NO_TASKS} />)}
                    </DashedCell>),
            ])}
            <Tooltip title={othersHint} placement="right">
                <DashedRowHeader>{rowLabel('autres')}</DashedRowHeader>
            </Tooltip>
            {/* Une cellule par colonne, comme les lignes des familles. Pas de réordonnancement : les tâches viennent de
                créneaux différents, réparties en amont (layoutLine). */}
            {others.cells.map((cellTasks, i) =>
                <DashedCell key={`others-${i}`} data-testid={`line-others-${i}`}>
                    {/* mr-1 : même marge droite que la case (Slot) des autres lignes. */}
                    <div className="mr-1">{cellTasks.map(task => <TaskInSlot key={task.id} task={task} showSlotExpr />)}</div>
                </DashedCell>)}
        </DashedTable>
    );
}
