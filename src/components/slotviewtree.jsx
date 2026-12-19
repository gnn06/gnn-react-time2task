import Slot from "./slot";
import { DashedTable, DashedColumnHeader, DashedRowHeader, DashedCell } from "./dashed-table";
import { getCurrentWeekdayId } from "../data/slot-date";
import { normalizeTasks } from "../data/view-tasks";
import { buildTreeGrid, layoutTree } from "../data/tree-view";
import { impreciseTasksAt, layoutOthers, placeTasks, rowsPaths } from "../data/view-placement";
import OthersRows from "./others-rows";
import { rowLabel } from "./level-label";

const NO_TASKS = [];

/**
 * Vue tree : rendu du pipeline A (normalizeTasks) → B (buildTreeGrid) → C (placeTasks) → D (layoutTree),
 * cf. docs/vue-refactor.md. Le composant ne fait que la mise en forme des lignes calculées.
 * @param {tasks} tasks après filtrage
 * @param {conf} conf issue du store
 * @param {string[]} filterSlots chemins du filtre créneau actif (une tâche multiple n'est placée que sur ses
 *   créneaux liés au filtre)
 * @param snapDates le jour courant vient du today STOCKÉ, pas de l'horloge système, pour rester cohérent avec
 *   les colonnes
 */
export default function SlotViewTree({ tasks, conf, snapDates, filterSlots, fusionWeekday }) {
    const normalized = normalizeTasks(tasks, { fusionWeekday, filterSlots });
    const placement = placeTasks(buildTreeGrid(conf, fusionWeekday), normalized, fusionWeekday);
    const { grid, tasksByPath } = placement;
    const { columns, rows } = layoutTree(grid, tasksByPath, getCurrentWeekdayId(snapDates));
    // Zone « Autres créneaux » (mêmes règles que la vue ligne) : les tâches dans aucune case affichée.
    const shown = rowsPaths(rows);
    const others = layoutOthers(placement, path => shown.has(path), columns.length);
    const numCols = Math.max(columns.length, 1);
    const spanAll = { gridColumn: `span ${numCols}` };

    const renderSlot = slot => <Slot slot={slot} placedTasks={tasksByPath.get(slot.path) ?? NO_TASKS} impreciseTasks={impreciseTasksAt(placement, slot.path)} collapsible />;

    return (
        <DashedTable columns={numCols}>
            <DashedColumnHeader style={spanAll}>Créneau</DashedColumnHeader>
            {rows.flatMap(row => [
                <DashedRowHeader key={row.key + "-h"}>{rowLabel(row.kind)}</DashedRowHeader>,
                ...(row.span
                    ? [<DashedCell key={row.key + "-c"} style={spanAll}>{renderSlot(row.cells[0].slots[0])}</DashedCell>]
                    : row.cells.map((cell, i) =>
                        <DashedCell key={row.key + "-" + columns[i]} data-testid={cell.testId}>
                            {cell.slots.map((slot, j) => <div key={slot.path} className={j > 0 ? "mt-2" : ""}>{renderSlot(slot)}</div>)}
                        </DashedCell>)),
            ])}
            <OthersRows others={others} rowHeaders testIdPrefix="tree" />
        </DashedTable>
    );
}
